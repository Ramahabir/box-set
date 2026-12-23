// Runs off the UI thread. Only one frame can be in flight at a time.
let hands, face, person;
// Meter a small face patch for stable two-tone contrast in darker rooms.
function meter(frame,f){
  const w=Math.max(10,(f[454].x-f[234].x)*frame.width*.57);
  const pix=frame.data,l=[];
  for(let y=0;y<18;y++)for(let x=0;x<18;x++){
    const a=Math.max(0,Math.min(frame.width-1,Math.floor(f[1].x*frame.width+w*(x/18-.5))));
    const b=Math.max(0,Math.min(frame.height-1,Math.floor(f[1].y*frame.height+w*(y/18-.55))));
    const i=4*(a+b*frame.width);l.push(pix[i]*.28+pix[i+1]*.58+pix[i+2]*.14);
  }
  l.sort((a,b)=>a-b);
  return Math.max(.74,Math.min(2.6,169/Math.max(30,l[224])));
}
async function openModels(urls,kind) {
  const vision = await import(urls.sdk);
  const files = { wasmLoaderPath: urls.loader, wasmBinaryPath: urls.wasm };
  const delegate='CPU';
  const options = path => ({baseOptions: {modelAssetPath:path,delegate}, runningMode:'VIDEO'});
  // Each worker owns its WASM runtime and skips stale video frames independently.
  if(kind==="hands") hands = await vision.HandLandmarker.createFromOptions(files,{
    ...options(urls.hands), numHands:2, minHandDetectionConfidence:.47, minHandPresenceConfidence:.46, minTrackingConfidence:.47
  });
  if(kind==="face") face = await vision.FaceLandmarker.createFromOptions(files,{
    ...options(urls.face),numFaces:1,minFaceDetectionConfidence:.45,minFacePresenceConfidence:.45
  });
  if(kind==="segment") person = await vision.ImageSegmenter.createFromOptions(files,{
    ...options(urls.segment),outputCategoryMask:false,outputConfidenceMasks:true
  });
  postMessage({ready:true,delegate});
}
const point = p => [p.x,p.y];
onmessage = async ({data}) => {
  const {urls,frame,time,seq,kind}=data;
  try {
    if (urls) return await openModels(urls,kind);
    const out = {seq,time};
    if (hands) {
      out.hands=hands.detectForVideo(frame,time).landmarks.map(h=>[8,4,5,17,0,9].map(i=>point(h[i])));
    }
    if (face) {
      const f=face.detectForVideo(frame,time).faceLandmarks[0];
      if(f&&frame.data)out.light=meter(frame,f);
      out.face=f ? [33,263,1,234,454,152,10].map(i=>point(f[i])) : null;
    }
    if(person){
      person.segmentForVideo(frame,time,result=>{
        const c=result.confidenceMasks[0];
        const a=c.getAsFloat32Array(), pixels=new Uint8Array(a.length);
        for(let i=0;i<a.length;i++)pixels[i]=Math.round(a[i]*255);
        out.mask={pixels,width:c.width,height:c.height};
      });
    }
    postMessage(out,out.mask?[out.mask.pixels.buffer]:[]);
  }catch(error){postMessage({error:String(error?.stack||error)})}
  finally{frame?.close?.()}
};
