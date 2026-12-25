const $=id=>document.getElementById(id);
const sources={};
function asset(id){
 if(!sources[id]){
    const [mime,encoded]=BIN[id];
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
    sources[id]=URL.createObjectURL(new Blob([bytes],{type:mime}));
    delete BIN[id];
 }
 return sources[id];
}
class Tracker {
 constructor(kind,onResult,onError){
   this.ready=false;this.busy=false;this.failed=false;this.last=-1000;this.prev=-1;
   this.kind=kind;
   this.worker=new Worker(asset('worker'));
   const error=msg=>{
     this.worker.terminate();this.failed=true;this.ready=false;this.busy=false;
     onError(kind,msg);
   };
   this.error=error;
   this.worker.onmessage=({data})=>{
     this.busy=false;
     if(data.error)return error(data.error);
     if(data.ready)this.ready=true;
     onResult(data,kind);
   };
   this.worker.onerror=e=>error(e.message||'This browser cannot start the tracker.');
   const urls=Object.fromEntries(['sdk','loader','wasm',kind].map(k=>[k,asset(k)]));
   this.worker.postMessage({kind,urls});
 }
 wants(time,revision,interval){
   return this.ready&&!this.busy&&this.prev!==revision&&time-this.last>=interval;
 }
 send(source,time,revision,seq){
    this.prev=revision;this.last=time;this.busy=true;
    try{
      const frame=source.getContext('2d').getImageData(0,0,source.width,source.height);
      this.worker.postMessage({frame,seq,time},[frame.data.buffer]);
    }catch(e){this.error(e)}
 }
}
async function loadFont(){
 const font=new FontFace('Silk','url('+asset('font')+')');
 document.fonts.add(font);
 await font.load().catch(()=>{});
}
function pose(f){
 if(!f)return null;
 const [left,right,nose,a,b,chin,forehead]=f;
 const theta=Math.atan2((right[1]-left[1])*H,(right[0]-left[0])*W);
 const width=Math.hypot((a[0]-b[0])*W,(a[1]-b[1])*H);
 const x=(left[0]+right[0])*.5,y=(left[1]+right[1])*.5;
 // The forehead and chin keep the brim fitted when turning or nodding.
 const height=dist(chin,forehead);
 const faceWidth=Math.max(width,height*.76);
 const foreheadHeight=(y-forehead[1])*H*Math.cos(theta)-(x-forehead[0])*W*Math.sin(theta);
 const brimOffset=clamp(foreheadHeight-faceWidth*.135,faceWidth*.2,faceWidth*.42);
 return [x*.87+nose[0]*.13,y,width*1.55,theta,faceWidth,brimOffset];
}
