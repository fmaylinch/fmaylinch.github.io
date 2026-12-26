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
function hat(){voice(8000,'noise',.5,.115);voice(6410,'square',.045,.088)}
function pluck(n,a,d=.45,delay=0){
 const freq=440*2**((n-69)/12);
 voice(freq,'triangle',a,d,delay);voice(freq*3,'sine',a*.25,d*.36,delay)
}
function playStep(f){
 if(f.move){pluck(36,.57,.53);voice(149,'sine',.42,.19,0,58)}
 if(f.patrol)pluck(52,.4,.52);
 if(f.rotate)hat();
 if(f.fire){voice(1170,'noise',.61,.21);voice(250,'triangle',.38,.21,0,103)}
 // Extra unassigned pitches in the locked score voice the chords.
 const keys=[[55,63,70],[74],[],[65,70],[55,62,69],[],[58,65,74],[],[55,63,70],[77],[],[62,70,74],[53,63,69],[67],[70],[55,63,74]];
 for(const n of keys[f.n-1])pluck(n,.16,.63)
 if(f.fail)voice(370,'triangle',.48,.57,.09,48);
 if(f.open&&!prev.open)voice(950,'sine',.18,.2,.05,1600)
 if(f.win)[72,79,84,86,91].forEach((n,j)=>pluck(n,.23,.85,.12+j*.086))
}
