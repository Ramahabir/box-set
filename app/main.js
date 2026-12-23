const output=$('screen'), stage=$('studio'),src=surface(W,H),p=src.getContext('2d',{alpha:false});
const tiny=surface(640,360),small=tiny.getContext('2d',{alpha:false,willReadFrequently:true});
const low=surface(480,270),lowCtx=low.getContext('2d',{alpha:false,willReadFrequently:true});
const seg=surface(320,180),segCtx=seg.getContext('2d',{alpha:false,willReadFrequently:true});
const presets=Array.from(document.querySelectorAll('.preset'));
const names=presets.map(el=>el.textContent.trim()),gesture=new Gesture(),motionEstimator=new Motion();
let photo,render,detectors={},model='loading',mode='sample',video=null,stream=null,externalURL='',rev=0,seq=0;
let exposure=1,mask,head,faceAt=0,manual=null,dragStart=null,down=false,noteTimer,thumbs=false;
let layers=[{kind:0,box:standard[0]}],running=false,timeline=0,began=0,guide=null;
let clipTime=-1,lastPaint=-Infinity,recorder=null,clipStarted=0;
const track=new Audio();track.preload='auto';track.loop=true;track.volume=.72;
let mixer,audioBus,audioLink,soundOn=false,ownURL='';
const now=()=>performance.now();
const icon=(id,s)=>$(id).querySelector('use').setAttribute('href','#i-'+s);
const label=(id,s)=>$(id).querySelector('span').textContent=s;
function notify(text,length=2700){
  clearTimeout(noteTimer);$('toast').textContent=text;$('toast').hidden=false;
  noteTimer=setTimeout(()=>$('toast').hidden=true,length);
}
function stamp(t,minutes=false){return String(Math.floor(t/60)).padStart(minutes?2:1,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')}
function status(){
  const next=names[((layers.at(-1)?.kind??-1)+1)%4];
  const motion=mode==='camera'||mode==='video';
  $('tag').classList.toggle('on',motion);
  label('tag',({camera:'Live camera',video:'Video',photo:'Photo',sample:'Sample photo'})[mode]);
  $('exitInput').hidden=mode==='sample';
  label('camera',mode==='camera'?'Stop camera':'Start camera');
  icon('camera',mode==='camera'?'stop':'camera');
  $('undo').disabled=$('clear').disabled=!layers.length&&!running&&!timeline;
  $('hint').textContent=running?'Playing all four looks. Draw a box to take over.':motion&&model==='ready'?
    'Frame with two index fingers. Hold still or pinch to place.':'Drag a box for '+next+', or pick an artist.';
  const note=$('track');note.classList.remove('live');
  if(motion&&model==='ready'){
    note.textContent=gesture.preview?'Two hands detected':'Waiting for two hands';
    note.classList.toggle('live',!!gesture.preview);
  }else if(model==='failed')note.textContent='Mouse mode';
  else if(motion)note.textContent='Starting tracking…';
  else note.textContent='Camera off';
  presets.forEach((el,i)=>{
    const active=layers.at(-1)?.kind===i;
    el.classList.toggle('current',active);el.setAttribute('aria-pressed',String(active));
  });
  icon('play',running?'stop':'play');label('play',running?'Stop sequence':'Play sequence');
  $('play').title=(running?'Stop':'Play')+' the 14-second sequence (P)';
}
function updateTime(){
  $('time').textContent=stamp(timeline);$('scrub').value=timeline;
  $('scrub').style.setProperty('--p',(100*timeline/duration)+'%');
}
function changeSequence(t){
  const state=sequence(Math.min(t,duration-.0001),mode==='sample'||mode==='photo');
  const old=layers.length,before=layers.at(-1)?.kind;
  layers=state.layers;guide=state.guide;timeline=t;updateTime();
  if(old!==layers.length||before!==layers.at(-1)?.kind)status();
}
function stopSequence(reset=false){
  running=false;guide=null;gesture.clear();
  if(reset){timeline=0;updateTime()}
  status();wake();
}
function playSequence(){
  if(running){stopSequence();if(soundOn)setSound(false);return}
  if(mode==='video'){video.currentTime=0;video.play().catch(()=>{})}
  if(!userMuted)setSound(true,true);
  running=true;began=now();changeSequence(0);status();wake();
}
function pushBox(kind,box){
  if(!valid(box))return;
  if(running||timeline){if(running&&soundOn)setSound(false);stopSequence(true)}
  gesture.lock(box,now());
  layers=[...layers.slice(-3),{kind,box:box.slice()}];status();
}
function nextBox(box){pushBox(((layers.at(-1)?.kind??-1)+1)%4,box)}
function undo(all=false){
  if(running&&soundOn)setSound(false);
  stopSequence(true);manual=dragStart=null;down=false;
  if(all)layers=[];else layers.pop();
  gesture.until=now()+950;status();
}
function place(idx){
  const shape=valid(gesture.preview)?gesture.preview:standard[idx];
  pushBox(idx,shape);
}
function updateTracker(msg,kind){
  if(msg.ready){
    if(kind==='hands')model='ready';
    status();return
  }
  if(msg.seq!==seq)return;
  if(msg.mask){
    mask=msg.mask;
    if(!thumbs&&mode==='sample')makeThumbs();
  }
  if(kind==='face'){
    if(msg.light&&mode!=='sample')exposure=exposure*.85+msg.light*.15;
    const f=pose(msg.face);
    if(video&&f){const xy=motionEstimator.advance(f,msg.time);f[0]=xy[0];f[1]=xy[1]}
    if(f){head=head&&Math.abs(head[0]-f[0])<.08?mix(head,f,.74):f;faceAt=now()}
    else if(now()-faceAt>400)head=null;
  }
  if(kind==='hands'&&(mode==='camera'||mode==='video')){
    const had=!!gesture.preview;
    const committed=gesture.observe(motionEstimator.setTips(msg.hands,msg.time),now());
    if(had!==!!gesture.preview)status();
    if(!running&&!down&&committed)nextBox(committed);
  }
}
function trackerError(kind,err){
  console.warn(kind+' tracking unavailable',err);
  if(kind==='hands')model='failed';
  if(mode==='sample'&&!thumbs)makeThumbs();
  if(mode==='camera'||mode==='video')notify(kind==='hands'?'Hand tracking unavailable. Drag boxes to use the effects.':'Using simplified portrait effects.',5500);
  status();
}
function checkFrame(t){
  const {hands,face,segment}=detectors;
  const motion=mode==='camera'||mode==='video';
  if(!motion){
    if(face?.wants(t,rev,0)||segment?.wants(t,rev,0)){
      small.drawImage(src,0,0,640,360);
      if(face?.wants(t,rev,0))face.send(tiny,t,rev,seq);
      if(segment?.wants(t,rev,0))segment.send(tiny,t,rev,seq);
    }
    return;
  }
  const glasses=layers.some(l=>l.kind===1);
  const poseNeeded=face?.wants(t,rev,glasses?40:230);
  const handsNeeded=!running&&hands?.wants(t,rev,31);
  if(handsNeeded||poseNeeded){
    lowCtx.drawImage(src,0,0,480,270);
    if(handsNeeded)hands.send(low,t,rev,seq);
    if(poseNeeded)face.send(low,t,rev,seq);
  }
  if(segment?.wants(t,rev,layers.length?36:200)){
    segCtx.drawImage(src,0,0,320,180);
    segment.send(seg,t,rev,seq);
  }
}
function makeThumbs(){
  thumbs=true;
  for(let i=0;i<4;i++){
    const box=i===0?[.324,.125,.36,.64]:[.329,.13,.35,.6222];
    render(src,rev,[{kind:i,box}],null,0,mask,head,1);
    const el=presets[i].querySelector('canvas'),ctx=el.getContext('2d');
    ctx.imageSmoothingQuality='high';ctx.drawImage(output,box[0]*W,box[1]*H,box[2]*W,box[3]*H,0,0,el.width,el.height);
  }
}
function drawMedia(input,mirror=false){
  const w=input.videoWidth||input.naturalWidth,h=input.videoHeight||input.naturalHeight;
  if(!w||!h)return;
  let rate=Math.max(W/w,H/h);
  p.save();
  if(mirror){p.translate(W,0);p.scale(-1,1)}
  if(input===photo)p.drawImage(input,196,80,1280,720,0,0,W,H);
  else p.drawImage(input,(W-w*rate)*.5,(H-h*rate)*.5,w*rate,h*rate);
  p.restore();rev++;
}
function frameLoop(t){
  requestAnimationFrame(frameLoop);
  const still=!running&&!video&&!recorder&&!down;
  if(t-lastPaint<(still?75:1000/32)&&t>=lastPaint)return;
  lastPaint=t;
  if(video&&video.readyState>=2&&clipTime!==video.currentTime){
    drawMedia(video,mode==='camera');clipTime=video.currentTime;
  }
  if(running){
    const tNow=clamp((t-began)/1000,0,duration);
    changeSequence(tNow);
    if(tNow>=duration){stopSequence();if(soundOn)setSound(false)}
  }
  if(video)motionEstimator.step(src,t,rev);
  checkFrame(t);
  if(gesture.preview&&t-gesture.last>1000){gesture.preview=null;status()}
  const box=down?manual:guide||gesture.preview;
  render(src,rev,layers,box,t,mask,head,exposure);
  if(recorder?.state==='recording'){const value=stamp(Math.max(0,(t-clipStarted)/1000),true);if(value!==$('clock').querySelector('span').textContent)label('clock',value)}
}
function forgetMedia(){
  seq++;motionEstimator.reset();mask=head=null;exposure=1;gesture.clear();clipTime=-1;
  if(stream)for(const tr of stream.getTracks())tr.stop();
  stream=null;
  if(video){video.pause();video.srcObject=null;video.removeAttribute('src');video=null}
  if(externalURL)URL.revokeObjectURL(externalURL);externalURL='';
}
function swap(newMode,media,url='',cameraStream=null){
  if(running&&soundOn)setSound(false);
  forgetMedia();mode=newMode;stream=cameraStream;externalURL=url;
  stopSequence(true);layers=[];manual=dragStart=null;down=false;
  if(mode==='sample'||mode==='photo'){
    drawMedia(media);layers=[{kind:0,box:standard[0]}];
    if(mode==='sample')head=[.506,.411,248,.158];
  }else{video=media;drawMedia(video,mode==='camera')}
  if(stream)stream.getVideoTracks()[0].onended=()=>{if(stream===cameraStream){swap('sample',photo);notify('Camera disconnected.')}};
  status();wake();
}
function mediaNode(){
  const v=document.createElement('video');v.playsInline=true;v.loop=true;v.muted=true;return v;
}
async function camera(){
  if(mode==='camera'){swap('sample',photo);return}
  if(!navigator.mediaDevices?.getUserMedia){notify('Open this file in Chrome or Edge to use the camera.',5200);return}
  let s;
  $('camera').disabled=true;label('camera','Connecting…');
  try{
    s=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720},facingMode:'user',frameRate:{ideal:30}},audio:false});
    const v=mediaNode();v.srcObject=s;await v.play();swap('camera',v,'',s);
    notify('Hold both index fingers up. Keep the box steady to place it.',4300);
  }catch(err){
    if(s)s.getTracks().forEach(tr=>tr.stop());
    const message=err.name==='NotAllowedError'?'Camera permission was denied. Allow camera access in the browser to try again.':err.name==='NotFoundError'?'No camera found. Open a video or use the sample.':'Camera unavailable. Close other camera apps and try again.';
    notify(message,5300);
  }finally{$('camera').disabled=false;status()}
}
async function openMedia(file){
  if(!file)return;
  if(file.type.startsWith('audio/'))return chooseSong(file);
  const url=URL.createObjectURL(file);
  try{
    if(file.type.startsWith('image/')){
      const img=new Image();img.src=url;await img.decode();swap('photo',img,url);
    }else{
      const v=mediaNode();v.src=url;await v.play();swap('video',v,url);
    }
  }catch(e){URL.revokeObjectURL(url);notify('Could not open that file. Try a JPEG, PNG, MP4 or WebM.',4300)}
}
let userMuted=false;
function connectAudio(){
  if(!mixer){
    mixer=new AudioContext();audioBus=mixer.createMediaStreamDestination();
    audioLink=mixer.createMediaElementSource(track);
    audioLink.connect(mixer.destination);audioLink.connect(audioBus);
  }
  if(mixer.state==='suspended')mixer.resume().catch(()=>{});
}
function soundStatus(){
  icon('sound',soundOn?'sound':'mute');
  $('sound').title=soundOn?'Turn off music (M)':'Play music (M)';
  $('sound').setAttribute('aria-label',$('sound').title);$('sound').classList.toggle('active',soundOn);
}
async function setSound(enabled,restart=false){
  soundOn=enabled;soundStatus();
  if(!enabled){track.pause();return}
  try{
    connectAudio();if(restart)track.currentTime=0;
    await track.play();
  }catch(e){
    if(e.name==='AbortError')return;
    soundOn=false;soundStatus();notify('Audio could not play. Choose a different track.');
  }
}
function toggleSound(){userMuted=soundOn;setSound(!soundOn)}
function chooseSong(file){
  track.pause();if(ownURL)URL.revokeObjectURL(ownURL);
  ownURL=file?URL.createObjectURL(file):'';
  track.src=ownURL||asset('song');
  $('songTitle').textContent=file?file.name:'Velvet Hours · Original instrumental';
  $('songs').close();userMuted=false;setSound(true,true);
}
function save(blob,ext){
  if(!blob||!blob.size){notify('Nothing was recorded. Please try again.');return}
  const a=document.createElement('a');const href=URL.createObjectURL(blob);
  a.href=href;a.download='Box Set '+new Date().toISOString().slice(0,19).replaceAll(':','-').replace('T',' ')+'.'+ext;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(href),60000);
}
function snapshot(){
  output.toBlob(b=>save(b,'png'),'image/png');
}
function record(){
  if(recorder){
    if(recorder.state!=='inactive')recorder.stop();return;
  }
  if(!window.MediaRecorder||!output.captureStream){notify('Recording needs a browser with MediaRecorder. Try Chrome or Edge.');return}
  try{
    connectAudio();
    const feed=output.captureStream(30),chunks=[];
    feed.addTrack(audioBus.stream.getAudioTracks()[0]);
    const format=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(s=>MediaRecorder.isTypeSupported(s));
    const rec=new MediaRecorder(feed,{...(format?{mimeType:format}:{}),videoBitsPerSecond:7400000});
    rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    rec.onstop=()=>{
      feed.getVideoTracks().forEach(t=>t.stop());
      const type=rec.mimeType||format||'video/webm';
      save(new Blob(chunks,{type}),type.includes('mp4')?'mp4':'webm');
      recorder=null;$('record').classList.remove('active');label('record','Record');$('clock').hidden=true;wake();
    };
    rec.onerror=()=>notify('Recording stopped unexpectedly.');
    rec.start(1000);recorder=rec;clipStarted=now();
    $('record').classList.add('active');label('record','Stop');label('clock','00:00');$('clock').hidden=false;
  }catch(e){console.error(e);notify('Recording unavailable. Try the latest Chrome or Edge.')}
}
let idleTimer;
function wake(){
  stage.classList.remove('idle');clearTimeout(idleTimer);
  if(document.fullscreenElement||running||mode==='camera'||recorder)idleTimer=setTimeout(()=>{
    if(document.fullscreenElement||running||mode==='camera'||recorder)stage.classList.add('idle')
  },2200);
}
async function full(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await stage.requestFullscreen();
  }catch{notify('Full screen is unavailable in this browser.')}
}
function dialog(name){
  const d=$(name);
  if(document.fullscreenElement)stage.append(d);
  else document.body.append(d);
  if(name==='instructions')$('credits').href=asset('credits');
  d.showModal();
}
function pointer(e){
  const r=output.getBoundingClientRect();
  return [clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height)];
}
function bind(){
  $('camera').onclick=camera;$('exitInput').onclick=()=>swap('sample',photo);
  $('help').onclick=()=>dialog('instructions');$('music').onclick=()=>dialog('songs');
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
  for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',e=>{
    const r=d.getBoundingClientRect();
    if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close();
  });
  $('upload').onclick=()=>$('file').click();$('file').onchange=e=>{openMedia(e.target.files[0]);e.target.value=''};
  $('ownSong').onclick=()=>$('songFile').click();$('songFile').onchange=e=>{if(e.target.files[0])chooseSong(e.target.files[0]);e.target.value=''};
  $('restore').onclick=()=>chooseSong(null);
  $('sound').onclick=toggleSound;$('full').onclick=full;$('play').onclick=playSequence;
  $('record').onclick=record;$('snapshot').onclick=snapshot;
  $('undo').onclick=()=>undo(false);$('clear').onclick=()=>undo(true);
  $('scrub').oninput=e=>{
    const t=Number(e.target.value);
    if(running)began=now()-t*1000;
    if(soundOn&&isFinite(track.duration))track.currentTime=t%track.duration;
    changeSequence(t);status();wake();
  };
  presets.forEach((el,i)=>el.onclick=()=>place(i));
  output.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary)return;
    output.setPointerCapture(e.pointerId);
    if(running||timeline){if(running&&soundOn)setSound(false);stopSequence(true)}
    dragStart=pointer(e);down=true;manual=null;wake();
  });
  output.addEventListener('pointermove',e=>{if(down&&e.isPrimary)manual=rect(dragStart,pointer(e))});
  output.addEventListener('pointerup',e=>{
    if(!down||!e.isPrimary)return;
    const box=rect(dragStart,pointer(e));
    if(valid(box))nextBox(box);else notify('Drag diagonally to draw a larger box.',1800);
    down=false;manual=dragStart=null;
  });
  output.addEventListener('pointercancel',()=>{down=false;manual=dragStart=null});
  window.addEventListener('dragover',e=>e.preventDefault());
  window.addEventListener('drop',e=>{e.preventDefault();openMedia(e.dataTransfer.files[0])});
  document.addEventListener('fullscreenchange',wake);
  document.addEventListener('pointermove',wake);
  document.addEventListener('pointerdown',wake);
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||document.querySelector('dialog[open]'))return;
    const k=e.key.toLowerCase();
    const shortcuts={
      ' ':()=>nextBox(valid(gesture.preview)?gesture.preview:standard[((layers.at(-1)?.kind??-1)+1)%4]),
      z:()=>undo(),r:()=>undo(true),p:playSequence,f:full,s:snapshot,v:record,m:toggleSound,
      '?':()=>dialog('instructions'),h:()=>dialog('instructions'),
    };
    if(k>='1'&&k<='4'&&k.length===1)place(Number(k)-1);
    else if(Object.hasOwn(shortcuts,k)){e.preventDefault();shortcuts[k]()}
  });
  window.addEventListener('pagehide',()=>{stream?.getTracks().forEach(t=>t.stop());track.pause()});
}
async function launch(){
  photo=await intro();track.src=asset('song');
  const art=[silkPrint(),redPrint(),...geminiPrint()];
  render=webRenderer(output,art)||softwareRenderer(output,art);
  drawMedia(photo);head=[.506,.411,248,.158];
  makeThumbs();thumbs=false;
  render(src,rev,layers,null,0,null,head,1);
  $('loading').hidden=true;bind();status();requestAnimationFrame(frameLoop);
  for(const kind of ['hands','face','segment']){
    try{detectors[kind]=new Tracker(kind,updateTracker,trackerError)}catch(e){trackerError(kind,e)}
  }
}
launch().catch(e=>{console.error(e);$('loading').textContent='Box Set could not start. Please open in Chrome or Edge.'});
