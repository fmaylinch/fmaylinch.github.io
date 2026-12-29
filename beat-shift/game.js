'use strict';
const $=s=>document.querySelector(s);
const letters='CDEFGAB', names=['C','Dm','Em','F','G','Am','B°'];
// In C major: cool tonic colors, lime/gold for preparation, coral/pink for tension.
const colors=['#2be4bd','#b3e955','#52afff','#ffcf39','#ff714b','#be98ff','#ff60ac'];
// Keep the octave for synthesis and fold each note into a fixed C–B row for display.
const triads=names.map((_,root)=>[root,root+2,root+4]);
const chordTones=triads.map(chord=>chord.map(n=>n%7));
const stripes=chordTones.map((tones,root)=>{
 const rows=colors.map((color,n)=>{
  let fill=n%2?'#454e5c':'#57606e';
  if(n===root)fill=color;
  else if(tones.includes(n))fill='color-mix(in srgb,'+color+' 60%,#697483)';
  return fill+' '+(100*n/7)+'% '+(100*(n+1)/7)+'%'
 });
 return 'linear-gradient('+rows.join(',')+')'
});
function paintChord(el,id){
 el.style.setProperty('--pad',colors[id]||'transparent');
 el.style.setProperty('--stripes',stripes[id]||'none')
}
function colorHint(el,text){
 el.replaceChildren();
 for(const [i,part] of text.split(/(\b[A-G]m?\b°?)/g).entries()){
  if(!part)continue;
  if(i%2===0){el.append(part);continue}
  const accent=document.createElement('span');
  accent.textContent=part;
  accent.style.color=colors[letters.indexOf(part[0])];
  el.append(accent)
 }
}
for(const [n,letter] of [...letters].entries()){
 const key=document.createElement('span');
 key.textContent=letter;
 key.style.backgroundColor=colors[n];
 $('#noteKey').append(key)
}
colorHint($('#roles'),'C is home. G is the dominant and pulls toward C. B° is diminished and adds tension.');
const melodyKeys='ASDFGHJ', semitones=[0,2,4,5,7,9,11];
const levels={
 easy:{
  name:'Easy Groove',bpm:68,tolerance:.27,stars:[300,750,950],
  bars:8,beatsPerChord:4,goals:{3:4,4:0},
  drums:['kick',null,'snare',null],
  melody:{17:4,19:2,21:2,23:0,25:0,27:5}
 },
 home:{
  name:'Home Run',bpm:84,tolerance:.205,stars:[500,750,950],
  bars:4,beatsPerChord:1,goals:{3:4,4:0,11:4,12:0},
  drums:['kick','snare','kick','snare'],
  melody:{4:4,5:2,6:0,12:4,13:2,14:0}
 }
};
const themeNext={0:5,5:3,3:4,4:0};
let level,beat,tolerance,total,beatsPerChord,melody;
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
function tone(hz,level,length,finish,t=audio?.currentTime,output=master){
 if(!audio)return;
 const osc=audio.createOscillator(),env=audio.createGain();
 osc.type=finish?'sine':'triangle';osc.frequency.setValueAtTime(hz,t);
 if(finish)osc.frequency.exponentialRampToValueAtTime(finish,t+.09);
 env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(level,t+.003);
 env.gain.exponentialRampToValueAtTime(.0001,t+length);
 osc.connect(env).connect(output);osc.start(t);osc.stop(t+length)
}
function hit(key,t=audio?.currentTime,output=master){
 if(typeof key==='number')tone(523.251*2**(semitones[key]/12),.43,.57);
 else if(key==='kick')tone(172,.95,.43,44,t,output);
 else if(audio){
  const src=audio.createBufferSource(),env=audio.createGain(),filter=audio.createBiquadFilter();
  src.buffer=noise;filter.type='highpass';filter.frequency.value=1300;
  env.gain.setValueAtTime(.55,t);env.gain.exponentialRampToValueAtTime(.001,t+.22);
  src.connect(filter).connect(env).connect(output);src.start(t);tone(241,.34,.15,144,t,output)
 }
}
// Schedule whole runs on the audio thread. A frame stall cannot postpone a beat.
let voices=[],countInBus;
function scheduleCountIn(){
 if(!audio||level!==levels.easy||position>=0)return;
 countInBus=audio.createGain();
 countInBus.connect(master);
 for(let n=Math.ceil(position);n<0;n++){
  const drum=drumAt(n);
  if(drum)hit(drum,epoch+n*beat,countInBus)
 }
}
function triad(id,start){
 const env=audio.createGain();
 env.connect(master);
 env.gain.setValueAtTime(0,start);
 env.gain.linearRampToValueAtTime(.17,start+.006);
 env.gain.setTargetAtTime(.1,start+.01,.18);
 const parts=triads[id].map(n=>{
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
 if(countInBus){countInBus.disconnect();countInBus=null}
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
 for(let n=0;n<queue.length;){
  const first=n,id=queue[n++];
  if(id==null)continue;
  while(n<queue.length&&queue[n]===id)n++;
  const until=epoch+n*beatsPerChord*beat;
  if(until<=t)continue;
  const start=Math.max(epoch+first*beatsPerChord*beat,t);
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
const cells=[],slots=[],pads=[];
function cell(row,n,kind,tag='div'){
 const el=document.createElement(tag);
 el.style.gridColumnStart=n+1;el.style.gridRow=row;el.className=kind;
 $('#scroll').append(el);
 return el
}
function buildTimeline(){
 $('#scroll').replaceChildren();
 $('#scroll').classList.toggle('compact',beatsPerChord===1);
 cells.length=slots.length=0;
 for(let n=0;n<total;n++){
  const num=cell(1,n,'cell'+(n%4?'':' first'));
  num.textContent=n%4+1;
  if(n%beatsPerChord===0){
   const i=n/beatsPerChord,slot=cell(2,n,'slot','button');
   slot.style.gridColumnEnd='span '+beatsPerChord;
   slot.append(document.createElement('span'));
   if(i in level.goals){
    slot.dataset.goal=names[level.goals[i]];
    slot.style.setProperty('--goal',colors[level.goals[i]])
   }
   slot.onpointerdown=e=>{
    if(e.button===0){e.preventDefault();select(i)}
   };
   slot.onclick=e=>{if(!e.detail)select(i)};
   slots.push(slot)
  }
  const note=cell(3,n,'cell target');
  if(n in melody)note.style.setProperty('--pad',colors[melody[n]]);
  note.append(document.createElement('span'));
  cells.push({num,note})
 }
}
// Two bars ahead, with one extra beat of runway during the count-in.
// The caret sits half a beat into the viewport. Each chord starts on a grid line.
const queuedBeats=8;
const beatWidth=100/(queuedBeats+1);
$('#viewport').style.setProperty('--beat-width',beatWidth+'%');
function scrollTimeline(at){
 const offset=.5-Math.max(-.5,at);
 $('#scroll').style.transform='translateX('+(offset*beatWidth)+'%)'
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
 if(isChord){
  paintChord(el,key);
  const tones=chordTones[key].map(n=>letters[n]).join(' · ');
  el.title=names[key]+' — '+tones;
  el.setAttribute('aria-label',el.title+', key '+(key+1));
  el.innerHTML='<span><small>'+(key+1)+'</small>'+names[key]+'</span>'
 }else{
  el.style.setProperty('--pad',colors[key]);
  el.innerHTML='<small>'+melodyKeys[key]+'</small>'+letters[key]
 }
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
const startIndex=()=>Math.floor(current/beatsPerChord)+1;
const capacity=()=>queuedBeats/beatsPerChord;
const limit=()=>Math.min(queue.length,startIndex()+capacity());
const stars=()=>level.stars.filter(n=>score>=n).length;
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
 $('#tag').textContent=tag;colorHint($('#prompt'),message);colorHint($('#detail'),detail)
}
function showCue(){
 if(phase==='ready')return level===levels.easy
  ?cue('50s groove · 1 chord per bar','C → Am → F → G → C','Plan chords')
  :cue('Home Run · 4 bars','Queue chords, then play','G → C ×2');
 if(phase==='paused')return cue('Paused','Press Play to resume',level.bpm+' BPM');
 if(position<0&&level===levels.easy)return cue('Count-in · Listen first','Your turn in '+Math.ceil(-position),'68 BPM','alert');
 if(position<0)return cue('Four-beat count-in','Get ready · '+Math.ceil(-position),level.bpm+' BPM','alert');
 if(level===levels.easy){
  const bar=Math.floor(position/4);
  const tag='Bar '+(bar+1)+' / 8';
  if(bar<4&&queue[bar+1]==null)return cue(tag+' · Chords','Queue the next chord','Bar '+(bar+2),'alert');
  if(bar<2)return cue(tag+' · Drums','Follow the glow','68 BPM');
  if(bar<4)return cue(tag+' · Drums','Keep the beat',bar===3?'Add melody next':'');
  if(bar<7){
   const notes=[melody[bar*4+1],melody[bar*4+3]].map(id=>letters[id]);
   return cue(tag+' · Melody','Play '+notes.join(' · '),'Beats 2 & 4','alert')
  }
  return cue(tag+' · Drums','Finish the groove','')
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
// Neighbouring changes follow the '50s cycle. The marked G → C
// substitutes its own award for the normal change on the same beat.
function harmony(seq){
 let links=0,cadence=0,fit=0,used=0,distinct=0;
 for(let i=0;i<seq.length;i++){
  const id=seq[i];
  if(id==null)continue;
  if(!(used&(1<<id))){used|=1<<id;distinct++}
  const prev=seq[i-1];
  if(i===4&&prev===4&&id===0)cadence=120;
  else if(themeNext[prev]===id)links+=40;
  for(let n=i*beatsPerChord;n<(i+1)*beatsPerChord;n++){
   if(n in melody&&chordTones[id].includes(melody[n]))fit+=10
  }
 }
 const variety=distinct>=5?120:0;
 return {links,cadence,fit,distinct,variety,points:links+cadence+fit+variety}
}

function scoreHarmony(n){
 const id=queue[n],prev=queue[n-1];
 const why=[];
 let gain=0;
 if(level===levels.easy){
  const before=harmony(queue.slice(0,n));
  const after=harmony(queue.slice(0,n+1));
  gain=results[n*beatsPerChord].harmony=after.points-before.points;
  if(after.links>before.links)why.push('50s +40');
  if(after.cadence>before.cadence)why.push('G → C +120');
  if(after.fit>before.fit)why.push('Fit +'+(after.fit-before.fit));
  if(after.variety>before.variety)why.push('Variety +120')
 }else if(level.goals[n]===0){
  results[n].change=prev===4&&id===0;
  gain=results[n].harmony=results[n].change?150:0;
  if(gain)why.push('Resolution')
 }
 if(!why.length){
  if(level.goals[n]===0)why.push('Missed G → C');
  else if(id==null)why.push('Rest');
  else if(id===prev)why.push('Holding');
  else why.push(n===0?'New phrase':'Free chord')
 }
 const panel=$('#liveScore');
 panel.dataset.grade=gain>=60?'high':gain>0?'mid':'neutral';
 $('#playingChord').textContent=names[id]||'—';
 $('#playingChord').style.color=colors[id]||'';
 colorHint($('#reason'),why.join(' · '));
 $('#gain').textContent='+'+gain;
 panel.hidden=false;
 panel.animate([{filter:'brightness(1.7)'},{filter:'brightness(1)'}],{duration:220})
}
function previewScore(){
 const panel=$('#plan');
 panel.hidden=level===levels.home||current>=0;
 $('#liveScore').hidden=current<0;
 if(panel.hidden)return;
 const h=harmony(queue);
 if(phase==='ready')$('#detail').textContent=h.points+' / 500';
 $('#links').textContent='50s +'+h.links;
 colorHint($('#required'),'G → C +'+h.cadence);
 $('#fit').textContent='Fit +'+h.fit;
 $('#variety').textContent=h.variety?'Variety +120':h.distinct+'/5 chords'
}
function meters(){
 const count=k=>results.filter(r=>r[k]===true).length;
 const harmony=results.reduce((sum,r)=>sum+(r.harmony||0),0);
 const percussion=level===levels.easy
  ?results.reduce((sum,r)=>sum+(r.drumPoints||0),0)
  :count('drum')*25;
 score=harmony+percussion+count('note')*50;
 $('#score').textContent=String(score).padStart(4,'0');
 $('#stars').textContent='★'.repeat(stars())+'☆'.repeat(3-stars());
 $('#cadence').textContent=level===levels.easy?'Chords '+harmony+'/500':'G → C  '+count('change')+'/2';
 $('#drums').textContent=level===levels.easy?'Drums '+percussion+'/200':'Drums '+count('drum')+'/16';
 $('#melody').textContent='Melody  '+count('note')+'/6'
}
const drumPads={kick:$('#kick'),snare:$('#snare')};
function drumAt(n){
 if(challenge&&n===challenge.when&&current>=challenge.when-4)return challenge.swap||null;
 return level.drums[(n+4)%4]
}
// Use the same audio-clock position as the playhead. Ease in before the
// beat, peak on it, then fade out before the next cue starts.
function lightDrums(at){
 const lead=.64, tail=.36;
 const n=Math.floor(at+lead);
 const first=level===levels.easy?-4:0;
 const key=n>=first&&n<total?drumAt(n):null;
 const distance=at<n?(n-at)/lead:(at-n)/tail;
 const light=(1+Math.cos(Math.PI*distance))/2;
 for(const id of ['kick','snare']){
  const pad=drumPads[id],value=key===id?light.toFixed(3):'0';
  if(pad.style.getPropertyValue('--cue')!==value)pad.style.setProperty('--cue',value)
 }
}
function stopAnimation(){
 cancelAnimationFrame(frame);
 lightDrums(-5)
}
function tracks(only){
 cells.forEach(({num,note},n)=>{
  if(only!=null&&only!==n)return;
  num.classList.toggle('now',current===n);
  const mark=note.firstChild;
  mark.hidden=!(n in melody);
  if(mark.hidden)return;
  const result=results[n].note;
  note.classList.toggle('hit',result===true);
  note.classList.toggle('miss',result===false);
  mark.textContent=result===true?'✓':result===false?'×':letters[melody[n]]
 })
}
const beats=[...$('#pulse').children];
let lastPulse;
function pulse(n){
 if(n===lastPulse)return;
 lastPulse=n;
 beats.forEach((el,i)=>el.classList.toggle('lit',n!=null&&i===(n+4)%4))
}
function grooveHit(key,n){
 const best=drumAt(n);
 if(!best)return;
 const r=results[n],previous=r.drumPoints||0;
 if(previous>=10){feedback('Already played');return}
 const other=results[n%4===0?n+2:n-2];
 // Either drum can arrive first. Award the pair bonus only on completion.
 const value=key===best?10+(other.drumPoints>=10?5:0):5;
 r.drumPoints=Math.max(previous,value);
 const gain=r.drumPoints-previous;
 feedback(gain?'+'+gain+' · '+key:'Already played',gain?'good':'');
 meters()
}
function drawQueue(){
 previewScore();
 const start=startIndex(),end=limit();
 let count=0,firstEmpty=-1;
 slots.forEach((slot,n)=>{
  const id=queue[n],filled=id!=null,join=filled&&beatsPerChord===1&&queue[n-1]===id;
  if(n>=start&&n<end){
   if(filled)count++;
   else if(firstEmpty<0)firstEmpty=n
  }
  slot.className='slot'+(filled?' filled':'')+(join?' join':'')+(filled&&beatsPerChord===1&&queue[n+1]===id?' extend':'')+(selected===n?' selected':'')+(n in level.goals?' goal':'');
  paintChord(slot,id);
  const label=filled?(join&&n>Math.max(0,current)?'':names[id]):'+';
  if(slot.firstChild.textContent!==label)slot.firstChild.textContent=label;
  slot.disabled=n<start||n>=end;
  slot.setAttribute('aria-label',slotName(n)+' · '+(names[id]||'empty')+(slot.dataset.goal?' · target '+slot.dataset.goal:''))
 });
 if(firstEmpty>=0&&selected===null)slots[firstEmpty].classList.add('next');
 $('#starter').hidden=phase!=='ready'||count!==0;
 const full=end>start&&firstEmpty<0;
 $('#capacity').textContent=full?'FULL':count+' / '+(end-start);
 $('#capacity').classList.toggle('full',full);
 $('#undo').disabled=$('#clear').disabled=!count
}
function slotName(n){
 return level===levels.easy?'Bar '+(n+1):'Bar '+(1+Math.floor(n/4))+' · Beat '+(n%4+1)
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
 if(n>=limit()||n<startIndex()){feedback(startIndex()===queue.length?'Last chord':'Full · tap a slot to edit','warn');return}
 queue[n]=id;selected=null;schedule();drawQueue();
 slots[n].animate([{filter:'brightness(1.7)'},{filter:'brightness(1)'}],{duration:190});
 feedback(names[id]+' · '+slotName(n))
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
 if(level===levels.easy&&n<0)return;
 if(n<0||n>=total||Math.abs(delta)>tolerance){
  const text=delta<0?'Early':'Late';
  feedback(text,'warn');return
 }
 const r=results[n];
 if(typeof key==='string'){
  if(level===levels.easy){grooveHit(key,n);return}
  if(r.drumPressed){feedback('Already played');return}
  r.drumPressed=true;
  r.drum=key===drumAt(n);
  feedback(r.drum?'+25 drums':'Try another beat',r.drum?'good':'warn')
 }else{
  if(!(n in melody)||r.note===true||(level===levels.home&&r.notePressed))return;
  r.notePressed=true;
  r.note=melody[n]===key;
  feedback(r.note?'+50 melody':'Wrong note',r.note?'good':'warn');
  tracks(n)
 }
 meters()
}
function beginBeat(n){
 current=n;
 if(n%beatsPerChord===0){
  const slot=n/beatsPerChord;
  if(selected!==null&&selected<=slot)selected=null;
  scoreHarmony(slot)
 }
 $('#bar').textContent='Bar '+(Math.floor(n/4)+1);
 meters();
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
  if(level===levels.home&&r.drum===undefined)r.drum=!!challenge.skip&&i===challenge.when;
  if(i in melody&&r.note===undefined)r.note=false;
  meters();tracks(i)
 }
 if(position>=total)end()
}
function animate(){
 syncClock();
 if(phase!=='playing')return;
 pulse(Math.floor(position));lightDrums(position);showCue();
 scrollTimeline(position);
 frame=requestAnimationFrame(animate)
}
function toggle(){
 unlock();
 if(phase==='playing'){
  syncClock();if(phase==='ended')return;
  phase='paused';scrollTimeline(position);stopAnimation();silence();showCue();$('#play').textContent='▶︎ Play';return
 }
 if(phase==='ended')retry()
 silence();
 outputDelay=audio?Math.min(.5,(audio.baseLatency||0)+(audio.outputLatency||0)):0;
 if(phase==='ready'){
  position=-4;
  window.frameElement?.scrollIntoView({block:'center',behavior:'smooth'})
 }
 epoch=(audio?audio.currentTime:clock())-position*beat;
 $('#puzzle').disabled=true;
 phase='playing';scheduleCountIn();schedule();drawQueue();$('#play').textContent='II Pause';animate()
}
function end(){
 silence();phase='ended';stopAnimation();
 $('#puzzle').disabled=false;
 $('#play').textContent='▶︎ Retry';
 $('#rating').textContent=['Keep practicing','Good','Very good','Excellent'][stars()];
 $('#earned').textContent=$('#stars').textContent;
 $('#summary').textContent=score+' / 1000 · '+['cadence','drums','melody'].map(id=>$('#'+id).textContent).join(' · ');
 $('#recap').hidden=level===levels.home;
 if(level===levels.easy){
  $('#recap').textContent=score>=950?'Excellent!':(level.stars[stars()]-score)+' to next star'
 }
 $('#finish').hidden=false
}
function chooseLevel(){
 level=levels[$('#puzzle').value];
 total=level.bars*4;
 beatsPerChord=level.beatsPerChord;
 melody=level.melody;
 buildTimeline();
 beat=60/level.bpm;
 tolerance=level.tolerance;
 document.title='Beat Shift · '+level.name;
 $('#resultTitle').textContent=level.name+' · Results';
 $('#levelTitle').textContent=level.name;
 $('#melodyGuide').textContent=level===levels.easy?'In bars 5–7, play the colored notes between drum hits.':'Play G, E, C in bars 2 and 4.';
 $('#easyGuide').hidden=$('#easyDrums').hidden=level===levels.home;
 $('#homeDrums').hidden=$('#homeHarmony').hidden=level===levels.easy;
 $('#themeGuide').hidden=level===levels.home;
 $('#again').textContent=level===levels.easy?'Edit & retry':'Play again';
 $('#thresholds').textContent=level.stars.join(' / ');
 round=0;
 reset()
}
function reset(){
 stopAnimation();silence();
 phase='ready';closed=current=-1;position=0;selected=null;
 queue=Array(slots.length).fill(null);

 results=Array.from({length:total},()=>({}));
 challenge=level===levels.easy?null:challenges[round%challenges.length];
 $('#puzzle').disabled=false;
 $('#finish').hidden=true;$('#play').textContent='▶︎ Play';
 $('#bar').textContent='Bar 1';scrollTimeline(-4);
 pulse(null);
 feedback('');readout='';showCue();meters();drawQueue();tracks()
}
$('#puzzle').onchange=()=>{chooseLevel();$('#puzzle').blur()};
$('#starter').onclick=()=>{
 const example=level===levels.easy?[0,5]:[0,0,3,4,0,0];
 queue.splice(0,example.length,...example);
 selected=null;drawQueue();feedback('Example loaded')
};
$('#play').onclick=toggle;
$('#reset').onclick=reset;
function retry(){
 const first=queue.slice(0,capacity());
 round++;reset();
 if(level===levels.easy){queue.splice(0,first.length,...first);drawQueue()}
}
$('#again').onclick=retry;
$('#undo').onclick=()=>remove(false);
$('#clear').onclick=()=>remove(true);
$('#plan').onclick=$('#help').onclick=()=>{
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
