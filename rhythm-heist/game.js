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
const chords={};
const scaleNotes='CDEFGAB', scaleMidi=[60,62,64,65,67,69,71];
['C','Dm','Em','F','G','Am','B°'].forEach((name,root)=>{
 const triad=[root,root+2,root+4];
 chords[name]={
  notes:triad.map(i=>scaleNotes[i%7]).join(''),
  midi:triad.map(i=>scaleMidi[i%7]+(i>=7?12:0))
 }
});
const tracks=[
 ['chord','CHORD','note','#ff7397','Play a triad or leave a rest.'],
 ['kick','KICK','drum','#42dbf6','Play a kick without moving.'],
 ['snare','SNARE','aim','#ffc550','Fire in the guard’s direction.'],
 ['hat','HI-HAT','turn','#cc83ff','Switch the guard’s direction.']
];
paths.drum='M12 1A11 11 0 1 1 12 23A11 11 0 1 1 12 1M12 4A8 8 0 1 0 12 20A8 8 0 1 0 12 4M12 9A3 3 0 1 1 12 15A3 3 0 1 1 12 9';
const duration=.39,total=16;
function original(){
 const harmony=['F','','F','','C','','F','','F','','F','','','F','','F'];
 return harmony.map((chord,i)=>({chord,kick:!!chord,snare:i===7||i===15,hat:i===10}))
}
let score, running=false,paused=false,deadline=0,stepStart=-5,hintIndex=0;
function initial(){return {n:0,cx:0,ex:4,ey:0,turn:false,open:false}}
let state=initial(),prev=state;
function advance(old,step){
 const notes=chords[step.chord]?.notes||'';
 const f={...old,n:old.n+1,move:notes.includes('C'),patrol:notes.includes('E'),fire:step.snare,rotate:step.hat};
 if(f.rotate)f.turn=!f.turn;
 // The guard stops before the switch or the thief's path.
 if(f.patrol){
  if(f.turn)f.ex=Math.max(3,f.ex-1);
  else f.ey=Math.min(2,f.ey+1)
 }
 if(f.move)f.cx++;
 if(f.fire){
  if(!f.turn&&f.cx===f.ex)f.fail='shot';
  if(f.turn&&f.ey===1)f.open=true
 }
 if(f.cx===6&&!f.open)f.fail='gate';
 if(f.cx===8&&!f.fail)f.win=true;
 if(f.n===total&&!f.fail&&!f.win)f.fail='time';
 return f
}
const now=()=>audio?audio.currentTime:performance.now()/1000;
const progress=()=>Math.min(1,Math.max(0,(now()-stepStart)/duration));
const music=$('music'),picker=$('picker');
const title='Tap a chord to change it. Tap a drum pad to add or remove a hit.';
function tell(txt){$('status').textContent=txt}
function createDeck(){
 for(const id of ['step','reset','sound'])$(id).innerHTML=icon(id==='sound'?'volume':id);
 music.innerHTML='<div></div>';
 for(let n=1;n<=total;n++)music.insertAdjacentHTML('beforeend','<div data-col="'+n+'" class="num '+(n%4===1?'bar':'')+'">'+n+'</div>');
 for(const [key,label,symbol,col,desc] of tracks){
  $('rules').insertAdjacentHTML('beforeend','<div class="rule"><span style="color:'+col+'">'+label+'</span>'+desc+'</div>');
  music.insertAdjacentHTML('beforeend','<div title="'+desc+'" class="label edit" style="--color:'+col+'">'+icon(symbol)+label+icon('edit')+'</div>');
  for(let n=1;n<=total;n++){
   const el=document.createElement('button');
   el.style.setProperty('--color',col);
   el.className='pad edit '+(n%4===1?'bar ':'')+(Math.floor((n-1)/4)%2?'alt ':'');
   el.dataset.col=n;
   el.dataset.track=key;
   music.append(el)
  }
 }
 for(const name of [...Object.keys(chords),'']){
  const option=document.createElement('button');
  const notes=chords[name]?.notes||'';
  option.dataset.name=name;
  option.innerHTML=(name||'Rest')+'<small>'+(notes.split('').join(' ')||'—')+'</small>';
  option.onclick=()=>{
   const step=score[+picker.dataset.col-1];
   picker.close();
   step.chord=name;
   edited('chord',+picker.dataset.col)
  };
  $('choices').append(option)
 }
}
function update(){
 const f=state;
 for(const el of music.querySelectorAll('[data-col]')){
  const n=+el.dataset.col,key=el.dataset.track;
  el.classList.toggle('now',n===f.n);el.classList.toggle('failed',!!f.fail);
  if(!key)continue;
  const value=score[n-1][key];
  if(el.dataset.value===String(value))continue;
  el.dataset.value=value;
  const [,label,symbol]=tracks.find(t=>t[0]===key);
  el.classList.toggle('lit',!!value);
  if(key==='chord'){
   el.textContent=value||'·';
   el.title='Step '+n+' · '+(value?value+' ('+chords[value].notes.split('').join(' ')+')':'Rest')+' · Edit chord';
   el.setAttribute('aria-haspopup','dialog')
  }else{
   el.setAttribute('aria-pressed',String(value));
   el.innerHTML=value?icon(symbol):'';
   el.title=label+' · Step '+n
  }
  el.setAttribute('aria-label',el.title)
 }
 $('play').classList.toggle('playing',running);
 $('play').querySelector('strong').textContent=running?'PAUSE':paused?'RESUME':f.win||f.fail?'REPLAY':'PLAY';
 $('loot').textContent=f.win?'1/1':'0/1';
 $('outcome').hidden=!f.win&&!f.fail;
 $('outcome').classList.toggle('won',!!f.win);
 $('badge').textContent=f.win?'PERFECT HEIST':'HEIST FAILED';
 const reason={shot:'Caught in the crossfire',gate:'Lasers still active',time:'Out of steps'};
 $('reason').textContent=f.win?'Diamond secured!':'Step '+f.n+' · '+(reason[f.fail]||'')
}
function rewind(){
 running=paused=false;state=prev=initial();stepStart=-5;update()
}
function edited(key,n){
 unlock();rewind();
 const value=score[n-1][key];
 if(value)playStep({[key]:value});
 const chord=chords[value];
 const description=key==='chord'?(chord?value+' · '+chord.notes.split('').join(' '):'Rest'):
  tracks.find(t=>t[0]===key)[1]+(value?' on':' off');
 tell('Step '+n+' · '+description+'. Press Play to test your score.')
}
function edit(el){
 if(running)toggle();
 const n=+el.dataset.col,key=el.dataset.track,step=score[n-1];
 if(key==='chord'){
  $('pickTitle').textContent='Step '+n+' · Chord';
  picker.dataset.col=n;
  for(const option of $('choices').children)option.setAttribute('aria-pressed',option.dataset.name===step.chord);
  picker.showModal();
  picker.querySelector('[aria-pressed=true]').focus({preventScroll:true})
 }else{
  step[key]=!step[key];
  edited(key,n)
 }
}
function next(){
 const step=score[state.n];
 prev=state;state=advance(state,step);stepStart=now();playStep(step);
 if(state.fail||state.win){
  running=paused=false;
  const messages={shot:'Turn the guard with a hi-hat before the snare fires.',gate:'Aim at the red switch and fire before the thief reaches the lasers.',time:'Use eight chords containing C to reach the diamond.'};
  tell(state.win?'Diamond secured! Replay your score or reset the heist.':messages[state.fail])
 }else if(!prev.open&&state.open)tell('Bullseye! The lasers are off.')
 else if(state.fire)tell('The guard fired a shot.')
 else if(state.rotate)tell('The hi-hat changed the guard’s direction.')
 else if(step.chord){
  const notes=chords[step.chord].notes;
  const action=state.move?(state.patrol?'Thief and guard':'Thief'):state.patrol?'Guard':'Music only';
  tell(step.chord+' · '+notes.split('').join(' ')+' · '+action)
 }else tell('Step '+state.n+(step.kick?' · Kick':' · Rest'));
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
function reset(){score=original();hintIndex=0;rewind();tell(title)}
const hints=['C moves the thief. E moves the guard. A C major chord moves both.','Move the guard one tile down, then turn him and fire at the switch.','From Reset, drag the hi-hat from step 11 to step 7.'];
$('play').onclick=toggle;$('step').onclick=single;$('reset').onclick=reset;
$('hint').onclick=()=>{if(running)toggle();tell(hints[hintIndex++%hints.length])};
$('sound').onclick=()=>{unlock();soundOn()};
$('info').onclick=()=>{if(running)toggle();$('guide').showModal()};
$('close').onclick=()=>$('guide').close();
picker.querySelector('.dismiss').onclick=()=>picker.close();
for(const modal of [picker,$('guide')])modal.onclick=e=>{
 if(e.target===modal&&!modal.matches(':hover'))modal.close()
};
let drag=null,moved=null;
music.addEventListener('pointerdown',e=>{
 moved=null;
 const pad=e.target.closest('button');
 if(!pad||e.button!==0||drag||!pad.classList.contains('lit'))return;
 drag={id:e.pointerId,pad,x:e.clientX};
 pad.setPointerCapture(e.pointerId)
});
music.addEventListener('pointercancel',()=>{drag=null});
music.addEventListener('pointerup',e=>{
 if(e.pointerId!==drag?.id)return;
 const {pad,x}=drag;drag=null;
 if(Math.abs(x-e.clientX)<8)return;
 const key=pad.dataset.track;
 const pads=[...music.querySelectorAll('button[data-track="'+key+'"]')];
 const distance=b=>{const r=b.getBoundingClientRect();return Math.abs(e.clientX-r.left-r.width/2)};
 const target=pads.reduce((a,b)=>distance(a)<distance(b)?a:b);
 if(target===pad)return;
 const from=score[+pad.dataset.col-1],to=score[+target.dataset.col-1];
 [from[key],to[key]]=[to[key],from[key]];
 edited(key,+target.dataset.col);
 moved=pad;
});
music.addEventListener('click',e=>{const pad=e.target.closest('button');if(pad&&(pad!==moved||e.detail===0))edit(pad);moved=null});
window.addEventListener('keydown',e=>{
 if($('guide').open||picker.open||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
 if(e.code==='ArrowRight'){e.preventDefault();single()}
 if(e.code==='KeyR')reset()
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)toggle()});
createDeck();reset();
Promise.all([$('sheet').decode(),$('sky').decode()]).then(prepare)
