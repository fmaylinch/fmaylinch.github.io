const $=id=>document.getElementById(id);
const g=$('board').getContext('2d'), sheet=document.createElement('canvas'),sctx=sheet.getContext('2d',{willReadFrequently:true});
const rects=[[60,26,290,280],[461,32,309,276],[879,7,305,260],[115,332,220,292],[492,331,235,292],[926,330,210,292],[98,666,256,214],[465,680,320,191],[912,636,239,270],[70,913,311,335],[547,913,156,334],[901,925,257,327]];
function prepare(){
 sheet.width=sheet.height=1254;sctx.drawImage($('sheet'),0,0);
 const frame=sctx.getImageData(0,0,1254,1254),d=frame.data;
 for(let i=0;i<d.length;i+=4){
  const k=d[i+1]-Math.max(d[i],d[i+2]);
  if(k>20){d[i+3]=Math.max(0,255-k*2.7);d[i+1]=Math.min(d[i+1],Math.max(d[i],d[i+2]))}
 }
 sctx.putImageData(frame,0,0);
 $('gem').getContext('2d').drawImage(sheet,...rects[6],0,0,56,46);
 g.imageSmoothingEnabled=false;
 draw(performance.now())
}
function sprite(i,x,y,h){
 const r=rects[i],w=Math.round(h*r[2]/r[3]);
 g.drawImage(sheet,...r,Math.round(x-w/2),Math.round(y-h),w,h)
}
function pos(x,y){return [640+82*(x+y-6),278+31*(4-x+y-2)]}
function poly(points,fill,line,width=1){
 g.beginPath();for(const p of points)g.lineTo(...p);g.closePath();
 if(fill){g.fillStyle=fill;g.fill()}if(line){g.lineWidth=width;g.strokeStyle=line;g.stroke()}
}
function line(a,b,color,w=2,dash=[]){
 g.beginPath();g.moveTo(...a);g.lineTo(...b);g.strokeStyle=color;g.lineWidth=w;g.setLineDash(dash);g.stroke();g.setLineDash([])
}
function rh(x,y,w,h,fill,stroke,l){poly([[x-w,y],[x,y-h],[x+w,y],[x,y+h]],fill,stroke,l)}
function oval(x,y,w,h,color){g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill()}
function glow(x,y,r,c){const grd=g.createRadialGradient(x,y,0,x,y,r);grd.addColorStop(0,c);grd.addColorStop(1,'transparent');g.fillStyle=grd;g.fillRect(x-r,y-r,r*2,r*2)}
function sparkle(x,y,r,c){poly([[x,y-r],[x+r*.2,y-r*.2],[x+r*.76,y],[x+r*.2,y+r*.2],[x,y+r],[x-r*.2,y+r*.2],[x-r*.76,y],[x-r*.2,y-r*.2]],c)}
function block(x,y,w,h,depth,c1,c2,top){
 poly([[x-w,y-depth],[x,y+h-depth],[x,y+h],[x-w,y]],c1);
 poly([[x+w,y-depth],[x,y+h-depth],[x,y+h],[x+w,y]],c2);
 rh(x,y-depth,w,h,top)
}
const backdrop=document.createElement('canvas');
function scenery(){
 g.drawImage($('sky'),0,0,1280,532);
 // The roof is built in layers so the front face follows the tile grid.
 const corners=[[-.5,-.5],[8.5,-.5],[8.5,4.5],[-.5,4.5]].map(p=>pos(...p));
 for(let d=29;d>=0;d--){
  poly(corners.map(([x,y])=>[x,y+d]),d>24?'#070a24':d>21?'#323761':d>9?'#161c40':d>5?'#5e6190':d>2?'#ab783d':'#ffd788')
 }
 for(let a=0;a<9;a++)for(let b=0;b<5;b++){
  const [x,y]=pos(a,b);
  rh(x,y,82,31,(a+b)%2?'#136279':'#14576c','#082d48',2);
  line([x-78,y],[x,y-29],'#35879a',1.8);
  line([x,y-29],[x+78,y],'#2d7b8b',1.8);
  if(b===3){rh(x,y,79,29,'#39d8d12a');rh(x,y,70,26,null,'#75d9da55',1.6)}
  if(a<8&&b<4)rh(x+82,y,4.2,2,'#62a6ac')
 }
 for(let i=0;i<4;i++){
  const a=corners[i],b=corners[(i+1)%4],back=i<2;
  for(let j=0;j<(back?24:5);j++)line([a[0],a[1]-j],[b[0],b[1]-j],j<3?'#ffc665':j<6?'#502f41':j<17?'#1a2149':j<21?'#515983':'#9397bc',2.4);
  const count=i%2?5:9;
  for(let v=0;v<=count;v++){
   const x=a[0]+(b[0]-a[0])*v/count,y=a[1]+(b[1]-a[1])*v/count;
   if(back){
    block(x,y+3,11,5,32,'#252651','#121638','#635c7e');
    block(x,y-22,12,5,5,'#b07537','#855133','#ffcf69');
    block(x,y-30,12,5,4,'#67668e','#393c6d','#aca5c0')
   }else{
    block(x,y+24,11,4,24,'#484975','#212448','#b3acbe');
    block(x,y+6,12,4,5,'#b66b2f','#9a5727','#ffdb84');rh(x,y+14,4,6,'#edb552')
   }
  }
 }
 for(const [a,b,id,h] of [[.08,.12,9,119],[1.45,.02,11,119],[3.1,-.38,10,87],[5.75,-.13,9,109],[7.4,-.14,10,96],[8.15,.41,8,79],[8.27,1.56,9,93],[.15,1.32,10,88],[1.52,4.33,8,56],[4.83,4.34,10,58],[6.68,4.33,8,48],[8.25,4.25,10,95]]){
  const [x,y]=pos(a,b);oval(x,y,36,10,'#061a36a1');
  if(id===10)glow(x,y-h*.6,85,'#ffa82e91');
  sprite(id,x,y,h);
  if(id===10)glow(x,y-h*.6,45,'#ffe97f44')
 }
 const [gx,gy]=pos(8,3);
 glow(gx,gy,98,'#00ffedf0');
 block(gx,gy,57,21,20,'#51416a','#282349','#4a5171');
 block(gx,gy-14,59,22,6,'#bf7531','#945130','#ffe599');
 rh(gx,gy-20,50,18,'#187589','#fff9bd',2);rh(gx,gy-20,38,13,'#43e4f2');
 backdrop.width=1280;backdrop.height=524;backdrop.getContext('2d').drawImage($('board'),0,0)
}
function gate(on,t){
 const [x,y]=pos(6,3),dx=55,dy=21;
 for(let k of [-1,1]){
  const X=x+dx*k,Y=y+dy*k;
  block(X,Y,14,6,56,'#38416a','#181937','#9da8d5');
  for(let h of [3,45])block(X,Y-h,14,5,6,'#b97534','#945b38','#ffd76f');
  glow(X,Y-56,22,on?'#ff205f':'#26ffb6');
  rh(X,Y-56,9,4,on?'#ff4271':'#71ffd1')
 }
 if(on)for(let k of [14,36]){
  const a=[x-dx,y-dy-k],b=[x+dx,y+dy-k];
  g.shadowColor='#ff1658';g.shadowBlur=14+Math.sin(t/120)*4;
  line(a,b,'#ff1753',6);line(a,b,'#ffeaeb',2.5);g.shadowBlur=0
 }
}
function target(on){
 const [x,y]=pos(2,1),c=on?'#63ffbb':'#ff4767';
 oval(x,y,31,9,'#061630aa');
 block(x,y,26,10,12,'#423662','#1f1b3c','#e5b46d');
 glow(x,y-29,52,on?'#21ffae88':'#ff114f99');
 for(let [r,fill] of [[26,'#10142c'],[23,'#f8c679'],[20,c],[13,'#fff3d4'],[8,c]])oval(x,y-34,r,r,fill)
}
function draw(t){
 tick();
 if(backdrop.width!==1280)scenery();
 g.drawImage(backdrop,0,0);
 const f=state, frac=progress(),ease=Math.min(1,frac*1.6),walk=ease<1;
 const tween=k=>prev[k]+(f[k]-prev[k])*ease;
 const [x,y]=pos(tween('cx'),3),[u,v]=pos(tween('ex'),tween('ey'));
 const turned=f.turn,shot=f.fire&&frac<.8;
 const [tx,ty]=turned?pos(-.35,tween('ey')):pos(tween('ex'),4.4);
 const color=shot?'#ff7666':'#ffbc4c';
 // Project the guard's firing line onto the tiles, stopping at the switch.
 const end=turned&&f.ey===1?pos(2,1):[tx,ty];
 const [ex,ey]=end;
 poly([[u,v],[ex-32,ey+(turned?-12:12)],[ex+32,ey+(turned?12:-12)]],shot?'#ff325568':'#ffbe3e50',color,1.6);
 line([u,v],end,'#ffe39c99',2,[5,6]);
 target(f.open);
 const [gx,gy]=pos(8,3);
 if(!f.win){
  const bob=Math.sin(t/420)*4;
  glow(gx,gy-53,80,'#3affffbd');sprite(6,gx,gy-31+bob,60);
  for(let j=0;j<4;j++)sparkle(gx+[-47,35,-24,46][j],gy+[-58,-94,-100,-42][j],7+5*Math.sin(t/246+j*2),'#fffdd1')
 }
 const [px,py]=pos(7.46,3);
 if(tween('cx')<7.46)line([x,y],[px,py],'#eafff2',3.3,[7,9]);
 for(let a=1;a<8;a++){
  if(a<=tween('cx'))continue;
  const [bx,by]=pos(a,3);
  if(a!==6){
   oval(bx,by,12,9,'#083c52');oval(bx,by,9,6,'#caffee');oval(bx,by,5,3,'#27beb2')
  }
 }
 gate(!f.open,t);
 oval(u,v,34,11,'#08172da6');
 sprite(turned?4:3,u,v+3-(walk&&(prev.ey!==f.ey||prev.ex!==f.ex)?Math.sin(ease*Math.PI)*8:0),89);
 if(prev.turn!==f.turn&&frac<.85){
  g.font="38px J";g.fillStyle='#ffcbff';g.fillText('↻',u+31,v-68)
 }
 const walking=walk&&prev.cx!==f.cx;
 oval(x,y,38,11,'#031427ad');
 if(f.fail!=='shot'||frac<.6)sprite(walking?1:f.win?2:0,x-14,y+3-(walking?Math.sin(ease*Math.PI)*11:0)-(f.win?19+7*Math.sin(t/114):0),88);
 if(shot){
  let a=[u+(turned?-26:26),v-30],b=turned?[ex,ey-34]:f.fail==='shot'?[x,y-36]:[ex,ey-30];
  line(a,b,'#ff452ccc',7);line(a,b,'#fff5b4',3);sparkle(...a,21,'#ffe27b');sparkle(...b,30,'white')
 }
 if(f.fail==='shot'&&frac>=.6){glow(x,y-16,64,'#ff174c98');g.fillStyle='#ff6883';g.font='72px J';g.fillText('×',x-17,y)}
 if(f.win)for(let j=0;j<45;j++){const h=t/1150+j*.61803,a=j*2.4;g.fillStyle=['#7bfff5','#ffdb75','#ff588c'][j%3];g.fillRect(gx+Math.cos(a)*(40+j*2),gy-128+h%1*195,5,7)}
 requestAnimationFrame(draw)
}

