import test from 'node:test';
import assert from 'node:assert/strict';
import {onDevice} from '../transcript-store.js';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const sample='ខ្មែរយើង';
test('device mode decodes, chunks and offsets without transmitting recording data',async()=>{
  const requests=[],processed=[];
  globalThis.fetch=async(url,opts)=>{requests.push(url);assert.equal(opts.credentials,'omit');return new Response('audio')};
  globalThis.OfflineAudioContext=class {
    async decodeAudioData(){
      const pcm=new Float32Array(16000*65);
      return {numberOfChannels:1,length:pcm.length,getChannelData:()=>pcm};
    }
  };
  let terminated=false;
  globalThis.Worker=class {
    postMessage({samples}){
      processed.push(samples.length);
      this.onmessage({data:{rows:[{start:0,end:1,text:sample}]}});
    }
    terminate(){terminated=true;}
  };
  const controller=new AbortController();
  const result=await onDevice('https://example.org/audio.mp3',controller.signal,()=>{});
  assert.equal(result.length,3);
  assert.deepEqual(requests,['https://example.org/audio.mp3']);
  assert.ok(processed.every(len=>len<=27*16000));
  assert.equal(processed.reduce((v,a)=>v+a),65*16000);
  assert.equal(result[1].start,processed[0]/16000);
  assert.equal(result[2].start,(processed[0]+processed[1])/16000);
  assert.ok(terminated);
});
test('worker Khmer-only request and word response use a simulated speech model',async()=>{
  const messages=[];
  const code=readFileSync(new URL('../khmer-worker.js',import.meta.url),'utf8');
  const context=vm.createContext({self:{},postMessage:v=>messages.push(v),mock:async(_,opts)=>{
    assert.equal(opts.language,'khmer');assert.equal(opts.task,'transcribe');assert.equal(opts.return_timestamps,'word');
    return {chunks:[{text:sample,timestamp:[0,1]}]};
  }});
  vm.runInContext(code+'\nrecognize=mock;',context);
  await context.self.onmessage({data:{samples:new Float32Array(16000)}});
  assert.equal(messages.at(-1).rows[0].text,sample);
});

test('free upload uses the selected MP3 and restores local Khmer captions without a transcription service',async()=>{
  const {parseHTML}=await import('linkedom');
  const {install}=await import('../transcripts.js');
  const src=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const {window,document}=parseHTML(src);
  const q=s=>document.querySelector(s),feed=q('#feed');
  const requests=[],decoded=[],records=new Map();
  const indexedDB={open(){
    const req={result:{transaction(){
      const tx={objectStore:()=>({
        get:key=>({result:records.get(key)}),
        put:(data,key)=>{records.set(key,data);return {result:key};}
      })};
      queueMicrotask(()=>tx.oncomplete());
      return tx;
    }}};
    queueMicrotask(()=>req.onsuccess());
    return req;
  }};
  const source='https://res.cloudinary.com/demo/video/upload/a.mp3';
  const post={id:'abc',authorUid:'owner',audioUrls:[source],title:'Sermon'};
  let tokens=0;
  const user={uid:post.authorUid,getIdToken:async()=>{tokens++;return 'unused';}};
  feed.innerHTML='<article class="post" data-post-id="abc"><section class="media"><div class="owner-tools"></div></section><div data-audio-ui data-audio-index="0"><audio src="'+source+'"></audio></div><div class="post-content"></div></article>';
  Object.assign(globalThis,{window,document,MutationObserver:window.MutationObserver,indexedDB,
    localStorage:{getItem(){},setItem(){}},
    fetch:async url=>{requests.push(url);return Response.json({version:1});},
    OfflineAudioContext:class {
      decodeAudioData(bytes){
        decoded.push(new TextDecoder().decode(bytes));
        return {length:16000,numberOfChannels:1,getChannelData:()=>new Float32Array(16000)};
      }
    },
    Worker:class {
      postMessage(){this.onmessage({data:{rows:[{start:0,end:1,text:sample}]}});}
      terminate(){}
    }
  });
  const audio=q('audio');
  Object.assign(audio,{paused:true,currentTime:.3,duration:1});
  assert.match(src,/sharedTranscription:\s*false/);
  const tx=install({user:()=>user,blocked:()=>false,post:()=>post,admin:()=>false,allowed:()=>true,project:'demo',feed});
  tx.mount();
  const dialog=q('.tx-dialog');
  dialog.showModal=()=>dialog.open=true;
  assert.equal(q('#tx-auto').checked,true);
  assert.equal(q('#tx-share-row').hidden,true);
  assert.match(q('#tx-method').textContent,/Free on this device/);
  // Exercise the same hooks as the successful upload and post save.
  const upload=new Function('transcriptReady','result','uploadFile','uploaderUid',
    src.match(/transcriptReady\.then\(tx => tx\?\.rememberUpload\([^;]+;/)[0]);
  const save=new Function('transcriptReady','transcripts','payload','editingPost','savedPostId','signedInUser',
    src.slice(src.indexOf('const previousAudio = new Set('),src.indexOf('if(!wasEditing && payload.status === "published")')));
  const ready=Promise.resolve(tx);
  const settle=()=>new Promise(resolve=>setImmediate(resolve));
  upload(ready,{secure_url:source},new Blob(['selected MP3']),user.uid);
  save(ready,tx,post,null,post.id,user);
  await settle();
  assert.deepEqual(decoded,['selected MP3']);
  assert.equal(records.size,1);
  assert.ok(records.get(JSON.stringify([user.uid,post.id,source])).local);
  assert.match(q('.tx-status').textContent,/device/i);
  tx.reset(); // Clear in-memory data to exercise the IndexedDB read.
  audio.paused=false;
  audio.dispatchEvent(new window.Event('play'));
  await settle();
  assert.equal(q('.tx-overlay').textContent,sample);
  q('.tx-open').click();
  await settle();
  assert.equal(q('.tx-line span').textContent,sample);
  assert.match(q('.tx-note').textContent,/device/);
  q('[aria-label="Download"]').click();
  assert.equal(document.querySelectorAll('.tx-export').length,4);
  q('#tx-auto').checked=false;
  q('#tx-auto').onchange();
  assert.match(q('#tx-method').textContent,/off/);
  save(ready,tx,post,null,'disabled',user);
  await settle();
  assert.deepEqual(decoded,['selected MP3']);
  assert.deepEqual(requests,[]);
  assert.equal(tokens,0);
});

test('an inaccessible upload falls back to the recording URL and cancellation prevents any retry',async()=>{
  const source='https://res.cloudinary.com/demo/video/upload/older.mp3';
  const requests=[];
  const file={async arrayBuffer(){throw Error('File no longer available');}};
  globalThis.fetch=async (url,opts)=>{
    requests.push(url);
    assert.equal(opts.credentials,'omit');
    return new Response(null,{status:404});
  };
  const ctl=new AbortController();
  await assert.rejects(onDevice(source,ctl.signal,()=>{},{file}),/Audio unavailable/);
  ctl.abort();
  await assert.rejects(onDevice(source,ctl.signal,()=>{},{file}),{name:'AbortError'});
  assert.deepEqual(requests,[source]);
});
