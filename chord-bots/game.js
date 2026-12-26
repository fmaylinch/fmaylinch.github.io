'use strict';
const $=s=>document.querySelector(s);
const letters='CDEFGAB';
const colors=['#ff575c','#ff983d','#42eacc','#6bacff','#ffdb43','#b68aff','#ff83ce'];
const names=['C','Dm','Em','F','G','Am','B°','Kick','Snare'];
const triads=names.slice(0,7).map((_,i)=>[i,(i+2)%7,(i+4)%7]);
const walls=[2,6,13], exit=4;
const initial={pos:[15,5,8,11,16,14,7],dir:[1,1,2,3,1,2,2]};
const historyStack=[];
let state=initial;
function advance(before,key){
 if(key>=7)return {pos:before.pos,dir:before.dir.map(d=>d+(key===7?2:1))};
 // Compute simultaneous moves from a snapshot. No following into a vacated square.
 const proposed=before.pos.map((at,i)=>{
  if(!triads[key].includes(i))return at;
  const to=at+[-5,1,5,-1][before.dir[i]%4];
  if(to<0||to>=20||Math.abs(to%5-at%5)>1||walls.includes(to)||before.pos.includes(to))return at;
  return to
 });
 return {dir:before.dir,pos:proposed.map((p,i)=>proposed.indexOf(p)===proposed.lastIndexOf(p)?p:before.pos[i])}
}
const path=[initial];
const route=[3,1,4,9,3,8,1,1,9,1,1,8,9,1].map(n=>n-1);
for(const key of route)path.push(advance(path.at(-1),key));
function same(a,b){
 return a.pos.every((p,i)=>p===b.pos[i]&&a.dir[i]%4===b.dir[i]%4)
}
function hint(){
 const index=path.findIndex(s=>same(s,state));
 if(index<0){
  const count=historyStack.length-historyStack.findLastIndex(s=>path.some(p=>same(s,p)));
  $('#status').textContent='For the guided route, undo '+count+' move'+(count===1?'':'s')+' and tap Hint.';
 }else if(index<route.length){
  $('#status').textContent=index===0?'Try Em to move G out of C’s way.':'Try '+names[route[index]]+' next. Tap Hint after each move for help.'
 }
}
let audio,bus,noise,muted=false;
function sound(key){
 if(!window.AudioContext||muted)return;
 if(!audio){
  audio=new AudioContext();
  bus=audio.createGain();bus.gain.value=.5;bus.connect(audio.destination);
  noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.23),audio.sampleRate);
  const a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=2*Math.random()-1
 }
 if(audio.state!=='running')audio.resume();
 const t=audio.currentTime;
 function voice(freq,amp,duration,end){
  const src=audio.createOscillator(),env=audio.createGain();
  src.type=end?'sine':'triangle';src.frequency.setValueAtTime(freq,t);
  if(end)src.frequency.exponentialRampToValueAtTime(end,t+.09);
  env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(amp,t+.007);
  env.gain.exponentialRampToValueAtTime(.0001,t+duration);
  src.connect(env).connect(bus);src.start(t);src.stop(t+duration)
 }
 if(key<7){
  for(const n of triads[key])voice(261.626*2**([0,2,4,5,7,9,11][n]/12)*(n<key?2:1),.31,.84)
 }else if(key===7)voice(210,.95,.37,46);
 else{
  const src=audio.createBufferSource(),env=audio.createGain(),filter=audio.createBiquadFilter();
  src.buffer=noise;filter.type='highpass';filter.frequency.value=1200;
  env.gain.setValueAtTime(.54,t);env.gain.exponentialRampToValueAtTime(.001,t+.22);
  src.connect(filter).connect(env).connect(bus);src.start(t);voice(240,.4,.15,144)
 }
}
const board=$('#board');
for(let i=0;i<20;i++){
 const tile=document.createElement('div');
 tile.className='tile '+(walls.includes(i)?'crate':i===exit?'exit':i%2?'alt':'');
 tile.style.left=(i%5*20)+'%';tile.style.top=Math.floor(i/5)*25+'%';
 if(i===exit)tile.innerHTML='<span>EXIT</span>';
 board.append(tile)
}
const bots=colors.map((color,i)=>{
 const bot=document.createElement('div');
 bot.className='bot';bot.style.setProperty('--color',color);
 bot.setAttribute('role','img');
 bot.innerHTML=`<svg viewBox="0 0 100 100" aria-hidden="true">
 <defs>
 <linearGradient id="shell${i}" x2="0" y2="1">
 <stop stop-color="#fff" stop-opacity=".48"/><stop offset=".24" stop-color="#fff" stop-opacity=".04"/>
 <stop offset=".66" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#09051a" stop-opacity=".28"/>
 </linearGradient>
 </defs>
 <ellipse cx="50" cy="79" rx="31" ry="7" fill="#060b1e" opacity=".55"/>
 <g class="body" fill="${color}" stroke="#0a1120" stroke-width="2.6">
 <rect x="30" y="69" width="17" height="13" rx="4"/><rect x="53" y="69" width="17" height="13" rx="4"/>
 <rect x="19" y="52" width="13" height="17" rx="6"/><rect x="68" y="52" width="13" height="17" rx="6"/>
 <rect x="30" y="47" width="40" height="28" rx="7"/>
 <rect x="30" y="47" width="40" height="28" rx="7" fill="url(#shell${i})"/>
 <rect x="16" y="29" width="68" height="15" rx="5"/>
 <rect x="21" y="16" width="58" height="37" rx="11"/>
 <rect x="21" y="16" width="58" height="37" rx="11" fill="url(#shell${i})"/>
 <rect x="27" y="24" width="46" height="23" rx="8" fill="#10182d"/>
 <g stroke="none">
 <path d="M32 26h31l-22 12H29v-7Z" fill="#36435e" opacity=".62"/>
 <rect x="35" y="30" width="7" height="11" rx="3"/><rect x="58" y="30" width="7" height="11" rx="3"/>
 <path d="M36 31h5v4h-5zM59 31h5v4h-5z" fill="#fff" opacity=".8"/>
 <text x="50" y="70" font-family="Arial,sans-serif" font-weight="1000" font-size="20" text-anchor="middle" fill="#121726">${letters[i]}</text>
 </g></g>
 <g class="arrow"><path d="M50 0 64 12H36Z" fill="${color}" stroke="#0c1527" stroke-width="2"/><path d="M50 2 58 9H42Z" fill="white" opacity=".6"/></g>
 </svg>`;
 board.append(bot);return bot
});
const pads=names.map((name,i)=>{
 const pad=document.createElement('button');
 pad.className='key'+(i>=7?' drum':'');
 const label=i<7?i+1:i===7?'SPACE':'S';
 const info=i<7?triads[i].map(n=>'<i style="background:'+colors[n]+'">'+letters[n]+'</i>').join(''):i===7?'↶ 180°':'↻ 90°';
 pad.innerHTML='<small>'+label+'</small>'+name+'<span>'+info+'</span>';
 pad.setAttribute('aria-label',name+' · '+(i<7?triads[i].map(n=>letters[n]).join(' '):i===7?'Turn everyone around':'Turn everyone clockwise'));
 pad.onpointerdown=e=>{
  if(e.button!==0)return;
  e.preventDefault();play(i)
 };
 pad.onclick=e=>{if(e.detail===0)play(i)};
 pad.oncontextmenu=e=>e.preventDefault();
 $('#keys').append(pad);return pad
});
const intro='Play a chord to move its three robots.';
function render(message=intro){
 bots.forEach((bot,i)=>{
  const p=state.pos[i],d=state.dir[i];
  bot.style.transform='translate('+p%5*100+'%,'+Math.floor(p/5)*100+'%)';
  bot.querySelector('.arrow').style.transform='rotate('+d*90+'deg)';
  bot.setAttribute('aria-label',letters[i]+', column '+(p%5+1)+', row '+(Math.floor(p/5)+1)+', facing '+['up','right','down','left'][d%4])
 });
 const steps=historyStack.length, won=state.pos[0]===exit;
 $('#count').textContent=String(steps).padStart(2,'0');
 $('#undo').disabled=!steps;
 $('#win').hidden=!won;
 $('#result').textContent='C made it in '+steps+' moves.';
 $('#status').textContent=won?'Exit reached in '+steps+' moves!':message
}
let timer;
function clearLights(){
 clearTimeout(timer);
 bots.forEach(el=>el.classList.remove('active'));
 pads.forEach(el=>el.classList.remove('down'))
}
function play(i){
 if(state.pos[0]===exit||$('#guide').open)return;
 sound(i);
 const old=state;
 historyStack.push(old);state=advance(old,i);
 clearLights();
 pads[i].classList.add('down');
 bots.forEach((el,n)=>el.classList.toggle('active',i>=7||triads[i].includes(n)));
 timer=setTimeout(clearLights,215);
 const moved=state.pos.map((p,n)=>p===old.pos[n]?'':letters[n]).filter(Boolean);
 render(i===7?'Kick · All robots turned around.':i===8?'Snare · All robots turned clockwise.':
  names[i]+' · '+(moved.length?moved.join(' + ')+' moved.':'All three robots are blocked.'))
}
function undo(){
 if(historyStack.length){clearLights();state=historyStack.pop();render('Move undone.')}
}
function reset(){
 historyStack.length=0;state=initial;clearLights();render()
}
$('#undo').onclick=undo;$('#restart').onclick=$('#again').onclick=reset;
$('#hint').onclick=hint;
$('#help').onclick=()=>$('#guide').showModal();
$('#close').onclick=()=>$('#guide').close();
$('#mute').onclick=()=>{
 muted=!muted;if(bus)bus.gain.value=muted?0:.5;
 $('#mute').setAttribute('aria-label',muted?'Unmute':'Mute');
 $('#waves').setAttribute('d',muted?'M16 9l6 6M16 15l6-6':'M16 8q4 4 0 8M19 4q7 8 0 16')
};
function onKey(e){
 if($('#guide').open||e.altKey||e.ctrlKey||e.metaKey)return;
 const key=e.key.toLowerCase(),i='1234567 s'.indexOf(key);
 if(i<0&&key!=='z'&&key!=='r')return;
 e.preventDefault();if(e.repeat)return;
 if(key==='z')undo();else if(key==='r')reset();else play(i)
}
window.addEventListener('keydown',onKey);
render()
