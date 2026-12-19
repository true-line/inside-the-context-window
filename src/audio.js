// Semitones above E4, also the starting pitch of the station's token chime.
const hz=n=>440*2**((n-5)/12);
const eighth=30/84;
const chords=[
  [-24,-5, 0, 4],[-27,-8,-5, 0],[-19,-8,-3, 0],[-17,-5, 0, 2],
  [-20,-10,-5,-1],[-19,-8,-3, 0],[-22,-7,-3, 0],[-17,-7,-1, 2]
];
// Two eight-bar phrases. Each pair is an eighth-note offset and a pitch.
// The second phrase leaves space for the plucked accompaniment to answer.
const tune=[
  [0,7, 3,9, 4,12, 7,7], [0,4, 4,2, 6,0], [2,4, 3,7, 5,9], [0,7, 4,2],
  [0,4, 3,2, 4,-1], [0,0, 2,4, 5,7, 6,9], [0,5, 3,4, 4,2], [2,-1, 5,2],
  [0,4, 3,7, 6,12], [1,11, 2,9, 5,4], [0,7, 4,4, 6,0], [3,2],
  [0,7, 2,11, 3,14, 5,11], [0,12, 5,9], [0,5, 2,4, 3,2, 6,0], [0,-1, 4,2, 6,4]
];

export function createAudio(){
  const doc=globalThis.document;
  let context,score,fx,timer,next,noise,beat=0,foot=0,unlocked=false,sound=true,music=true;
  const last=new Map();

  // Separate buses let a toggle silence even the notes already queued on
  // the audio clock. The echo is a single tap, with no live feedback loop.
  function bus(withEcho){
    const input=context.createGain(),out=context.createGain();
    input.connect(out);out.connect(context.destination);
    if(withEcho){
      const delay=context.createDelay(),echo=context.createGain(),filter=context.createBiquadFilter();
      delay.delayTime.value=1.5*eighth;echo.gain.value=.22;
      filter.type='lowpass';filter.frequency.value=1500;
      input.connect(delay);delay.connect(filter);filter.connect(echo);echo.connect(out);
    }
    return {input,silence(){
      if(doc?.hidden)out.gain.value=0;
      else out.gain.setTargetAtTime(0,context.currentTime,.008);
    }};
  }

  function voice(dest,at,freq,duration,level,{wave='sine',end,pan=0,attack=.008,hold=0}={}){
    const envelope=context.createGain();
    let source,tone;
    if(wave==='noise'){
      if(!noise){
        noise=context.createBuffer(1,context.sampleRate,context.sampleRate);
        const samples=noise.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      }
      source=context.createBufferSource();source.buffer=noise;
      tone=context.createBiquadFilter();tone.type='bandpass';source.connect(tone);
    }else{
      source=tone=context.createOscillator();tone.type=wave;
    }
    tone.frequency.setValueAtTime(freq,at);
    if(end)tone.frequency.exponentialRampToValueAtTime(end,at+duration*.39);
    envelope.gain.setValueAtTime(0,at);
    envelope.gain.linearRampToValueAtTime(level,at+attack);
    if(hold)envelope.gain.linearRampToValueAtTime(level*.55,at+hold);
    envelope.gain.exponentialRampToValueAtTime(.00001,at+duration);
    tone.connect(envelope);
    if(pan&&context.createStereoPanner){
      const stereo=context.createStereoPanner();
      stereo.pan.value=pan;
      envelope.connect(stereo);stereo.connect(dest.input);
    }else envelope.connect(dest.input);
    source.start(at);source.stop(at+duration);
  }

  function playBeat(index,at){
    const bar=Math.floor(index/8)%tune.length,slot=index%8;
    const [bass,a,b,c]=chords[bar%chords.length];
    if(!slot){
      voice(score,at,hz(bass),eighth*9,.036,{attack:.065,hold:eighth*4,wave:'triangle'});
      [a,b,c].forEach((n,i)=>{
        voice(score,at+.024*i,hz(n),eighth*10,.012,{attack:.55,hold:eighth*7,pan:(i-1)*.46});
      });
    }
    const reply=bar<8?[a,b,c,b]:[b,c,a,c];
    if(slot%2===1){
      voice(score,at+.019,hz(reply[(slot-1)/2]),.81,.014,{wave:'triangle',pan:.39});
    }
    const phrase=tune[bar];
    for(let i=0;i<phrase.length;i+=2){
      if(phrase[i]!==slot)continue;
      const pitch=hz(phrase[i+1]);
      const length=(phrase[i+2]??8)-slot;
      voice(score,at,pitch,.62+length*.22,.031,{attack:.02,hold:Math.min(.32,.11*length),pan:-.21});
      voice(score,at,pitch*2.005,.41,.007,{pan:-.12});
    }
  }
  function schedule(){
    const now=context.currentTime;
    // Advance over missed beats after a stalled frame instead of firing a burst.
    if(next<now){
      const missed=Math.ceil((now-next)/eighth);
      beat+=missed;next+=missed*eighth;
    }
    while(next<now+.56){
      playBeat(beat++,next);
      next+=eighth;
    }
  }
  function sync(){
    if(!context)return;
    const active=sound&&!doc?.hidden&&context.state==='running';
    if(active&&!fx)fx=bus(false);
    if(!active&&fx){fx.silence();fx=null;last.clear();}
    if(active&&music){
      if(score)return;
      score=bus(true);
      beat=Math.ceil(beat/8)*8;
      next=context.currentTime+.035;
      schedule();
      timer=setInterval(schedule,120);
    }else if(score){
      clearInterval(timer);score.silence();score=null;
    }
  }
  function unlock(){
    unlocked=true;
    if(!sound||doc?.hidden)return;
    if(context?.state==='closed'){
      sync();context=null;noise=null;
    }
    if(!context){
      const Audio=globalThis.AudioContext??globalThis.webkitAudioContext;
      if(!Audio)return;
      try{context=new Audio();}catch{return;}
      context.onstatechange=sync;
    }
    if(context.state!=='running')context.resume().then(sync,()=>{ /* Retry on the next gesture. */ });
    sync();
  }
  doc?.addEventListener('visibilitychange',()=>{
    if(!doc.hidden&&context&&sound)unlock();
    else sync();
  });

  function note(n=0,delay=0,duration=.42){
    if(!fx)return;
    const at=context.currentTime+delay;
    voice(fx,at,hz(n),duration,.084,{attack:.014});
    voice(fx,at,hz(n)*2,.19,.013);
  }
  function effect(name){
    if(!fx)return;
    const now=context.currentTime;
    if(now-last.get(name)<(name==='step' ? .14 : .055))return;
    last.set(name,now);
    const tone=(freq,end,duration,level,delay=0,wave='sine',pan=0)=>
      voice(fx,now+delay,freq,duration,level,{end,wave,pan});
    switch(name){
      case 'fieldOn':
        tone(165,660,.55,.073);tone(247,988,.48,.041,.08);
        break;
      case 'fieldOff':
        tone(660,165,.42,.062);tone(330,110,.47,.039,.05);
        break;
      case 'push':
        tone(175,58,.27,.09,0,'triangle');tone(415,945,.29,.039,.04);
        tone(2400,440,.35,.09,0,'noise');
        break;
      case 'hit':
        tone(140,47,.23,.11,0,'triangle');tone(470,86,.13,.046,.014,'triangle');
        tone(1200,210,.14,.14,0,'noise');
        break;
      case 'block':
        tone(494,247,.37,.072,0,'triangle');tone(311,156,.4,.056,.092,'triangle');
        break;
      case 'jump':
        tone(185,525,.27,.057,0,'triangle');tone(370,1050,.21,.018,.025);
        break;
      case 'land':
        tone(124,58,.18,.064,0,'triangle');tone(245,135,.09,.025);
        break;
      case 'jet':
        tone(82,370,.65,.077,0,'triangle');tone(131,740,.54,.028,.036,'triangle');
        voice(fx,now,320,.8,.12,{wave:'noise',end:1300,attack:.12,hold:.39});
        break;
      case 'message':
        tone(659,660,.35,.053,0,'sine',-.25);tone(988,990,.49,.053,.1,'sine',.25);
        break;
      case 'book':
        tone(3100,1300,.28,.055,0,'noise');
        [0,7,14,16].forEach((n,i)=>tone(hz(n),0,.63,.05,.072*i,'triangle',i*.22-.33));
        break;
      case 'return':
        [-12,-5,0,7,12].forEach((n,i)=>tone(hz(n),hz(n+1),.74,.056,.103*i,'sine',i*.29-.58));
        break;
      case 'step':
        foot=1-foot;
        tone(foot?169:151,89,.09,.022,0,'triangle',foot ? .23 : -.23);
        tone(foot?1180:1020,410,.083,.032,0,'noise');
        break;
    }
  }
  return {unlock,note,effect,
    setSound(enabled){
      sound=enabled;
      if(enabled&&unlocked)unlock();
      else sync();
    },
    setMusic(enabled){music=enabled;sync();}
  };
}
