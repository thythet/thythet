import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getDatabase} from 'firebase-admin/database';
import {getFunctions} from 'firebase-admin/functions';
import {onRequest} from 'firebase-functions/v2/https';
import {onTaskDispatched} from 'firebase-functions/v2/tasks';
import {onValueDeleted} from 'firebase-functions/v2/database';
import {defineSecret} from 'firebase-functions/params';
import ffmpeg from '@ffmpeg-installer/ffmpeg';
import {randomUUID,createHash} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {permission,recording,reserve,sourceAllowed} from './access.js';
import {download,slice,transcribe,span} from './audio.js';
import {validate} from './timing.js';

const app=initializeApp();
const region='asia-southeast1',adminEmail='thythet455@gmail.com';
const secret=defineSecret('POSTS3_GROQ_KEY');
const ref=path=>getDatabase(app).ref(path);
const read=async path=>(await ref(path).get()).val();
const root='sermonTranscriptsV1';
const trackKey=url=>createHash('sha256').update(url).digest('hex');
const track=(id,url)=>ref(root+'/posts/'+id+'/'+trackKey(url));
const safeId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(id);
const queue=(data,delay=0)=>getFunctions(app).taskQueue('locations/'+region+'/functions/posts3TranscribeTask')
  .enqueue(data,{scheduleDelaySeconds:Math.ceil(delay),dispatchDeadlineSeconds:530});
const output=(job,admin)=>{
  if(!job||(!admin&&job.status!=='published'))return {status:'empty'};
  return {status:job.status,rows:['published','draft'].includes(job.status)?job.rows:undefined,
    error:job.status==='failed'?'Could not transcribe. Retry or import a timed transcript.':undefined};
};
export const posts3Transcript=onRequest({
  region,timeoutSeconds:60,maxInstances:3,cors:['https://thythet.com','https://www.thythet.com','https://thythet.github.io']
},async(req,res)=>{
  res.set('Cache-Control','no-store');
  const error=(code,msg)=>res.status(code).json({error:msg});
  if(req.method==='GET')return res.json({version:1});
  if(req.method!=='POST'||!req.is('application/json')||req.rawBody.length>4000000)return error(400,'Invalid request.');
  const {action,id,url,rows,publish,replace}=req.body||{};
  if(!safeId(id)||typeof url!=='string')return error(400,'Invalid track.');
  let user=null;
  if(req.headers.authorization){
    try{user=await getAuth(app).verifyIdToken(req.headers.authorization.replace(/^Bearer /,''),true);}
    catch{return error(401,'Please sign in again.');}
  }
  try{
    const post=await read('sermonPosts/'+id);
    const access=await permission(post,url,user,read,adminEmail);
    if(!access)return error(403,'Recording unavailable.');
    const target=track(id,url);
    if(action==='read')return res.json(output((await target.get()).val(),access==='manage'));
    if(access!=='manage')return error(403,'Only the author or an admin can change the transcript.');
    if(action==='save'){
      let clean;
      try{clean=validate(rows);}catch{return error(400,'Check the transcript size and timestamps.');}
      const value={rows:clean,status:publish===true?'published':'draft',updated:Date.now()};
      await target.set(value);return res.json(output(value,true));
    }
    if(action!=='start'||!sourceAllowed(url))return error(400,'Automatic processing needs a Cloudinary MP3. You can import a timed file instead.');
    const job=randomUUID(),now=Date.now();
    // Firebase transactions may initially see an empty local cache.
    await target.get();
    const result=await target.transaction(old=>{
      if(old&&['working','waiting','queued'].includes(old.status)&&old.updated>now-86400000)return;
      if(old?.rows&&old.status!=='failed'&&replace!==true)return;
      if(old?.updated>now-30000)return;
      return {job,offset:0,status:'queued',publish:publish===true,updated:now};
    });
    if(result.committed){
      try{await queue({id,url,job,offset:0});}
      catch(e){await target.transaction(old=>old?.job===job?{status:'failed',updated:now}:undefined);throw e;}
    }
    return res.json(output(result.snapshot.val(),true));
  }catch{return error(503,'Transcript service unavailable. Please try again.');}
});

export const posts3TranscribeTask=onTaskDispatched({
  region,secrets:[secret],memory:'1GiB',timeoutSeconds:540,maxInstances:1,concurrency:1,
  rateLimits:{maxConcurrentDispatches:1,maxDispatchesPerSecond:1},
  retryConfig:{maxAttempts:5,minBackoffSeconds:60,maxBackoffSeconds:600}
},async task=>{
  const {id,url,job,offset}=task.data;
  if(!safeId(id)||!sourceAllowed(url)||!Number.isInteger(offset)||offset<0||offset>=86400)return;
  const target=track(id,url);
  const matches=old=>old?.job===job&&old.offset===offset;
  const store=fn=>target.transaction(old=>matches(old)?fn(old):undefined);
  const current=(await target.get()).val();
  if(!matches(current))return;
  const post=await read('sermonPosts/'+id);
  if(!recording(post,url)||post.deleted||post.deletedAt||post.blockedByAdmin||await read('sermonUsers/'+post.authorUid+'/blocked')){
    await store(()=>null);return;
  }
  const dir=await mkdtemp(join(tmpdir(),'posts3-'));
  const retry=async delay=>{
    if((current.waits||0)>120) throw Error('quota');
    await queue(task.data,delay);
    await store(old=>({...old,updated:Date.now(),status:'waiting',waits:(old.waits||0)+1}));
  };
  try{
    await store(old=>({...old,status:'working',updated:Date.now()}));
    const ledger=ref(root+'/minutes');
    // Wait before downloading if even the minimum charge would exceed the cap.
    if(!reserve((await ledger.get()).val(),Date.now(),10)){await retry(1800);return;}
    const file=join(dir,'source.mp3');
    await download(url,file);
    const {wav,duration,more}=await slice(ffmpeg.path,file,offset);
    const billed=Math.max(10,Math.ceil(duration));
    const reserved=await ledger.transaction(old=>reserve(old,Date.now(),billed));
    if(!reserved.committed){await retry(1800);return;}
    if(!matches((await target.get()).val()))return;
    const result=await transcribe(secret.value(),wav,offset,duration);
    if(result.wait){await retry(result.wait);return;}
    const rows=[...(current.rows||[]),...result.rows];
    if(rows.length)validate(rows);
    if(more){
      // The single-dispatch queue prevents concurrent workers for the next part.
      await queue({id,url,job,offset:offset+span},5);
      await store(old=>({...old,status:'queued',updated:Date.now(),offset:offset+span,rows}));
    }else{
      await store(old=>({status:rows.length?(old.publish?'published':'draft'):'failed',rows,updated:Date.now()}));
    }
  }catch(e){
    if(task.retryCount<3) throw Error('Temporary transcription error');
    await store(()=>({status:'failed',updated:Date.now()}));
  }finally{await rm(dir,{recursive:true,force:true});}
});
export const posts3RemoveTranscripts=onValueDeleted({region,ref:'/sermonPosts/{postId}'},async e=>{
  if(safeId(e.params.postId))await ref(root+'/posts/'+e.params.postId).remove();
});
