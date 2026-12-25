const W=1280,H=720;
const vertex=`#version 300 es
out vec2 uv;
void main(){
  vec2 a=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(a*2.-1.,0.,1.);uv=vec2(a.x,1.-a.y);
}`;
const fragment=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 outputPixel;
uniform sampler2D footage,mask,title,changes,glasses,split,overlay;
const int maxBoxes=5;
uniform vec4 boxes[maxBoxes],guide,head;
uniform int kinds[maxBoxes],count,hasMask;
uniform float seed,exposure;
const vec2 dim=vec2(1280.,720.);
float sat(float x){return clamp(x,0.,1.);}
float light(vec3 c){return dot(c,vec3(.28,.58,.14));}
float noise(vec2 pt){
  vec3 a=fract(vec3(pt.xyx)*vec3(.1031,.11369,.13787));
  a+=dot(a,a.yzx+19.19);
  return fract((a.x+a.y)*a.z)-.5;
}
vec3 blueFilm(float x){
  vec3 base=mix(vec3(.037,.016,.104),vec3(.099,.128,.50),smoothstep(.06,.32,x));
  base=mix(base,vec3(.13,.263,.84),smoothstep(.28,.46,x));
  base=mix(base,vec3(.38,.79,1.),smoothstep(.42,.61,x));
  return mix(base,vec3(.90,1.,1.),smoothstep(.57,.88,x));
}
vec3 over(vec3 under,vec4 top){return mix(under,top.rgb,top.a);}
bool inside(vec2 v){return all(greaterThanEqual(v,vec2(0.)))&&all(lessThanEqual(v,vec2(1.)));}
void main(){
 vec3 base=texture(footage,uv).rgb;
 vec3 col=base;
 int id=-1;vec2 q=uv;
 for(int i=0;i<maxBoxes;i++){
    if(i>=count)break;
    vec2 d=(uv-boxes[i].xy)/boxes[i].zw;
    if(inside(d)){q=d;id=kinds[i];}
 }
 if(id==4){
   col=over(base,texture(overlay,uv));
 }else if(id>=0){
   vec2 px=uv*dim;
   float n=noise(floor(px)+seed);
   float gn=noise(floor(px/1.9)+seed);
   float l=light(base)*exposure;
   if(id==0){
     float mid=.38;
     float matte=hasMask==1?smoothstep(.2,.78,texture(mask,uv).r):1.;
     float back=mix(.60,.202,smoothstep(.16,.46,q.y+noise(floor(px/4.))*.044));
     l=mix(back,l,matte);
     float paper=noise(floor(px/2.8));
     float s=smoothstep(mid-.012,mid+.012,l+(n*.087+gn*.055+paper*.024)*(.37+.63*(1.-smoothstep(.03,.13,abs(l-mid)))));
     col=mix(vec3(.33,.193,.163),vec3(.797,.583,.365),s);
     col=over(col,texture(title,q));
     col+=.033*paper+.035*n+.011*gn;
   }else if(id==2){
     vec2 o=vec2(1.9)/dim;
     float soft=light(texture(footage,uv+o).rgb+texture(footage,uv-o).rgb+
           texture(footage,uv+o*vec2(1.,-1.)).rgb+texture(footage,uv+o*vec2(-1.,1.)).rgb)*.25*exposure;
     float t=mix(l,soft,.76);
     if(hasMask==1)t=mix(mix(.375,.045,smoothstep(.1,.4,q.y)),t,smoothstep(.15,.84,texture(mask,uv).r));
     col=blueFilm(t);
     col+=(n*.18+gn*.17+noise(floor(px/3.8)+seed)*.08)*(.12+.88*smoothstep(.12,.6,t));
     col+=.014*sin(px.y*3.14)*smoothstep(.16,.55,t);
   }else{
     float fg=hasMask==1?smoothstep(.28,.74,texture(mask,uv).r):1.;
     if(id==1){
        vec3 skin=mix(vec3(.055,.029,.043),vec3(1.,.185,.084),smoothstep(.075,.61,l));
        skin+=vec3(.17,.61,.44)*smoothstep(.62,.95,l);
        vec3 bg=mix(vec3(.023,.407,.72),vec3(.009,.295,.565),q.y);
        col=mix(bg,skin,fg);
        if(head.z>0.){
           vec2 rel=(uv-head.xy)*dim;
           float c=cos(head.w),s=sin(head.w);
           vec2 v=vec2(.5,.5)+mat2(c,-s,s,c)*rel/head.z;
           if(inside(v)){
             col=mix(col,base*vec3(.92,.82,.74),texture(split,v).a*.98);
             col=over(col,texture(glasses,v));
           }
        }
        col+=n*.020;
     }else{
        float intensity=smoothstep(.018,.96,l);
        vec3 crimson=mix(vec3(.139,.042,.053),vec3(.994,.251,.195),intensity);
        vec3 bg=mix(vec3(.961,.261,.193),vec3(.776,.164,.123),q.y*q.y);
        col=mix(bg,crimson,fg);
        col=over(col,texture(changes,q));
        col+=.025*n+.013*gn;
     }
   }
 }
 if(guide.z>0.){
   vec2 r=(abs(uv-guide.xy-.5*guide.zw)-.5*guide.zw)*dim;
   float e=abs(max(r.x,r.y));
   col=mix(col,vec3(.05,.19,.01),.54*(1.-smoothstep(1.1,3.,e)));
   col=mix(col,vec3(.62,1.,.417),1.-smoothstep(.45,1.21,e));
 }
 outputPixel=vec4(col,1.);
}`;
function webRenderer(canvas,art){
 const gl=canvas.getContext('webgl2',{alpha:false,premultipliedAlpha:false,antialias:false,preserveDrawingBuffer:true,depth:false});
 if(!gl)return null;
 const program=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,src);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(program,shader);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);gl.viewport(0,0,W,H);
 const samplers=['footage','mask','title','changes','glasses','split','overlay'];
 const u=Object.fromEntries([...samplers,'count','kinds','boxes','guide','seed','head','hasMask','exposure'].map(key=>[key,gl.getUniformLocation(program,key)]));
 samplers.forEach((key,i)=>{
   gl.activeTexture(gl.TEXTURE0+i);let t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.uniform1i(u[key],i);
   if(key==='overlay')gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,W,H);
   else if(i>1)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,art[i-2]);
   if(i===1)gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([255]));
 });
 gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
 let prevMask,srcTime=-1;
 return (src,revision,layers,guide,time,mask,head,exposure,overlay)=>{
    if(revision!==srcTime){
      gl.activeTexture(gl.TEXTURE0);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
      srcTime=revision;
    }
    if(mask&&mask!==prevMask){
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,mask.width,mask.height,0,gl.RED,gl.UNSIGNED_BYTE,mask.pixels);
      prevMask=mask;
    }
    if(overlay){
      gl.activeTexture(gl.TEXTURE0+samplers.indexOf('overlay'));
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,overlay);
    }
    gl.uniform1i(u.hasMask,mask?1:0);
    gl.uniform4fv(u.head,head?head.slice(0,4):[0,0,0,0]);
    gl.uniform1f(u.seed,Math.floor(time*.023)%1024);
    gl.uniform1f(u.exposure,exposure);
    gl.uniform1i(u.count,layers.length);
    if(layers.length){
      gl.uniform1iv(u.kinds,layers.map(l=>l.kind));
      gl.uniform4fv(u.boxes,layers.flatMap(l=>l.box));
    }
    gl.uniform4fv(u.guide,guide||[0,0,-1,-1]);
    gl.drawArrays(gl.TRIANGLES,0,3);
 };
}
// Canvas path for devices on which hardware acceleration is disabled.
function softwareRenderer(canvas,art){
 const ctx=canvas.getContext('2d',{alpha:false});
 const scratch=surface(W,H),p=scratch.getContext('2d',{willReadFrequently:true});
 const tints=[[84,49,42],[202,149,94]];
 let last=-1,img;
 return (src,revision,layers,guide,time,mask,head,exposure,overlay)=>{
   if(last!==revision){p.drawImage(src,0,0);img=p.getImageData(0,0,W,H);last=revision}
   const data=img.data;
   ctx.drawImage(src,0,0);
   for(const {kind,box} of layers){
     let [x,y,w,h]=box.map((v,i)=>Math.floor(v*(i%2?H:W)));
     if(w<1||h<1)continue;
     if(kind===CHRISTMAS){
       // Each box starts from the source, covering any older look beneath it.
       ctx.drawImage(src,x,y,w,h,x,y,w,h);
       ctx.drawImage(overlay,x,y,w,h,x,y,w,h);
       continue;
     }
     const frame=ctx.createImageData(w,h),d=frame.data;
     for(let j=0,b=0;j<h;j++)for(let i=0;i<w;i++,b+=4){
       const k=4*((j+y)*W+i+x);
       const l=(.28*data[k]+.58*data[k+1]+.14*data[k+2])*exposure;
       const m=mask?mask.pixels[Math.floor((y+j)/H*mask.height)*mask.width+Math.floor((x+i)/W*mask.width)]/255:1;
       const n=Math.random()-.5;
       let r,g,z;
       if(kind===0){[r,g,z]=tints[l+16*n>98?1:0];r+=n*10;g+=n*10;z+=n*10}
       if(kind===1){r=6+m*(Math.max(12,l*1.6)-6);g=96+m*(l*.33-96);z=168+m*(l*.21-168)}
       if(kind===2){r=8+Math.max(0,l-106)*1.4+n*18;g=4+Math.max(0,l-60)*1.9+n*20;z=22+Math.max(0,l-24)*2+n*20}
       if(kind===3){r=235+m*(l-204);g=59+m*(l*.31-52);z=43+m*(l*.22-34)}
       d[b]=r;d[b+1]=g;d[b+2]=z;d[b+3]=255;
     }
     ctx.putImageData(frame,x,y);
     if(kind===0||kind===3)ctx.drawImage(art[kind===0?0:1],x,y,w,h);
     if(kind===1&&head){const [a,b,s,r]=head;ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.translate(a*W,b*H);ctx.rotate(r);ctx.drawImage(art[2],-s/2,-s/2,s,s);ctx.restore()}
   }
   if(guide){ctx.strokeStyle='#9cff60';ctx.lineWidth=1.7;ctx.strokeRect(...guide.map((v,i)=>v*(i%2?H:W)))}
 };
}
