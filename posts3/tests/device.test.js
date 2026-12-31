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
