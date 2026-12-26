// The same step events drive the synth and the board.
let audio, bus, noise, muted=false;
function unlock(){
 if(!audio&&window.AudioContext){
  audio=new AudioContext();
  bus=audio.createGain(); bus.gain.value=muted?0:.48;bus.connect(audio.destination);
  noise=audio.createBuffer(1,audio.sampleRate*.25,audio.sampleRate);
  const a=noise.getChannelData(0);for(let n=0;n<a.length;n++)a[n]=Math.random()*2-1;
 }
 if(audio?.state==='suspended')audio.resume()
}
function soundOn(){
 muted=!muted;if(bus)bus.gain.value=muted?0:.48;
 $('sound').setAttribute('aria-label',muted?'Unmute':'Mute');
 $('sound').innerHTML=icon(muted?'muted':'volume')
}
function voice(freq,type,amp,length,delay=0,end=null){
 if(!audio||muted)return;
 const start=audio.currentTime+delay,env=audio.createGain();
 let inst;
 if(type==='noise'){
  inst=audio.createBufferSource();inst.buffer=noise;
  const filter=audio.createBiquadFilter();filter.type='highpass';filter.frequency.value=freq;inst.connect(filter);filter.connect(env)
 }else{
  inst=audio.createOscillator();inst.type=type;inst.frequency.value=freq;
  if(end)inst.frequency.exponentialRampToValueAtTime(end,start+length*.65);
  inst.connect(env);
 }
 env.gain.setValueAtTime(0,start);env.gain.linearRampToValueAtTime(amp,start+.005);
 env.gain.exponentialRampToValueAtTime(.0001,start+length);env.connect(bus);
 inst.start(start);inst.stop(start+length)
}
function playStep(step){
 if(!audio||muted)return;
 // Every voice has a corresponding pad. A chord starts all three notes at once.
 if(step.chord){
  for(const midi of chords[step.chord].midi){
   voice(440*2**((midi-69)/12),'triangle',.29,.38)
  }
 }
 if(step.kick)voice(149,'sine',.54,.21,0,52);
 if(step.snare){voice(1170,'noise',.61,.21);voice(250,'triangle',.38,.21,0,103)}
 if(step.hat){voice(8000,'noise',.5,.115);voice(6410,'square',.045,.088)}
}
