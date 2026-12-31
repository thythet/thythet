import {validate} from './transcript-service/timing.js';

let database;
export async function draft(key,value) {
  if(!globalThis.indexedDB) {
    if(value!==undefined) throw Error('Device storage unavailable. Download a copy before leaving.');
    return null;
  }
  database ||= new Promise((resolve,reject)=>{
    const req=indexedDB.open('posts3-khmer',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('drafts');
    req.onerror=()=>reject(Error('Cannot open device storage.'));
    req.onsuccess=()=>resolve(req.result);
  });
  const db=await database;
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('drafts',value===undefined?'readonly':'readwrite');
    const store=tx.objectStore('drafts');
    const op=value===undefined?store.get(key):value===null?store.delete(key):store.put(value,key);
    tx.oncomplete=()=>resolve(op.result);
    tx.onabort=()=>reject(Error('Device storage unavailable. Save a download before leaving.'));
  });
}

// Process one recording at a time. Decode straight to 16 kHz, then transfer
// only one short passage at a time to the worker to limit peak memory.
export async function onDevice(url,signal,notify,{file}={}){
  notify('Preparing audio…');
  signal.throwIfAborted();
  let encoded;
  if(file){
    try{encoded=await file.arrayBuffer();}
    catch{ /* The original file may no longer be accessible. Use the uploaded audio. */ }
  }
  if(!encoded){
    signal.throwIfAborted();
    const response=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if(!response.ok) throw Error('Audio unavailable. Check the audio link or import a file.');
    encoded=await response.arrayBuffer();
  }
  signal.throwIfAborted();
  const ctx=new OfflineAudioContext(1,1,16000);
  const audio=await ctx.decodeAudioData(encoded);
  encoded=null;
  signal.throwIfAborted();
  const worker=new Worker(new URL('./khmer-worker.js',import.meta.url),{type:'module'});
  const rows=[];
  try{
    for(let cursor=0;cursor<audio.length;){
      signal.throwIfAborted();
      // Prefer a short quiet passage near each cut rather than clipping a word.
      let end=Math.min(cursor+27*16000,audio.length);
      if(end<audio.length) {
        let min=Infinity;
        const channel=audio.getChannelData(0);
        const limit=end;
        for(let t=limit-3*16000;t<=limit-800;t+=800){
          let energy=0;
          for(let k=t;k<t+800;k+=4) energy+=Math.abs(channel[k]);
          if(energy<min){min=energy;end=t+400;}
        }
      }
      const samples=new Float32Array(end-cursor);
      for(let j=0;j<audio.numberOfChannels;j++){
        const data=audio.getChannelData(j);
        for(let n=0;n<samples.length;n++) samples[n]+=data[cursor+n]/audio.numberOfChannels;
      }
      const next=await new Promise((resolve,reject)=>{
        const abort=()=>reject(signal.reason);
        signal.addEventListener('abort',abort,{once:true});
        worker.onerror=()=>{signal.removeEventListener('abort',abort);reject(Error('Speech model unavailable. Check your connection or try importing a transcript.'));};
        worker.onmessage=({data})=>{
          if(data.stage){if(!cursor) notify(data.stage);return;}
          signal.removeEventListener('abort',abort);
          if(data.error) reject(Error(data.error));else resolve(data.rows);
        };
        worker.postMessage({samples},[samples.buffer]);
      });
      for(const r of next) rows.push({text:r.text,start:r.start+cursor/16000,end:r.end+cursor/16000});
      cursor=end;
      notify('Transcribing · '+Math.floor(cursor/audio.length*100)+'%');
    }
    if(!rows.length) throw Error('No speech detected. Try again or import a timestamped file.');
    return validate(rows);
  }finally{worker.terminate();}
}
