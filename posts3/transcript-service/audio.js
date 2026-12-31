import {spawn} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {sourceAllowed} from './access.js';
export const span=600;
const maxSize=95*1024*1024;
export async function download(source,filename) {
  if(!sourceAllowed(source))throw Error('source');
  const res=await fetch(source,{redirect:'error',signal:AbortSignal.timeout(90000)});
  if(!res.ok||Number(res.headers.get('content-length'))>maxSize) throw Error('audio');
  let bytes=0;
  async function* chunks(){
    for await(const part of res.body){
      bytes+=part.byteLength;
      if(bytes>maxSize)throw Error('size');
      yield part;
    }
  }
  await writeFile(filename,chunks(),{flag:'wx'});
}
// Produce mono PCM WAV. An extra second distinguishes the final chunk, even
// at exact multiples of ten minutes. No file name or FFmpeg options from users.
export async function slice(ffmpeg,file,offset){
  const limit=span*32000;
  const pcm=await new Promise((resolve,reject)=>{
    const child=spawn(ffmpeg,['-nostdin','-v','error','-protocol_whitelist','file,pipe','-f','mp3','-i',file,
      '-ss',String(offset),'-t',String(span+1),'-map','0:a:0','-ac','1','-ar','16000','-f','s16le','pipe:1'],
      {timeout:100000,stdio:['ignore','pipe','ignore']});
    const chunks=[];let count=0;
    child.stdout.on('data',chunk=>{count+=chunk.length;if(count>limit+64000) child.kill();else chunks.push(chunk);});
    child.on('error',reject);
    child.on('close',code=>code===0?resolve(Buffer.concat(chunks)):reject(Error('conversion')));
  });
  const size=Math.min(pcm.length,limit);
  if(!size) throw Error('empty');
  const wav=Buffer.alloc(44+size);
  wav.write('RIFF');wav.writeUInt32LE(36+size,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(16000,24);wav.writeUInt32LE(32000,28);
  wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(size,40);
  pcm.copy(wav,44,0,size);
  return {wav,duration:size/32000,more:pcm.length>limit};
}
export function toRows(result,offset,duration){
  const entries=result.words?.length?result.words:(result.segments||[]);
  return entries.filter(w=>Number.isFinite(w.start)&&Number.isFinite(w.end)&&w.start<duration&&w.end>Math.max(0,w.start)&&
    typeof (w.word??w.text)==='string'&&(w.word??w.text).trim())
    .map(w=>({start:offset+Math.max(0,w.start),end:offset+Math.min(duration,w.end),text:w.word??w.text}));
}
export async function transcribe(secret,wav,offset,duration){
  const form=new FormData();
  form.set('file',new Blob([wav],{type:'audio/wav'}),'recording.wav');
  form.set('model','whisper-large-v3');form.set('language','km');
  form.set('response_format','verbose_json');form.set('temperature','0');
  form.append('timestamp_granularities[]','word');form.append('timestamp_granularities[]','segment');
  const r=await fetch('https://api.groq.com/openai/v1/audio/transcriptions',{
    method:'POST',redirect:'error',headers:{Authorization:'Bearer '+secret},body:form,signal:AbortSignal.timeout(120000)
  });
  if(r.status===429)return {wait:Math.min(86400,Math.max(60,Number(r.headers.get('retry-after'))||900))};
  if(!r.ok)throw Error('speech');
  return {rows:toRows(await r.json(),offset,duration)};
}
