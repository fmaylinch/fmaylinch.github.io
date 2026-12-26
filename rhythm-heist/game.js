const paths={
 volume:'M2 9H7L13 4V20L7 15H2Z M15 8L17 7Q22 12 17 17L15 16Q19 12 15 8M18 5L20 4Q27 12 20 20L18 19Q24 12 18 5',
 muted:'M2 9H7L13 4V20L7 15H2Z M15 10L17 8L19 10L21 8L23 10L21 12L23 14L21 16L19 14L17 16L15 14L17 12Z',
 reset:'M4 3V11H12L9 8A6 6 0 1 1 7 15H3A10 10 0 1 0 6 5Z',
 step:'M3 4L16 12L3 20Z M17 4H21V20H17Z',
 note:'M9 5L21 2V16H20A4 3 0 1 1 18 13V7L11 9V18A4 3 0 1 1 8 15V5Z',
 shield:'M2 5L12 1L22 5V13L19 18L12 23L5 18L2 13Z M9 11L7 12L12 17L18 9L16 7L12 12Z',
 aim:'M11 1H13V4A8 8 0 0 1 20 11H23V13H20A8 8 0 0 1 13 20V23H11V20A8 8 0 0 1 4 13H1V11H4A8 8 0 0 1 11 4ZM12 6A6 6 0 1 0 12 18A6 6 0 1 0 12 6ZM12 9A3 3 0 1 1 12 15A3 3 0 1 1 12 9Z',
 turn:'M20 3V11H12L15 8A6 6 0 1 0 17 15H21A10 10 0 1 1 18 5Z',
 lock:'M4 10H6V5H8V3H16V5H18V10H20V22H4ZM9 10H15V6H9Z',
 edit:'M2 22L3 16L15 4L20 9L8 21ZM17 2L19 0L24 5L22 7Z'
};
function icon(k){return '<svg aria-hidden="true" viewBox="0 0 24 24"><path fill-rule="evenodd" d="'+paths[k]+'"/></svg>'}
const tracks=[
 ['C · MOVE','note','#ff5e8a','C moves the thief forward.'],
 ['E · GUARD','shield','#42dbf6','E moves the guard forward.'],
 ['SNARE','aim','#ffc550','The guard fires straight ahead.'],
 ['HI-HAT','turn','#cc83ff','Turn the guard clockwise.']
];
const first=11, duration=.39, total=16;
let selected=first, running=false,paused=false, deadline=0, stepStart=-5, hintIndex=0;
function initial(){return {n:0,cx:0,ex:4,ey:0,turn:false,open:false}}
let state=initial(),prev=state;
function events(n,hatStep){return {move:[1,3,5,7,9,11,14,16].includes(n),patrol:n===5,fire:n===8||n===16,rotate:n===hatStep}}
function advance(old,hatStep){
 const n=old.n+1,f={...old,...events(n,hatStep),n};
 if(f.rotate)f.turn=true;
 if(f.patrol){if(f.turn)f.ex--;else f.ey++}
 if(f.move)f.cx++;
 if(f.fire){
  if(!f.turn&&f.cx===f.ex)f.fail='shot';
  if(f.turn&&f.ey===1)f.open=true
 }
 if(f.cx===6&&!f.open)f.fail='gate';
 if(f.cx===8&&!f.fail)f.win=true;
 return f
}
const now=()=>audio?audio.currentTime:performance.now()/1000;
const progress=()=>Math.min(1,Math.max(0,(now()-stepStart)/duration));
const music=$('music');
const title='Press Play to watch the heist. Move the hi-hat to change when the guard turns.';
function tell(txt){$('status').textContent=txt}
function createDeck(){
 for(const id of ['step','reset','sound'])$(id).innerHTML=icon(id==='sound'?'volume':id);
 music.innerHTML='<div></div>';
 for(let n=1;n<=16;n++)music.innerHTML+='<div data-col="'+n+'" class="num '+(n%4===1?'bar':'')+'">'+n+'</div>';
 tracks.forEach(([label,symbol,col,desc],i)=>{
  const edit=i===3;
  $('rules').innerHTML+='<div class="rule"><span style="color:'+col+'">'+label+'</span>'+desc+'</div>';
  music.innerHTML+='<div title="'+desc+'" class="label '+(edit?'edit':'')+'" style="--color:'+col+'">'+icon(symbol)+label+icon(edit?'edit':'lock')+'</div>';
  for(let n=1;n<=16;n++){
   const el=document.createElement(edit?'button':'div');
   el.style.setProperty('--color',col);
   el.className='pad '+(n%4===1?'bar ':'')+(Math.floor((n-1)/4)%2?'alt ':'')+(edit?'edit ':'');
   el.dataset.col=n;
   if(edit){el.setAttribute('aria-label','Turn guard at step '+n);el.title='Move hi-hat to step '+n}
   else{
    el.classList.toggle('lit',Object.values(events(n,selected))[i]);el.title='Locked · '+desc
   }
   music.append(el)
  }
 })
}
function update(){
 const f=state;
 for(const el of music.querySelectorAll('[data-col]')){
  const n=+el.dataset.col;
  el.classList.toggle('now',n===f.n);el.classList.toggle('failed',!!f.fail);
  if(el.matches('button')){
   el.classList.toggle('lit',selected===n);el.setAttribute('aria-pressed',selected===n);
   el.innerHTML=selected===n?icon('turn'):''
  }
 }
 $('play').classList.toggle('playing',running);
 $('play').querySelector('strong').textContent=running?'PAUSE':paused?'RESUME':f.win||f.fail?'REPLAY':'PLAY';
 $('loot').textContent=f.win?'1/1':'0/1';
 $('outcome').hidden=!f.win&&!f.fail;
 $('outcome').classList.toggle('won',!!f.win);
 $('badge').textContent=f.win?'PERFECT HEIST':'HEIST FAILED';
 $('reason').textContent=f.win?'Diamond secured!':'Step '+f.n+(f.fail==='shot'?' · Caught in the crossfire':' · Lasers still active');
}
function rewind(){
 running=paused=false;state=prev=initial();stepStart=-5;update()
}
function edit(n){
 unlock();selected=n;rewind();hat();tell('Hi-hat on step '+n+'. Press Play to test your remix.')
}
function next(){
 prev=state;state=advance(state,selected);stepStart=now();playStep(state);
 if(state.fail||state.win){
  running=paused=false;
  tell(state.win?'You stole the diamond! Replay your remix or reset the heist.':state.fail==='shot'?'The guard shot the thief. Tap an earlier hi-hat pad to turn him sooner.':'The shot missed the switch. Let the guard walk before he turns.')
 }else if(state.open)tell('Bullseye! The lasers are off.')
 else if(state.rotate)tell('The hi-hat turned the guard clockwise.')
 else if(state.patrol)tell('The E note moved the guard one tile.')
 else if(state.n===1)tell('Each C moves the thief. Watch where the guard aims.')
 else if(state.fire)tell('The guard missed the red switch.')
 update()
}
function tick(){
 if(running&&now()>=deadline){
  next();deadline+=duration;
  if(deadline<now())deadline=now()+duration
 }
}
function toggle(){
 unlock();
 if(running){running=false;paused=true;update();return}
 if(state.fail||state.win)rewind();
 running=true;paused=false;deadline=now();tick();
}
function single(){
 unlock();if(state.fail||state.win)rewind();
 running=false;paused=true;next()
}
function reset(){selected=first;hintIndex=0;rewind();tell(title)}
const hints=['The snare fires on step 8. Aim the guard at the red switch.','Let the guard walk on step 5, then turn him before the shot.','Try placing the purple hi-hat on step 7.'];
$('play').onclick=toggle;$('step').onclick=single;$('reset').onclick=reset;
$('hint').onclick=()=>{if(running)toggle();tell(hints[hintIndex++%hints.length])};
$('sound').onclick=()=>{unlock();soundOn()};
$('info').onclick=()=>{if(running)toggle();$('guide').showModal()};
$('close').onclick=()=>$('guide').close();
$('guide').onclick=e=>{if(e.target===$('guide')&&!$('guide').matches(':hover'))$('guide').close()};
let dragging=null;
function nearest(x){
 return [...music.querySelectorAll('button')].map(b=>b.getBoundingClientRect()).reduce((best,r,i)=>{
  const dist=Math.abs(x-r.left-r.width/2);
  return dist<best.dist?{n:i+1,dist}:best
 },{dist:Infinity}).n
}
music.addEventListener('pointerdown',e=>{
 const pad=e.target.closest('button');
 if(!pad||e.button!==0)return;
 dragging=e.pointerId;music.setPointerCapture(dragging);
 if(running)toggle()
});
music.addEventListener('pointermove',e=>{
 if(e.pointerId===dragging){
  const n=nearest(e.clientX);
  if(selected!==n){selected=n;update()}
 }
});
music.addEventListener('pointerup',e=>{if(e.pointerId===dragging){dragging=null;edit(nearest(e.clientX))}});
music.addEventListener('pointercancel',()=>{dragging=null;rewind()});
music.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&e.detail===0)edit(+b.dataset.col)});
window.addEventListener('keydown',e=>{
 if($('guide').open||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
 if(e.code==='ArrowRight'){e.preventDefault();single()}
 if(e.code==='KeyR')reset()
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)toggle()});
createDeck();reset();
Promise.all([$('sheet').decode(),$('sky').decode()]).then(prepare)
