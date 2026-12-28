'use strict';
const $=s=>document.querySelector(s);
const letters='CDEFGAB', names=['C','Dm','Em','F','G','Am','B°'];
const colors=['#27edcf','#51baff','#40e68a','#bd89ff','#ff7374','#ffd155','#ff8adc'];
const melodyKeys='ASDFGHJ', semitones=[0,2,4,5,7,9,11];
const beat=60/84, total=16, tolerance=.205;
const resolutions=[4,12], goals={3:4,4:0,11:4,12:0};
const melody={4:4,5:2,6:0,12:4,13:2,14:0};
const challenges=[
 {when:8,skip:'kick',title:'Skip the kick'},
 {when:9,skip:'snare',title:'Skip the snare'},
 {when:10,swap:'snare',title:'Snare instead of kick'}
];
let audio,noise,master,held,soundId;
function unlock(){
 const Engine=window.AudioContext||window.webkitAudioContext;
 if(!Engine)return;
 if(!audio){
  audio=new Engine();
  master=audio.createGain();master.gain.value=.5;master.connect(audio.destination);
  noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.25),audio.sampleRate);
  const a=noise.getChannelData(0);
  for(let i=0;i<a.length;i++)a[i]=2*Math.random()-1;
 }
 if(audio.state!=='running')audio.resume()
}
function tone(hz,level,length,finish){
 if(!audio)return;
 const t=audio.currentTime,osc=audio.createOscillator(),env=audio.createGain();
 osc.type=finish?'sine':'triangle';osc.frequency.setValueAtTime(hz,t);
 if(finish)osc.frequency.exponentialRampToValueAtTime(finish,t+.09);
 env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(level,t+.006);
 env.gain.exponentialRampToValueAtTime(.0001,t+length);
 osc.connect(env).connect(master);osc.start(t);osc.stop(t+length)
}
function hit(key){
 if(typeof key==='number')tone(523.251*2**(semitones[key]/12),.43,.57);
 else if(key==='kick')tone(172,.95,.43,44);
 else if(audio){
  const t=audio.currentTime,src=audio.createBufferSource(),env=audio.createGain(),filter=audio.createBiquadFilter();
  src.buffer=noise;filter.type='highpass';filter.frequency.value=1300;
  env.gain.setValueAtTime(.55,t);env.gain.exponentialRampToValueAtTime(.001,t+.22);
  src.connect(filter).connect(env).connect(master);src.start(t);tone(241,.34,.15,144)
 }
}
// One envelope per sustained chord. Adjacent copies do not retrigger.
function chord(id){
 if(!audio||soundId===id)return;
 const t=audio.currentTime;
 if(held){
  held.gain.setTargetAtTime(0,t,.015);
  for(const osc of held.parts)osc.stop(t+.1);
  held=null
 }
 soundId=id;
 if(id==null)return;
 held=audio.createGain();held.connect(master);
 held.gain.setValueAtTime(0,t);held.gain.linearRampToValueAtTime(.17,t+.016);
 held.gain.setTargetAtTime(.1,t+.018,.2);
 held.parts=[id,id+2,id+4].map(n=>{
  const osc=audio.createOscillator();
  osc.type='triangle';osc.frequency.value=261.626*2**(semitones[n%7]/12)*(n>=7?2:1);
  osc.connect(held);osc.start(t);return osc
 })
}
const cells=[],pads=[];
function cell(row,n,kind,tag='div'){
 const el=document.createElement(tag);
 el.style.gridColumn=n+1;el.style.gridRow=row;el.className=kind;
 $('#scroll').append(el);
 return el
}
for(let n=0;n<total;n++){
 const num=cell(1,n,'cell'+(n%4?'':' first'));
 num.textContent=n%4+1;
 const slot=cell(2,n,'slot','button');
 slot.onclick=()=>select(n);
 const lanes={};
 for(const [i,key] of ['note','kick','snare'].entries()){
  const el=cell(i+3,n,'cell target');
  el.style.setProperty('--pad',['#ffdf67','#ff8d29','#ff5095'][i]);
  lanes[key]=el
 }
 cells.push({num,slot,...lanes})
}
function pad(el,action){
 const play=()=>{
  if($('#guide').open||phase==='ended')return;
  unlock();
  el.classList.add('down');clearTimeout(el.timer);
  el.timer=setTimeout(()=>el.classList.remove('down'),125);
  action()
 };
 el.onpointerdown=e=>{if(e.button===0){e.preventDefault();play()}};
 el.oncontextmenu=e=>e.preventDefault();
 el.onclick=e=>{if(!e.detail)play()};
 pads.push(play)
}
for(let i=0;i<14;i++){
 const el=document.createElement('button');
 el.className='pad';
 const isChord=i<7,key=isChord?i:i-7;
 el.innerHTML='<small>'+(isChord?i+1:melodyKeys[key])+'</small>'+(isChord?names[key]:letters[key]);
 if(isChord)el.style.setProperty('--pad',colors[key]);
 $(isChord?'#chords':'#notes').append(el);
 pad(el,()=>isChord?enqueue(key):strike(key))
}
pad($('#kick'),()=>strike('kick'));
pad($('#snare'),()=>strike('snare'));
let phase,epoch,position,current,score,results,queue,selected,challenge,round=0;
let readout='',flashTimer,frame;
const clock=()=>audio?audio.currentTime:performance.now()/1000;
const startIndex=()=>current+1;
const limit=()=>Math.min(total,startIndex()+8);
const stars=()=>[500,750,950].filter(n=>score>=n).length;
function feedback(text){
 $('#feedback').textContent=text;
 clearTimeout(flashTimer);flashTimer=setTimeout(()=>$('#feedback').textContent='',800)
}
function cue(tag,message,detail,style=''){
 const next=[tag,message,detail,style].join('|');
 if(next===readout)return;
 readout=next;
 $('#call').className=style;
 $('#tag').textContent=tag;$('#prompt').textContent=message;$('#detail').textContent=detail
}
function showCue(){
 if(phase==='ready')return cue('01 / Home Run','Land G → C twice','4 bars');
 if(phase==='paused')return cue('Paused','Press Play to resume','84 BPM');
 if(position<0)return cue('Four-beat count-in','Get ready · '+Math.ceil(-position),'84 BPM','alert');
 const {when,title}=challenge;
 if(position>=when-4&&position<when+.31){
  const left=Math.max(0,Math.ceil(when-position));
  return cue('Live challenge · Bar 3 / Beat '+(when%4+1),title,left?left+(left===1?' beat':' beats'):'Now!','alert')
 }
 if(position>=when+.31&&position<when+1.1){
  const ok=results[when].drum===true;
  return cue('Live challenge',ok?'Challenge complete!':'Missed the cue',ok?'+25':'Keep going',ok?'':'bad')
 }
 if(position<1.5)return cue('Bar 1 → 2','Resolve G → C','Beat 4 → 1');
 if(position<when-4)return cue('Live challenge · Bar 3 → 4','Queue G → C','Beats 4 → 1','alert');
 if(position<11.75)return cue('Bar 3 → 4','Resolve G → C','Beat 4 → 1');
 return cue('Final bar','Play G · E · C','Melody')
}
function meters(){
 const count=k=>results.filter(r=>r[k]===true).length;
 score=count('change')*150+count('drum')*25+count('note')*50;
 $('#score').textContent=String(score).padStart(4,'0');
 $('#stars').textContent='★'.repeat(stars())+'☆'.repeat(3-stars());
 $('#cadence').textContent='G → C  '+count('change')+'/2';
 $('#drums').textContent='Drums  '+count('drum')+'/16';
 $('#melody').textContent='Melody  '+count('note')+'/6'
}
function drumAt(n){
 return n===challenge.when&&challenge.swap&&current>=challenge.when-4?challenge.swap:n%2?'snare':'kick'
}
function tracks(){
 cells.forEach((c,n)=>{
  const key=drumAt(n);
  c.num.classList.toggle('now',current===n);
  for(const lane of ['kick','snare','note']){
   const drum=lane!=='note';
   const show=drum?lane===key:n in melody;
   const result=results[n][drum?'drum':'note'];
   const el=c[lane];
   el.classList.toggle('hit',show&&result===true);
   el.classList.toggle('miss',show&&result===false);
   const rest=drum&&challenge.skip&&n===challenge.when&&current>=challenge.when-4;
   const label=result===true?'✓':result===false||rest?'×':drum?'':letters[melody[n]];
   el.innerHTML=show?'<span class="'+(rest?'rest':'')+'">'+label+'</span>':''
  }
 })
}
function drawQueue(){
 const start=startIndex(),end=limit();
 let count=0;
 cells.forEach(({slot},n)=>{
  const id=queue[n],filled=id!=null,join=filled&&queue[n-1]===id;
  if(filled&&n>=start&&n<end)count++;
  slot.className='slot'+(filled?' filled':'')+(join?' join':'')+(filled&&queue[n+1]===id?' extend':'')+(selected===n?' selected':'')+(n in goals?' goal':'');
  if(n in goals)slot.dataset.goal=names[goals[n]];
  slot.style.setProperty('--pad',colors[id]||'transparent');
  slot.textContent=filled?(join&&n>Math.max(0,current)?'':names[id]):'+';
  slot.disabled=n<start||n>=end;
  slot.setAttribute('aria-label','Bar '+(1+Math.floor(n/4))+' beat '+(1+n%4)+' · '+(names[id]||'empty'))
 });
 $('#capacity').textContent=count+' / '+(end-start);
 $('#undo').disabled=$('#clear').disabled=!count
}
function select(n){
 if(n<startIndex()||n>=limit())return;
 selected=selected===n?null:n;
 drawQueue();feedback(selected===null?'':'Choose a chord')
}
function enqueue(id){
 syncClock();
 let n=selected;
 if(n===null){
  n=startIndex();
  while(n<limit()&&queue[n]!=null)n++
 }
 if(n>=limit()||n<startIndex()){feedback('Queue full');return}
 queue[n]=id;selected=null;drawQueue();
 feedback(names[id]+' · Beat '+(n%4+1))
}
function remove(clear){
 syncClock();
 for(let n=limit()-1;n>=startIndex();n--){
  if(queue[n]!=null){queue[n]=null;if(!clear)break}
 }
 selected=null;drawQueue()
}
function strike(key){
 syncClock();hit(key);
 if(phase!=='playing')return;
 const n=Math.round(position);
 if(n<0||n>=total||Math.abs(n-position)*beat>tolerance){
  feedback('Off beat');return
 }
 const drum=typeof key==='string',field=drum?'drum':'note',r=results[n];
 if(r[field]!==undefined)return;
 if(!drum&&!(n in melody))return;
 const correct=drum?!(challenge.skip&&n===challenge.when)&&key===drumAt(n):melody[n]===key;
 r[field]=correct;feedback(correct?(drum?'+25 drums':'+50 melody'):'Miss');
 meters();tracks()
}
function beginBeat(n){
 current=n;
 if(selected!==null&&selected<=n)selected=null;
 chord(queue[n]);
 if(resolutions.includes(n)){
  results[n].change=queue[n-1]===4&&queue[n]===0;
  feedback(results[n].change?'+150 resolution':'Missed G → C')
 }
 $('#bar').textContent='Bar '+(Math.floor(n/4)+1);
 meters();drawQueue();tracks()
}
function syncClock(){
 if(phase!=='playing')return;
 position=(clock()-epoch)/beat;
 if(position>=total){end();return}
 const n=Math.floor(position);
 if(n>=0&&n!==current)beginBeat(n);
 const due=Math.floor(position-tolerance/beat);
 if(due>=0&&!results[due].closed){
  const r=results[due];r.closed=true;
  if(r.drum===undefined)r.drum=!!challenge.skip&&due===challenge.when;
  if(due in melody&&r.note===undefined)r.note=false;
  meters();tracks()
 }
}
function animate(){
 syncClock();
 if(phase!=='playing')return;
 showCue();
 $('#scroll').style.transform='translateX('+(-12.5*Math.max(-1,position))+'%)';
 frame=requestAnimationFrame(animate)
}
function toggle(){
 unlock();
 if(phase==='playing'){
  syncClock();if(phase==='ended')return;
  phase='paused';cancelAnimationFrame(frame);chord(null);showCue();$('#play').textContent='▶︎ Play';return
 }
 if(phase==='ended'){round++;reset()}
 if(phase==='paused'&&current>=0)chord(queue[current]);
 if(phase==='ready'){
  position=-4;
  window.frameElement?.scrollIntoView({block:'center',behavior:'smooth'})
 }
 epoch=clock()-position*beat;
 phase='playing';$('#play').textContent='II Pause';animate()
}
function end(){
 chord(null);phase='ended';cancelAnimationFrame(frame);
 $('#play').textContent='▶︎ Retry';
 $('#rating').textContent=['Keep practicing','Good','Very good','Excellent'][stars()];
 $('#earned').textContent=$('#stars').textContent;
 $('#summary').textContent=score+' / 1000 · '+['cadence','drums','melody'].map(id=>$('#'+id).textContent).join(' · ');
 $('#finish').hidden=false
}
function reset(){
 cancelAnimationFrame(frame);chord(null);
 phase='ready';current=-1;position=0;selected=null;
 queue=Array(total).fill(null);
 queue.splice(0,6,0,0,3,4,0,0);
 results=Array.from({length:total},()=>({}));
 challenge=challenges[round%challenges.length];
 $('#finish').hidden=true;$('#play').textContent='▶︎ Play';
 $('#bar').textContent='Bar 1';$('#scroll').style.transform='';
 feedback('');showCue();meters();drawQueue();tracks()
}
$('#play').onclick=toggle;
$('#reset').onclick=reset;
$('#again').onclick=()=>{round++;reset()};
$('#undo').onclick=()=>remove(false);
$('#clear').onclick=()=>remove(true);
$('#help').onclick=()=>{
 if(phase==='playing')toggle();
 $('#guide').showModal()
};
$('#close').onclick=()=>$('#guide').close();
function onKey(e){
 if(e.altKey||e.ctrlKey||e.metaKey||$('#guide').open)return;
 const key=e.key.toUpperCase();
 const i=/^[1-7]$/.test(key)?Number(key)-1:key===' '?14:key==='SHIFT'?15:
  key.length===1&&melodyKeys.includes(key)?7+melodyKeys.indexOf(key):-1;
 if(i<0&&!['ENTER','BACKSPACE','R'].includes(key))return;
 e.preventDefault();if(e.repeat)return;
 if(i>=0)pads[i]();
 else if(key==='ENTER')toggle();
 else if(key==='R')reset();
 else remove(false)
}
window.addEventListener('keydown',onKey);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase==='playing')toggle()});
reset();
