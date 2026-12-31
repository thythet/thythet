// Only the public model files come from the CDN. No audio is sent to it.
let recognize;
async function load(){
  const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6/dist/transformers.min.js');
  env.allowLocalModels=false;
  env.backends.onnx.wasm.numThreads=1;
  env.backends.onnx.wasm.proxy=false;
  return pipeline('automatic-speech-recognition','onnx-community/whisper-base_timestamped',{
    dtype:'q8',device:'wasm',
    progress_callback:e=>{
      if(e.status==='progress'&&e.total>1000000) postMessage({stage:'Loading speech model · '+Math.floor(e.progress)+'%'});
    }
  });
}
self.onmessage=async({data:{samples}})=>{
  try{
    recognize ||= await load();
    postMessage({stage:'Listening in Khmer…'});
    const out=await recognize(samples,{language:'khmer',task:'transcribe',return_timestamps:'word',max_new_tokens:420});
    const duration=samples.length/16000;
    const rows=[];
    for(const part of out.chunks||[]){
      const [start,end]=part.timestamp||[];
      if(!part.text?.trim()||start==null||start<0||start>=duration) continue;
      rows.push({start,end:Math.min(duration,end>start?end:start+.35),text:part.text});
    }
    if(!rows.length&&out.text?.trim()) rows.push({start:0,end:duration,text:out.text});
    postMessage({rows});
  }catch{postMessage({error:'Could not run Khmer speech recognition here. Try a desktop browser or import a timed file.'});}
};
