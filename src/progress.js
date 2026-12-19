// Size of model_quantized.onnx at the pinned SmolLM2 revision.
const modelBytes=364_564_671;

export function modelProgress(send,clock=()=>performance.now()){
  let lastPercent=-1,lastBytes=-1,lastSignal=0;
  return ({status,file,loaded})=>{
    if(!file?.endsWith('.onnx'))return;
    if(status==='done')return send({status:'Starting SmolLM2…'});
    if(status!=='progress'||!Number.isFinite(loaded)||loaded<=lastBytes)return;
    lastBytes=loaded;
    const now=clock(),percent=Math.floor(100*loaded/modelBytes);
    if(percent!==lastPercent){
      lastPercent=percent;
      send({status:'Loading SmolLM2 · '+percent+'%'});
    }else if(now-lastSignal>=30_000){
      // Refresh the worker watchdog without redrawing an unchanged percentage.
      send({heartbeat:true});
    }else return;
    lastSignal=now;
  };
}
