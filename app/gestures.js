const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const rect=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])];
const valid=b=>b&&b[2]>.073&&b[3]>.12;
const dist=(a,b)=>Math.hypot((a[0]-b[0])*W,(a[1]-b[1])*H);
const mix=(a,b,r)=>a.map((v,i)=>v+(b[i]-v)*r);
const shift=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(b[i]-v)));
const CHRISTMAS=4;
// Placement order is independent of the renderer's effect IDs.
const effectOrder=[CHRISTMAS,0,1,2,3];
const christmasBox=[.29,.03,.42,.795];
const standard=[[.254,.102,.532,.709],[.33,.087,.348,.733],[.24,.106,.456,.675],[.349,.055,.355,.739],christmasBox];
function nextKind(layers){
  const previous=effectOrder.indexOf(layers.at(-1)?.kind);
  return effectOrder[(previous+1)%effectOrder.length];
}
// A pinch or a short steady hold commits a layer. The corners must move
// before another hold can fire, even when tracking drops for a few frames.
class Gesture {
  constructor(){this.clear()}
  clear(){
    this.last=-Infinity;this.preview=null;this.until=0;this.previous=null;this.candidate=null;
    this.since=0;this.pinch=false;this.closed=0;this.progress=0;
  }
  lock(box,now) {
    this.previous=box?.slice();this.until=now+780;this.candidate=null;this.progress=0;
  }
  observe(hands,now) {
    if(!hands||hands.length!==2){
      if(now-this.last>220){this.preview=null;this.candidate=null;this.progress=0;this.pinch=false;this.closed=0}
      return null;
    }
    const points=hands.map(h=>h[0].map(x=>clamp(x)));
    const next=rect(...points);
    const elapsed=now-this.last;
    const ratio=Math.min(...hands.map(h=>dist(h[0],h[1])/Math.max(20,dist(h[2],h[3]),dist(h[4],h[5])*.8)));
    this.closed=ratio<.35?this.closed+1:0;
    const pinchStart=this.closed===2&&!this.pinch;
    if(ratio>.53)this.pinch=false;
    if(pinchStart)this.pinch=true;
    const blend=this.preview&&elapsed<270?clamp(.31+4*shift(this.preview,next),.32,.88):1;
    const box=this.preview=blend===1?next:mix(this.preview,next,blend);this.last=now;
    const moved=!this.previous||shift(box,this.previous)>.078;
    if(now<this.until||!valid(box)||!moved){this.candidate=null;this.progress=0;return null}
    if(!this.candidate||shift(this.candidate,box)>.034){this.candidate=box;this.since=now}
    this.progress=clamp((now-this.since)/770);
    if(pinchStart||this.progress===1){this.lock(box,now);return box.slice()}
    return null;
  }
}
const duration=14+14/30;
const cues=[1.38,4.92,8.20,11.59,13.10];
const stageBoxes=[christmasBox,[.255,.104,.531,.708],[.537,.083,.328,.725],[.186,.115,.461,.652],[.54,.029,.358,.708]];
// Use a tighter layout for still images dropped onto the stage.
const stillBoxes=[christmasBox,[.255,.104,.531,.708],[.377,.081,.351,.725],[.186,.115,.461,.652],[.418,.04,.358,.708]];
function sequence(t,still){
  const stamps=still?stillBoxes:stageBoxes;
  const frames=[
    [0,[.149,.141,.007,.014]],[.36,[.157,.133,.079,.063]],[.82,[.218,.105,.36,.42]],[1.28,stamps[0]],
    [1.70,stamps[0]],[2.35,[.18,.054,.50,.67]],[2.88,[.32,.077,.18,.27]],
    [3.39,[.48,.159,.23,.56]],[4.15,stamps[1]],[5.28,stamps[1]],
    [5.93,[.43,.073,.22,.45]],[6.67,[.24,.187,.101,.12]],[7.22,[.21,.075,.33,.62]],
    [8,stamps[2]],[8.55,stamps[2]],[9.12,[.19,.05,.44,.65]],[9.87,[.24,.23,.205,.24]],
    [10.47,[.368,.115,.23,.61]],[11.32,stamps[3]],[12.14,stamps[3]],
    [12.48,[.44,.12,.29,.56]],[13.02,stamps[4]],[13.55,stamps[4]],
    [14.17,[.265,.30,.25,.26]],[duration,[.186,.18,.09,.063]]
  ];
  const i=frames.findIndex(a=>a[0]>t);
  const a=frames[Math.max(0,i-1)],b=frames[i]||frames.at(-1);
  const s=clamp((t-a[0])/(b[0]-a[0]||1));
  let guide=mix(a[1],b[1],s*s*(3-2*s));
  guide=guide.map((x,i)=>x+.0024*Math.sin(9*t+7*i)+.0021*Math.sin(5.7*t+i));
  const layers=[];
  for(let index=0;index<cues.length && cues[index]<=t;index++){
    layers.push({box:stamps[index],kind:effectOrder[index]});
  }
  return {layers,guide};
}

// Match a small patch between video frames. Model landmarks re-anchor
// the patches throughout the take so errors cannot accumulate indefinitely.
class Motion {
  constructor(){
    this.grid=surface(160,90);
    this.ctx=this.grid.getContext('2d',{willReadFrequently:true});
    this.reset();
  }
  reset(){this.frames=[];this.tips=null;this.rev=-1}
  offset(pt,prev,next){
    let x=Math.round(pt[0]*160),y=Math.round(pt[1]*90);
    if(x<6||x>153||y<6||y>83)return [0,0];
    let bx=0,by=0,best=1e9;
    const score=(dx,dy)=>{
      if(x+dx<6||x+dx>153||y+dy<6||y+dy>83)return;
      let err=(dx*dx+dy*dy)*1.5;
      const off=(dy*160+dx)*4;
      for(let j=-6;j<=6;j++){
        const base=((y+j)*160+x)*4+1;
        for(let k=base-24;k<=base+24;k+=4){
          err+=Math.abs(prev[k]-next[k+off])+.4*Math.abs(prev[k-1]-next[k+off-1]);
        }
        if(err>=best)return;
      }
      if(err<best){best=err;bx=dx;by=dy}
    };
    score(0,0);
    if(best>300){
      for(let dy=-10;dy<=10;dy+=2)for(let dx=-10;dx<=10;dx+=2)score(dx,dy);
      const a=bx,b=by;
      for(let dy=b-1;dy<=b+1;dy++)for(let dx=a-1;dx<=a+1;dx++)score(dx,dy);
    }
    return best<5260?[bx/160,by/90]:[0,0];
  }
  advance(pt,t){
    let x=pt[0],y=pt[1];
    for(let i=1;i<this.frames.length;i++){
      const f=this.frames[i];
      if(f.time<=t)continue;
      const [dx,dy]=this.offset([x,y],this.frames[i-1].data,f.data);
      x+=dx;y+=dy;
    }
    return [clamp(x),clamp(y)];
  }
  setTips(hands,t){
    if(hands.length!==2){this.tips=null;return hands}
    this.tips=hands.map(h=>this.advance(h[0],t));
    return hands.map((h,i)=>h.map(p=>[p[0]+this.tips[i][0]-h[0][0],p[1]+this.tips[i][1]-h[0][1]]));
  }
  step(src,t,rev){
    if(rev===this.rev)return;
    this.rev=rev;
    const prev=this.frames.at(-1);
    this.ctx.drawImage(src,0,0,160,90);
    this.frames.push({time:t,data:this.ctx.getImageData(0,0,160,90).data});
    if(this.frames.length>18)this.frames.shift();
    if(!prev)return;
    if(this.tips&&gesture.preview){
      this.tips=this.tips.map(p=>this.advance(p,prev.time));
      const updated=rect(...this.tips);
      if(shift(gesture.preview,updated)>.004)gesture.preview=mix(gesture.preview,updated,.82);
    }
    if(head&&t-faceAt<460){
      const [x,y]=this.advance(head,prev.time);
      head[0]=x;
      head[1]=y;
    }
  }
}

