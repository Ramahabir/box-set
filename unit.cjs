'use strict';
const fs=require("node:fs"),assert=require("node:assert/strict");
const code=fs.readFileSync(__dirname+'/app/gestures.js','utf8');
const W=1280,H=720;
const {Gesture,Motion,sequence,duration,nextKind,standard}=eval(code+'\n;({Gesture,Motion,sequence,duration,nextKind,standard})');
for(const still of [false,true]){
  const samples=[0,1.7,5.1,8.5,12,13.09,13.1,14.4].map(t=>sequence(t,still).layers.length);
  assert.deepEqual(samples,[0,1,2,3,4,4,5,5]);
  const order=[4,0,1,2,3];
  assert.deepEqual(sequence(1.38,still).layers,[{kind:4,box:standard[4]}]);
  const completed=sequence(13.1,still).layers;
  assert.deepEqual(completed.map(layer=>layer.kind),order);
  for(let i=0;i<=order.length;i++){
    assert.equal(nextKind(completed.slice(0,i)),order[i%order.length]);
  }
  assert(standard[4][2]<1 && standard[4][3]<1);
}
assert.equal(Math.round(duration*30),434);
const g=new Gesture();
function pair(x,pinched){
 return [[x,.18],[x+.45,.82]].map(([x,y])=>[[x,y],[x+(pinched?.005:.071),y],[x,y],[x+.1,y],[x,y],[x,y+.12]]);
}
assert.equal(g.observe(pair(.2,false),10),null);
assert.equal(g.observe(pair(.2,true),60),null);
assert.equal(g.observe(pair(.2,true),120).length,4);
assert.equal(g.observe(pair(.2,true),1300),null);
assert.equal(g.observe(pair(.3,false),2300),null);
assert.equal(g.observe(pair(.3,false),3200).length,4);
assert.equal(g.observe([],4100),null);assert.equal(g.preview,null);
const motion=Object.create(Motion.prototype);
function frame(x,y) {
 const data=new Uint8ClampedArray(160*90*4);
 for(let j=-1;j<12;j++)for(let i=-4;i<4;i++){const offset=4*((y+j)*160+(x+i));data[offset]=211;data[offset+1]=163}
 return data;
}
motion.frames=Array.from({length:6},(_,i)=>({time:i*35,data:frame(32+i*3,24+i*2)}));
const result=motion.advance([32/160,24/90],0);
console.log(result[0]*160,result[1]*90);assert(Math.abs(result[0]*160-47)<.001&&Math.abs(result[1]*90-34)<.001);
console.log("OK • 5 timed stamps, wraparound, pinch, hold, no duplicates, missing-hand reset, patch tracking across 5 frames.",result);


