// The artwork is drawn independently of the live pixels, at print resolution.
function surface(w,h) {
  const c=document.createElement('canvas'); c.width=w; c.height=h; return c;
}
function silkPrint() {
  const sheet=surface(1600,1200), p=sheet.getContext('2d');
  const ink='#48251e', gold='#e7b77e';
  const label=(s,x,y,width,size,serif=false,outline=0)=>{
    p.save();p.translate(x,y);
    p.font=serif?size+'px Silk':('900 '+size+'px Arial, sans-serif');
    p.textAlign='center';
    p.scale(width/p.measureText(s).width,1);
    if(outline){p.strokeStyle=gold;p.lineJoin='round';p.lineWidth=outline;p.strokeText(s,0,0)}
    p.fillStyle=ink;p.fillText(s,0,0);p.restore();
  };
  p.lineJoin='miter';
  for(const [inset,lw,color] of [[22,11,gold],[22,6,ink],[37,6,gold],[37,3,ink]]){
    p.strokeStyle=color;p.lineWidth=lw;p.beginPath();
    p.moveTo(642,inset);p.lineTo(inset,inset);p.lineTo(inset,1200-inset);p.lineTo(1600-inset,1200-inset);p.lineTo(1600-inset,inset);p.lineTo(958,inset);p.stroke();
  }
  label('AN EVENING WITH',800,39,303,32,false,5);
  label('Silk Sonic',800,237,710,155,true,5);
  // high looping k terminal on the 1970s title
  const flourish=new Path2D('M628 144 C629 100 647 80 669 80 C706 80 703 125 682 126 C669 126 657 109 672 97 C680 91 689 94 689 100 C689 81 654 77 650 113 L650 144 Z');
  p.strokeStyle=gold;p.lineWidth=3;p.stroke(flourish);p.fillStyle=ink;p.fill(flourish);
  label('Bruno Mars  ˖  Anderson .Paak',800,1022,955,77,true,8);
  label('◊  WITH SPECIAL GUEST HOST BOOTSY COLLINS  ◊',800,1098,735,29,false,8);
  return sheet;
}
function redPrint(){
  const sheet=surface(900,1000),p=sheet.getContext('2d');
  // Brush lettering, defined as one custom mark.
  p.save();p.translate(78,376);p.transform(.99,-.025,-.14,1,0,0);p.fillStyle='#fff4e9';
  p.shadowColor='#6b190f';p.shadowBlur=3;p.shadowOffsetY=3;
  for (const shape of [
    'M26 4L0 25 27 33 32 42 36 30 12 23 27 10Z',
    'M32 5L34 18 44 13 46 2 51 1 49 35 44 31 44 20 36 25 34 34 29 36 28 6Z',
    'M48 35L57 5 64 2 79 36 71 31 61 12 59 20 67 18 68 22 57 27 54 35Z',
    'M74 32L73 1 78 1 91 19 95 2 100 0 97 35 79 14 80 33Z',
    'M121 4L103 16 102 24 124 37 126 17 112 20 117 24 120 24 119 28 108 21 125 6Z',
    'M122 10L153 2 146 10 133 13 128 31 126 29 124 37 120 33Z M127 17L149 14 143 20 126 23Z M124 29L146 23 144 31 127 35Z',
    'M151 8L180 4 164 18 168 36 157 27 147 42 145 26 169 8Z',
    'M199 4L175 17 207 25 177 38 178 32 191 26 166 20 175 11 202 1Z'
  ])p.fill(new Path2D(shape));
  p.restore();p.save();p.translate(894,135);p.rotate(-Math.PI/2);
  p.font='bold italic 28px Arial';p.fillStyle='#fff4e9';p.fillText('1 2 3 4 ⑤',0,0);p.restore();
  return sheet;
}
function geminiPrint() {
  const sheet=surface(768,768),p=sheet.getContext('2d');
  p.translate(384,384);p.scale(3,3);
  // Face contours reveal the untreated skin. The two mirrored lenses curve into horns.
  const lens=p.createLinearGradient(0,-21,0,26);
  for (const [t,c] of [[0,'#35312f'],[.25,'#101216'],[.46,'#273138'],[.54,'#111417'],[1,'#030508']])lens.addColorStop(t,c);
  for(const sign of [-1,1]){
    p.save();p.scale(sign,1);
    const horn=p.createLinearGradient(50,-10,106,-13);
    horn.addColorStop(0,'#161311');horn.addColorStop(.55,'#30251e');horn.addColorStop(.59,'#998e7f');horn.addColorStop(.7,'#ccc8bd');horn.addColorStop(1,'#eee6d5');
    p.fillStyle=horn;p.strokeStyle='#c3ae9c';p.lineWidth=.8;
    const end=new Path2D('M49 -25 C75 -11 99 -23 106 -58 Q116 -14 77 8 L63 8Z');
    p.fill(end);p.stroke(end);
    const glass=new Path2D('M5 -10 Q25 -18 60 -14 Q79 -13 81 -5 L75 10 Q68 21 34 17 Q20 16 15 3Z');
    p.fillStyle=lens;p.strokeStyle='#3c3533';p.lineWidth=2;p.fill(glass);p.stroke(glass);
    p.fillStyle='rgba(237,249,244,.66)';p.fill(new Path2D('M12 -9 Q51 -15 68 -10 L59 -6 Q26 -10 12 -9Z'));
    p.strokeStyle='#867461';p.lineWidth=1;p.stroke(new Path2D('M23 12 Q38 22 64 14'));
    p.fillStyle='rgba(190,213,217,.19)';p.fill(new Path2D('M58 -9 L66 -7 58 11 47 15Z'));p.restore();
  }
  p.lineWidth=5;p.strokeStyle='#211a1b';p.stroke(new Path2D('M-17 -5 Q0 -13 17 -5'));
  // Cut the central teardrop out of the glasses.
  const split=new Path2D('M-12 -15 Q-59 23 -19 63 L-14 52 L14 67 Q0 85 -22 106 L-21 92 C-70 77 -101 30 -78 8 L-66 -12 L-84 -22 Q-65 -16 -44 -31 L-30 -45Z M-8 -16 L26 -57 L29 -43 Q62 -31 80 -19 L73 -7 Q104 41 37 94 L8 62 Q55 39 18 -5 L15 4Z');
  p.save();p.globalCompositeOperation='destination-in';p.fillStyle='white';p.fill(split);p.restore();
  // Restore the upturned horn tips outside the silhouette.
  for(const s of [-1,1]){
    p.save();p.scale(s,1);
    const g=p.createLinearGradient(75,0,108,-14);g.addColorStop(0,'#241e1b');g.addColorStop(.33,'#161616');g.addColorStop(.36,'#a79d91');g.addColorStop(1,'#edeae5');
    p.fillStyle=g;p.fill(new Path2D('M61 -22 Q97 -11 106 -58 Q116 -14 77 8Z'));p.restore();
  }
  p.strokeStyle='#f2d2b99c';p.lineWidth=.9;p.stroke(split);
  const matte=surface(768,768),m=matte.getContext('2d');m.translate(384,384);m.scale(3,3);m.fillStyle='white';m.fill(split);
  return [sheet,matte];
}
