'use strict';
const $=s=>document.querySelector(s);
const letters='CDEFGAB', names=['C','Dm','Em','F','G','Am','B°'];
const colors=['#27edcf','#51baff','#40e68a','#bd89ff','#ff7374','#ffd155','#ff8adc'];
const melodyKeys='ASDFGHJ', semitones=[0,2,4,5,7,9,11];
const total=16;
const levels={
 easy:{name:'Easy Groove',bpm:68,tolerance:.27,drums:{0:'kick',2:'snare',8:'kick',10:'snare'},loop:true},
 home:{name:'Home Run',bpm:84,tolerance:.205,drums:Array.from({length:total},(_,n)=>n%2?'snare':'kick'),loop:false}
};
let level,beat,tolerance,drumPoints;
const resolutions=[4,12], goals={3:4,4:0,11:4,12:0};
const melody={4:4,5:2,6:0,12:4,13:2,14:0};
const challenges=[
 {when:8,skip:'kick',title:'Skip the kick'},
 {when:9,skip:'snare',title:'Skip the snare'},
 {when:10,swap:'snare',title:'Snare instead of kick'}
];
let audio,noise,master,preview;
function unlock(){
 const Engine=window.AudioContext||window.webkitAudioContext;
 if(!Engine)return;
 if(!audio){
  audio=new Engine({latencyHint:'interactive'});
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
 env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(level,t+.003);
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
// Schedule whole runs on the audio thread. A frame stall cannot postpone a beat.
let voices=[];
function triad(id,start){
 const env=audio.createGain();
 env.connect(master);
 env.gain.setValueAtTime(0,start);
 env.gain.linearRampToValueAtTime(.17,start+.006);
 env.gain.setTargetAtTime(.1,start+.01,.18);
 const parts=[id,id+2,id+4].map(n=>{
  const osc=audio.createOscillator();
  osc.type='triangle';osc.frequency.value=261.626*2**(semitones[n%7]/12)*(n>=7?2:1);
  osc.connect(env);osc.start(start);return osc
 });
 return {id,start,env,parts}
}
function release(v,at){
 // Replacing a pending release extends a held chord without a new attack.
 v.env.gain.cancelScheduledValues(Math.min(v.until??Infinity,at));
 v.env.gain.setTargetAtTime(0,at,.009);
 v.parts.forEach(osc=>osc.stop(at+.055));
 v.until=at
}
function silence(){
 if(preview){release(preview,audio.currentTime);preview=null}
 for(const v of voices)if(v.until>audio.currentTime)release(v,audio.currentTime);
 voices=[]
}
function audition(id){
 if(!audio||phase==='playing')return;
 const t=audio.currentTime;
 if(preview&&preview.until>t)release(preview,t);
 preview=triad(id,t);release(preview,t+.34)
}
function schedule(){
 if(!audio||phase!=='playing')return;
 const t=audio.currentTime,next=[];
 for(let n=0;n<total;){
  const first=n,id=queue[n++];
  if(id==null)continue;
  while(n<total&&queue[n]===id)n++;
  const until=epoch+n*beat;
  if(until<=t)continue;
  const start=Math.max(epoch+first*beat,t);
  let v=voices.find(other=>other.first===first&&other.id===id&&other.until>t);
  if(!v){v=triad(id,start);v.first=first}
  if(v.until!==until)release(v,until);
  next.push(v)
 }
 for(const v of voices)if(!next.includes(v)&&v.until>t)release(v,t);
 voices=next
}
// Touch browsers may require the end of the first gesture to resume audio.
window.addEventListener('pointerup',()=>{if(audio?.state==='suspended')audio.resume()});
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
 slot.onpointerdown=e=>{
  if(e.button===0){e.preventDefault();select(n)}
 };
 slot.onclick=e=>{if(!e.detail)select(n)};
 const lanes={};
 for(const [i,key] of ['note','kick','snare'].entries()){
  const el=cell(i+3,n,'cell target');
  el.style.setProperty('--pad',['#ffdf67','#ff8d29','#ff5095'][i]);
  el.append(document.createElement('span'));lanes[key]=el
 }
 cells.push({num,slot,...lanes})
}
function pad(el,action){
 const play=event=>{
  if($('#guide').open||phase==='ended')return;
  // Keyboard events may come from the parent document, with a different time origin.
  const source=event?.view?.performance||performance;
  const lag=event?.timeStamp?Math.max(0,source.now()-event.timeStamp)/1000:0;
  unlock();
  action(lag<1?lag:0);
  el.classList.add('down');clearTimeout(el.timer);
  el.timer=setTimeout(()=>el.classList.remove('down'),90)
 };
 el.onpointerdown=e=>{
  if(e.button!==0)return;
  e.preventDefault();play(e)
 };
 el.oncontextmenu=e=>e.preventDefault();
 el.onclick=e=>{if(!e.detail)play(e)};
 pads.push(play)
}
for(let i=0;i<14;i++){
 const el=document.createElement('button');
 el.className='pad';
 const isChord=i<7,key=isChord?i:i-7;
 el.innerHTML='<small>'+(isChord?i+1:melodyKeys[key])+'</small>'+(isChord?names[key]:letters[key]);
 if(isChord)el.style.setProperty('--pad',colors[key]);
 $(isChord?'#chords':'#notes').append(el);
 pad(el,lag=>isChord?enqueue(key):strike(key,lag))
}
pad($('#kick'),lag=>strike('kick',lag));
pad($('#snare'),lag=>strike('snare',lag));
let closed,phase,epoch,position,current,score,results,queue,selected,challenge,round=0;
let readout='',flashTimer,frame;
// Audio time is ahead of the sound at the speakers. Align the playhead
// and input windows to the same estimated output time for this take.
let outputDelay=0;
const clock=()=>audio?audio.currentTime-outputDelay:performance.now()/1000;
const startIndex=()=>current+1;
const limit=()=>Math.min(total,startIndex()+8);
const stars=()=>[500,750,950].filter(n=>score>=n).length;
function feedback(text,mode=''){
 $('#feedback').textContent=text;
 $('#feedback').className=mode;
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
 if(phase==='ready')return level.loop
  ?cue('Easy Groove · 4 bars','Queue 2 bars · Auto-repeat','G → C')
  :cue('Home Run · 4 bars','Queue chords, then play','G → C ×2');
 if(phase==='paused')return cue('Paused','Press Play to resume',level.bpm+' BPM');
 if(position<0)return cue('Four-beat count-in','Get ready · '+Math.ceil(-position),level.loop?'Kick first':level.bpm+' BPM','alert');
 if(level.loop){
  const local=position%8;
  const bar=1+Math.floor(position/4);
  if(local<2.4)return cue('Bar '+bar+' · Drums','Kick on 1 · Snare on 3',bar===3?'Repeat':'68 BPM');
  if(local<6.4)return cue('Bar '+(local<4?bar+1:bar)+' · Melody','Play G · E · C','Beats 1 2 3','alert');
  return position<8?cue('Second pass','Repeat the groove','Kick first'):cue('Final bar','Let it ring','');
 }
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
 score=count('change')*150+count('drum')*drumPoints+count('note')*50;
 $('#score').textContent=String(score).padStart(4,'0');
 $('#stars').textContent='★'.repeat(stars())+'☆'.repeat(3-stars());
 $('#cadence').textContent='G → C  '+count('change')+'/2';
 $('#drums').textContent='Drums  '+count('drum')+'/'+Object.keys(level.drums).length;
 $('#melody').textContent='Melody  '+count('note')+'/6'
}
function drumAt(n){
 return n===challenge?.when&&challenge.swap&&current>=challenge.when-4?challenge.swap:level.drums[n]
}
function tracks(only){
 cells.forEach((c,n)=>{
  if(only!=null&&only!==n)return;
  const key=drumAt(n);
  c.num.classList.toggle('now',current===n);
  for(const lane of ['kick','snare','note']){
   const drum=lane!=='note';
   const show=drum?lane===key:n in melody;
   const result=results[n][drum?'drum':'note'];
   const el=c[lane];
   el.classList.toggle('hit',show&&result===true);
   el.classList.toggle('miss',show&&result===false);
   const rest=drum&&challenge?.skip&&n===challenge.when&&current>=challenge.when-4;
   const label=result===true?'✓':result===false||rest?'×':drum?'':letters[melody[n]];
   const mark=el.firstChild;
   mark.hidden=!show;
   if(show){
    mark.classList.toggle('rest',!!rest);
    if(mark.textContent!==label)mark.textContent=label
   }
  }
 })
}
function drawQueue(){
 const start=startIndex(),end=limit();
 let count=0,firstEmpty=-1;
 cells.forEach(({slot},n)=>{
  const id=queue[n],filled=id!=null,join=filled&&queue[n-1]===id;
  if(n>=start&&n<end){
   if(filled)count++;
   else if(firstEmpty<0)firstEmpty=n
  }
  slot.className='slot'+(filled?' filled':'')+(join?' join':'')+(filled&&queue[n+1]===id?' extend':'')+(selected===n?' selected':'')+(n in goals?' goal':'');
  if(n in goals)slot.dataset.goal=names[goals[n]];
  slot.style.setProperty('--pad',colors[id]||'transparent');
  const label=filled?(join&&n>Math.max(0,current)?'':names[id]):'+';
  if(slot.textContent!==label)slot.textContent=label;
  slot.disabled=n<start||n>=end;
  slot.setAttribute('aria-label','Bar '+(1+Math.floor(n/4))+' beat '+(1+n%4)+' · '+(names[id]||'empty'))
 });
 if(firstEmpty>=0&&selected===null)cells[firstEmpty].slot.classList.add('next');
 $('#starter').hidden=phase!=='ready'||count!==0;
 const full=end>start&&firstEmpty<0;
 $('#capacity').textContent=full?'FULL':count+' / '+(end-start);
 $('#capacity').classList.toggle('full',full);
 $('#undo').disabled=$('#clear').disabled=!count
}
function select(n){
 syncClock();
 if(n<startIndex()||n>=limit())return;
 selected=selected===n?null:n;
 drawQueue();feedback(selected===null?'':'Choose a chord')
}
function enqueue(id){
 audition(id);syncClock();
 let n=selected;
 if(n===null){
  n=startIndex();
  while(n<limit()&&queue[n]!=null)n++
 }
 if(n>=limit()||n<startIndex()){feedback(current===total-1?'Final beat':'Full · tap a slot to edit','warn');return}
 queue[n]=id;selected=null;schedule();drawQueue();
 cells[n].slot.animate([{filter:'brightness(1.7)'},{filter:'brightness(1)'}],{duration:190});
 feedback(names[id]+' · Bar '+(1+Math.floor(n/4))+' · Beat '+(n%4+1))
}
function remove(clear){
 syncClock();
 for(let n=limit()-1;n>=startIndex();n--){
  if(queue[n]!=null){queue[n]=null;if(!clear)break}
 }
 selected=null;schedule();drawQueue()
}
function strike(key,lag=0){
 // Trigger live audio first, before any grid updates.
 const pressed=clock()-lag;
 hit(key);
 if(phase!=='playing')return;
 const at=(pressed-epoch)/beat,n=Math.round(at);
 const delta=(at-n)*beat;
 if(n<0||n>=total||Math.abs(delta)>tolerance){
  feedback(delta<0?'Early':'Late','warn');return
 }
 const drum=typeof key==='string',field=drum?'drum':'note',r=results[n];
 if(drum?!drumAt(n):!(n in melody))return;
 // A delayed event can still be on time, even if a frame closed this beat.
 if(r[field+'Pressed'])return;
 r[field+'Pressed']=true;
 const correct=drum?!(challenge?.skip&&n===challenge.when)&&key===drumAt(n):melody[n]===key;
 r[field]=correct;
 feedback(correct?(drum?'+'+drumPoints+' drums':'+50 melody'):(drum?'Wrong drum':'Wrong note'),correct?'good':'warn');
 meters();tracks(n)
}
function beginBeat(n){
 current=n;
 // A new slot opens eight beats ahead. Copy the first pass there.
 // Players can still replace the copy before it plays.
 if(level.loop&&n<8){
  queue[n+8]=queue[n];
  schedule()
 }
 if(selected!==null&&selected<=n)selected=null;

 if(resolutions.includes(n)){
  results[n].change=queue[n-1]===4&&queue[n]===0;
  feedback(results[n].change?'+150 resolution':'Missed G → C')
 }
 $('#bar').textContent='Bar '+(Math.floor(n/4)+1);
 if(resolutions.includes(n))meters();
 drawQueue();tracks();
 $('#cursor').animate([{opacity:1,boxShadow:'0 0 1.2cqw .25cqw #64ffe7'},{opacity:.85}],{duration:170})
}
function syncClock(){
 if(phase!=='playing')return;
 position=Math.max(position,(clock()-epoch)/beat);
 const n=Math.min(total-1,Math.floor(position));
 // Keep scoring complete when a frame covers several beats.
 while(current<n)beginBeat(current+1);
 const due=Math.min(total-1,Math.floor(position-tolerance/beat));
 while(closed<due){
  const i=++closed,r=results[i];
  if(drumAt(i)&&r.drum===undefined)r.drum=!!challenge?.skip&&i===challenge.when;
  if(i in melody&&r.note===undefined)r.note=false;
  meters();tracks(i)
 }
 if(position>=total)end()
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
  phase='paused';cancelAnimationFrame(frame);silence();showCue();$('#play').textContent='▶︎ Play';return
 }
 if(phase==='ended'){round++;reset()}
 silence();
 outputDelay=audio?Math.min(.5,(audio.baseLatency||0)+(audio.outputLatency||0)):0;
 if(phase==='ready'){
  position=-4;
  window.frameElement?.scrollIntoView({block:'center',behavior:'smooth'})
 }
 epoch=(audio?audio.currentTime:clock())-position*beat;
 $('#puzzle').disabled=true;
 phase='playing';schedule();drawQueue();$('#play').textContent='II Pause';animate()
}
function end(){
 silence();phase='ended';cancelAnimationFrame(frame);
 $('#puzzle').disabled=false;
 $('#play').textContent='▶︎ Retry';
 $('#rating').textContent=['Keep practicing','Good','Very good','Excellent'][stars()];
 $('#earned').textContent=$('#stars').textContent;
 $('#summary').textContent=score+' / 1000 · '+['cadence','drums','melody'].map(id=>$('#'+id).textContent).join(' · ');
 $('#finish').hidden=false
}
function chooseLevel(){
 level=levels[$('#puzzle').value];
 beat=60/level.bpm;
 tolerance=level.tolerance;
 drumPoints=400/Object.keys(level.drums).length;
 document.title='Beat Shift · '+level.name;
 $('#resultTitle').textContent=level.name+' · Results';
 $('#levelTitle').textContent=level.name;
 $('#easyGuide').hidden=$('#easyDrums').hidden=!level.loop;
 $('#homeDrums').hidden=level.loop;
 round=0;
 reset()
}
function reset(){
 cancelAnimationFrame(frame);silence();
 phase='ready';closed=current=-1;position=0;selected=null;
 queue=Array(total).fill(null);

 results=Array.from({length:total},()=>({}));
 challenge=level.loop?null:challenges[round%challenges.length];
 $('#puzzle').disabled=false;
 $('#finish').hidden=true;$('#play').textContent='▶︎ Play';
 $('#bar').textContent='Bar 1';$('#scroll').style.transform='';
 feedback('');showCue();meters();drawQueue();tracks()
}
$('#puzzle').onchange=()=>{chooseLevel();$('#puzzle').blur()};
$('#starter').onclick=()=>{
 const example=level.loop?[0,0,3,4,0,0,0,0]:[0,0,3,4,0,0];
 queue.splice(0,example.length,...example);
 selected=null;drawQueue();feedback('Example loaded')
};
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
 if(e.target===$('#puzzle')||e.altKey||e.ctrlKey||e.metaKey||$('#guide').open)return;
 const key=e.key.toUpperCase();
 const i=/^[1-7]$/.test(key)?Number(key)-1:key===' '?14:key==='SHIFT'?15:
  key.length===1&&melodyKeys.includes(key)?7+melodyKeys.indexOf(key):-1;
 if(i<0&&!['ENTER','BACKSPACE','R'].includes(key))return;
 e.preventDefault();if(e.repeat)return;
 if(i>=0)pads[i](e);
 else if(key==='ENTER')toggle();
 else if(key==='R')reset();
 else remove(false)
}
window.addEventListener('keydown',onKey);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase==='playing')toggle()});
chooseLevel();
