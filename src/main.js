import {version} from '../package.json';
import {createAudio} from './audio.js';
import {t} from './i18n.js';
import {setupPreferences} from './preferences.js';
import {createWeb} from './web.js';
import {createNeurons} from './neurons.js';
import {signalRide} from './return.js';
import {Defense,defenseAim,example} from './defense.js';
import {createPatrol} from './patrol.js';
import {skyFloor,skylands} from './skylands.js';
import {circuit,exit,padAt} from './circuit.js';
import {archive} from './archive.js';
import {paving,lightPass} from "./lighting.js";
import * as T from 'three';
import {effects} from './art.js';
import {platform} from './platform.js';
import {portal} from './portal.js';
import {createStation} from './station.js';
import {createSky} from './sky.js';
import {createCharacters} from './characters.js';
import {createCrew} from './crew.js';
import {createIslands,islands} from './islands.js';
import {tokens} from './tokens.js';
import {princess as npc,track} from './route.js';
import {Motion} from './movement.js';
import {ask,cancel} from './model.js';
import {checkAccess,localModelEnabled} from './access.js';
import {stationGuide} from './guide.js';

const $=id=>document.getElementById(id);
const canvas=$('world'),prompt=$('prompt'),form=prompt.form,help=$('helpPanel');
const reduceMotion=setupPreferences();
const sample='Why is the sky blue?';
let sampleUntouched=prompt.value===sample;
if(sampleUntouched)prompt.value=t(sample);
const {sin,cos,min,max,abs,hypot}=Math, clamp=T.MathUtils.clamp;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.06,350);
if(!canvas.getContext('webgl2',{antialias:true,alpha:false})){
  $('loading').textContent=t('This station needs WebGL 2. Try enabling hardware acceleration in your browser.');
  throw Error('WebGL 2 unavailable');
}
const renderer=new T.WebGLRenderer({canvas,antialias:true});
renderer.setClearColor(0x162056);
function resize(){
  camera.aspect=innerWidth/innerHeight;
  camera.fov=clamp(54+16*(1.72-camera.aspect),54,72);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(min(devicePixelRatio,1.65,Math.sqrt(2800000/(innerWidth*innerHeight))));
  renderer.setSize(innerWidth,innerHeight,false);
}
resize();window.addEventListener('resize',resize);
scene.fog=new T.FogExp2(0x6686eb,.009);
scene.add(new T.HemisphereLight(0xfff0ff,0xe99a84,1.18));
const sun=new T.DirectionalLight(0xffdab2,1.82);sun.position.set(6,9,3);scene.add(sun);
const rim=new T.DirectionalLight(0x99c6ff,1.53);rim.position.set(-2,4,-7);scene.add(rim);
function light(x,y,z,color,power,distance){
  const l=new T.PointLight(color,power,distance,1.55);l.position.set(x,y,z);scene.add(l);
}
light(1.6,2,-3.6,0x05dfff,26,8);light(-3.9,2.1,.6,0xff8524,16,6);light(4.68,2.25,.54,0xffbc65,8,5);
const fx=effects(scene);
const skyTick=createSky(scene,fx),gateTick=portal(scene,fx),islandTick=createIslands(scene,fx);
const library=archive(scene,fx);
const webTick=createWeb(scene,fx),neuronTick=createNeurons(scene,fx);
const visited=new Set();
let pulseUntil=0,nearPad=false;
createStation(scene,fx);platform(scene,fx);fx.flush();
paving(scene);
const render=matchMedia("(pointer:coarse)").matches?renderer.render.bind(renderer):lightPass(renderer);
const {player,princess,animate,setRole,setTeam}=createCharacters();
scene.add(player,princess);princess.position.set(npc.x,0,npc.z);princess.rotation.y=-.56;
const shadow=fx.shadow(0,0,1.42,.95,.9);
const m=new Motion(islands), words=tokens(scene,fx);
const ride=signalRide(scene,fx,player,camera);
const patrol=createPatrol(scene);
let round,lastAnswer,crew,manualView=false;
player.rotation.y=m.face;
words.spawn(prompt.value);

let time=0, yaw=0, pitch=0, moved=false, sound=true,controls=new Set(),ahead=0,side=0;
let entry;
const localModel=localModelEnabled(window.location.search);
let replies=localModel,status='',busy=false,turns=[],live='',job=0,view='',interaction='',talkUntil=0;
let activePrompt='',collected=0,toastTimer=0,visitedCastle=false;
const audio=createAudio(),{note,effect}=audio;
for(const event of ['pointerdown','pointerup','keydown'])window.addEventListener(event,audio.unlock,true);
const music=$('music');
music.onchange=()=>audio.setMusic(music.checked);
function melody(){[0,4,7,12].forEach((n,i)=>note(n,.095*i,.75))}
function toast(message,ms=3400){
  clearTimeout(toastTimer);$('notice').textContent=message;$('notice').hidden=false;
  toastTimer=setTimeout(()=>$('notice').hidden=true,ms);
}
function hidePanel(){
  view='';$('panel').hidden=true;$('peek').hidden=!status;
  $('peek').textContent=t(status);
  $('replyMode').hidden=!localModel||!!status;
}
function panel(title,body,kind){
  $('messages').setAttribute('aria-busy',String(kind==='chat'&&busy));
  view=kind;$('panel').hidden=false;$('panel').dataset.view=kind;
  $('peek').hidden=kind==='chat'||!status;$('replyMode').hidden=true;
  $('stop').hidden=kind!=='chat'||!busy;$('speaker').textContent=title;$('messages').textContent=body;
  $('retry').hidden=kind!=='chat'||busy||!!entry?.reply;
}
function chat(){
  panel(t(status),'','chat');
  const log=$('messages');
  function add(kind,text,source){
    const row=document.createElement('div');
    row.textContent=text;row.className=kind;
    row.dir='auto';
    if(source)row.dataset.source=t(source);
    log.appendChild(row);
  }
  for(const turn of turns){
    add('question',turn.prompt);
    add('answer',turn.reply,turn.source);
  }
  if(!entry.reply){
    add('question',entry.prompt);
    add('answer',entry.error?t(entry.error)+' '+t('You can keep exploring.'):live);
  }
  log.scrollTop=log.scrollHeight;
}
function progress(msg){
  status=msg;$('peek').textContent=t(status);
  if(view==='chat')$('speaker').textContent=t(msg);
  else $('peek').hidden=false;
}
function stream(text){
  live=text;
  if(view==='chat'){
    const log=$('messages');
    log.lastElementChild.textContent=text;
    log.scrollTop=log.scrollHeight;
  }
}
function halt(){
  if(!busy)return;
  job++;busy=false;cancel();live='';progress('Reply stopped');
  if(view==='chat')chat();
}
async function request(){
  if(busy)return;
  const id=++job;
  busy=true;
  const prior=turns.slice(-3).flatMap(turn=>[
    {role:'user',content:turn.prompt},{role:'assistant',content:turn.reply}
  ]);
  const guide=stationGuide(entry.prompt,$('location').textContent);
  entry.error='';live='';status=guide?'Station guide':'Starting SmolLM2…';chat();
  try{
    let tokens;
    const answer=guide??await ask(entry.prompt,prior,progress,stream,prefixes=>{tokens=prefixes;});
    if(id!==job)return;
    if(tokens?.length)lastAnswer={prompt:entry.prompt,tokens};
    entry.reply=answer;entry.source=guide?'Station guide':'SmolLM2';
    busy=false;live='';turns.push(entry);
    if(turns.length>15)turns.shift();
    progress(entry.source+' · Reply ready');note(7);note(12,.15);
  }catch(err){
    if(id!==job)return;
    busy=false;entry.error=err.message;live='';progress('Model unavailable');
  }
  if(view==='chat')chat();
}
function score(){
  if(m.node>=0){
    $('score').hidden=false;
    $('score').textContent=t('Stage {stage} / 10  ·  {count} of {total} lit',{stage:circuit[m.node].layer,count:visited.size,total:exit-1});
    return;
  }
  $('score').hidden=!activePrompt;
  $('score').textContent=collected===words.count()?t('✦  All words found'):t('Words  {count} / {total}',{count:collected,total:words.count()});
}
function getPlaceholder(){
  return t(!activePrompt?'Ask a question…':replies?'Ask a follow-up…':'Start another word trail…');
}
function start(text){
  sampleUntouched=false;
  pulseUntil=time+3;
  entry={prompt:text};
  activePrompt=text;prompt.value='';prompt.placeholder=getPlaceholder();
  words.spawn(text);words.launch(time);collected=0;score();melody();
  toast(t(m.z<-4.5?'A new trail is on the rails. Return home to follow it.':'Follow the glowing words through the gate'));
}
form.onsubmit=e=>{
  e.preventDefault();
  if(crew?.directing){crew.submit();return;}
  if(round)return;
  const text=prompt.value.trim();if(!text){prompt.focus();return}
  if(busy){prompt.blur();chat();toast(t('Wait for the answer or press Stop to ask another question.'));return}
  prompt.blur();hidePanel();start(text);
  if(replies)request();
};
function showMode(){
  $('replyMode').setAttribute('aria-checked',replies);
  $('replyMode').textContent=t(replies?'AI replies on · 390 MB on first use':'Explore only · Turn on AI replies');
  $('change').textContent=t(replies?'Turn off replies':'Turn on replies');
  if(!crew?.directing)prompt.placeholder=getPlaceholder();
}
function switchMode(){
  crew?.deselect();
  replies=!replies;
  if(!replies){halt();cancel();status=''}
  showMode();hidePanel();
}
showMode();hidePanel();
if(localModel)$('replyMode').onclick=switchMode;
$('stop').onclick=halt;
$('retry').onclick=request;
$('peek').onclick=chat;
$('minimize').onclick=hidePanel;
prompt.onfocus=()=>{clearControls();if(!activePrompt&&!crew?.directing)prompt.select();};
prompt.oninput=()=>{
  if(crew?.directing)crew.edit();
  else{sampleUntouched=false;if(!activePrompt)words.spawn(prompt.value.trim());}
};
$('sound').onclick=()=>{
  sound=!sound;$('sound').setAttribute('aria-pressed',sound);
  audio.setSound(sound);
  $('waves').setAttribute('d',sound?'M16 9q3 3 0 6M19 6q6 6 0 12':'M17 9l5 6M22 9l-5 6');note(4);
};
function helpContent(){
  $('route').replaceChildren();
  [...islands,{name:'Neuron City',collected:visited.size===exit-1},{name:'Crown Terrace',collected:visitedCastle}].forEach((a,i)=>{
    const row=document.createElement('div');
    row.textContent=(a.collected?'✓  ':'◇  ')+a.name+' · '+t(['first left','second right','jump from the first bridge','end of the line'][i]);
    $('route').appendChild(row);
  });
  $('modelInfo').textContent=t(replies?'SmolLM2 answers on this device. The first AI question downloads about 390 MB from Hugging Face. Replies can be inaccurate. The Station guide gives directions and explains game terms.':'Explore mode · Your prompts become trails and books. AI replies are off.');
  const seen=skylands.filter(a=>a.visited);
  const row=document.createElement('div');
  row.textContent=t('◇  Sky islands · {seen} / {total} found',{seen:seen.length,total:skylands.length});
  $('route').appendChild(row);
}
function showHelp(){
  clearControls();helpContent();
  help.showModal();
}
$('help').onclick=showHelp;
$('resume').onclick=$('close').onclick=()=>help.close();
const policies=$('policies');
for(const label of document.querySelectorAll('.release'))label.textContent='v'+version;
for(const button of document.querySelectorAll('[data-policy]')){
  button.onclick=()=>{
    const id=button.dataset.policy;
    for(const section of policies.querySelectorAll('section'))section.hidden=section.id!==id;
    policies.setAttribute('aria-labelledby',id+'Title');
    policies.showModal();
    policies.scrollTop=0;
  };
}
$('closePolicy').onclick=()=>policies.close();
$('change').hidden=!localModel;
if(localModel)$('change').onclick=()=>{help.close();switchMode()};
if(import.meta.sites){
  const check=$('check'),report=$('report');
  check.hidden=false;
  check.onclick=async()=>{
    check.disabled=true;
    report.hidden=false;
    report.textContent=t('Checking OpenAI access without sending a prompt…');
    try{report.textContent=await checkAccess()}
    catch{report.textContent=t('Could not reach the Site’s access check. Reload and try again.')}
    finally{check.disabled=false;report.scrollIntoView({block:'nearest'})}
  };
  if(new URLSearchParams(window.location.search).get('checkOpenAI')==='1'){
    showHelp();
    check.click();
  }
}
function resetPosition(){
  clearControls();m.reset();score();yaw=pitch=follow=boostView=0;moved=false;
  if(view!=='chat')hidePanel();
}
function home(){
  ride.stop();document.body.classList.remove('returning');
  resetPosition();player.rotation.y=m.face;
  note();note(7,.1);
}
$('home').onclick=home;
function arrive(p,node=-1){
  clearControls();m.reset();yaw=pitch=0;follow=1;boostView=0;moved=true;manualView=false;
  m.x=p.x;m.z=p.z;m.y=m.base=p.y;m.node=node;
  player.rotation.y=m.face=Math.PI;
  score();
}
function defenseLabel(){
  const button=$('defend');
  button.title=t(round?'Leave defense (G)':'Defend the signal (G)');
  button.setAttribute('aria-label',t(round?'Leave defense (G)':'Defend the signal'));
  button.lastElementChild.textContent=t(round?'Leave':'Defend');
}
function startDefense(){
  crew?.deselect();
  canvas.focus({preventScroll:true});
  round=new Defense(lastAnswer);
  arrive(circuit[1],1);
  document.body.classList.add('defending');
  $('defend').setAttribute('aria-pressed',true);
  defenseLabel();
  $('mission').hidden=false;
  $('question').textContent=round.exchange.prompt;
  $('notice').hidden=true;
  updateDefense(0);note(0);note(7,.12);
}
function toggleDefense(){
  if(ride.active||help.open)return;
  if(!round){startDefense();return;}
  round=undefined;manualView=false;
  $('defend').setAttribute('aria-pressed',false);
  defenseLabel();
  $('mission').hidden=true;$('notice').hidden=true;
  document.body.classList.remove('defending');
  library.setSignal(null);
  canvas.focus({preventScroll:true});
}
$('defend').onclick=toggleDefense;
$('again').onclick=startDefense;
$('rally').onclick=()=>{
  document.activeElement.blur();
  if(round.done)arrive({x:16,y:6,z:-52.2});
  else arrive(circuit[round.from],round.from);
};
const lessons=[
  'Tap jump to follow the drone. Land on its pad to stop it.',
  'A token can be a whole word, part of a word or punctuation.',
  'Each new token joins the context used to predict the next one.',
  'Attention lets the model combine information from earlier tokens.',
  'The KV cache saves earlier keys and values for reuse.',
  'Real neurons transform numbers. The glowing pads are game controls.'
];
function updateDefense(dt){
  const event=round.tick(dt,m.air?-1:m.node);
  if(event==='block'){note(-7);note(-12,.15);}
  else if(event==='complete')melody();
  else if(event){note(7);note(12,.1);}
  const {state,count,blocked,done,exchange,target,saved}=round;
  const set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text;};
  set('objective',t(done?'Delivered to Crown Terrace':blocked?'Blocked · Land on the red pad':m.node===target?'Hold this pad':'Intercept the OpenAI drone'));
  set('online',done?t('{n} defended',{n:saved}):t('{n} / 12 online',{n:blocked?11:12}));
  const card=$('mission');
  if(card.dataset.state!==state)card.dataset.state=state;
  const sent=100*count/exchange.tokens.length+'%';
  if(card.style.getPropertyValue('--sent')!==sent){
    card.style.setProperty('--sent',sent);
    $('meter').setAttribute('aria-valuenow',Math.round(100*count/exchange.tokens.length));
  }
  const transcript=$('transcript');
  if(transcript.textContent!==(round.text||'…')){
    const prior=exchange.tokens[count-2]||'';
    const latest=document.createElement('b');
    latest.textContent=round.text.slice(prior.length)||'…';
    transcript.replaceChildren(prior,latest);
    transcript.scrollTop=done?0:transcript.scrollHeight;
  }
  const origin=exchange===example?'SmolLM2 example':'Your SmolLM2 replay';
  set('lesson',t(origin)+' · '+t(done?'Each highlighted piece came from the model.':lessons[Math.min(saved,lessons.length-1)]));
  const far=!m.air&&m.node<0&&padAt(m.x,m.z)===undefined;
  $('rally').hidden=done?m.z< -51&&abs(m.x-16)<3.3:!far;
  set('rally',t(done?'See castle':'Back to pads'));
  $('again').hidden=!done;
  library.setSignal(round.text,state);
}
function readBook(saved){
  if(saved===entry&&busy){chat();return}
  panel('Memory Grove',saved.prompt+(saved.reply?'\n\n'+t(saved.source)+'\n'+saved.reply:''),'info');
}
function use(){
  if(round||crew?.directing)return;
  if(interaction==='claude'){
    panel(t('Princess Claude'),t(activePrompt?'Take the first left. Jump from the glowing circle to light up Neuron City, or keep walking to catch your books in Memory Grove.':'Send me a question. Once the words fly through the gate, chase them down the railway. Look for two hidden keepsakes along the way.'),'info');
    talkUntil=time+6;note(12);note(14,.17);
  }else if(interaction==='keys'){
    prompt.focus();note(2);
  }else if(interaction==='books'){
    panel('Memory Grove','', 'books');
    for(const saved of library.memories){
      const card=document.createElement('button');
      card.textContent=saved.prompt;
      card.onclick=()=>{
        readBook(saved);
        prompt.value=saved.prompt;
      };
      $('messages').appendChild(card);
    }
  }else if(interaction==='idea'){
    sampleUntouched=false;
    prompt.value=t(m.z< -40?'Tell me a story about a castle in the clouds.':m.z<-20?'What would the sky look like from Mars?':'How does a language model remember a conversation?');
    prompt.focus();prompt.select();
  }
}
$('talk').onclick=use;
function jump(){
  if(help.open||ride.active)return;
  let {dx,dz}=direction();
  if(round&&!round.done&&hypot(dx,dz)<.18){
    if(m.node===round.target)return;
    const aim=defenseAim(m,round.target);
    if(aim)({dx,dz}=aim);
  }
  if(m.jump(dx,dz)){
    if(m.flight){
      moved=true;
    }
    effect('jump');
  }
}
let jumpPointer;
function releaseStick(){
  side=ahead=0;$('joystick').firstElementChild.style.transform='';
}
function clearControls(){
  controls.clear();jumpPointer=undefined;releaseStick();
}
window.addEventListener('blur',clearControls);
window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||help.open||crew?.open||e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='Escape'&&crew?.directing){crew.deselect();return;}
  if(e.target===prompt){if(e.key==='Escape')canvas.focus({preventScroll:true});return}
  if(e.key==='Escape'){if(view)$('minimize').click();else yaw=pitch=0;return}
  if(e.target.tagName==='SELECT'||e.target.tagName==='INPUT')return;
  if(e.target.id==='messages'||e.target.id==='transcript')return;
  if(['Enter','Space'].includes(e.code)&&e.target.tagName==='BUTTON')return;
  if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault();
  if(e.repeat||ride.active&&!['KeyR','KeyH'].includes(e.code))return;
  if(e.code==='KeyC'){yaw=pitch=0;manualView=!!round;return;}
  if(/^Key[IJKL]$/.test(e.code)){manualView=true;controls.add(e.code);return;}
  if(e.code==='KeyG')toggleDefense();
  if(e.code==='KeyF')crew?.toggleField();
  if(e.code==='Enter'&&!round){prompt.focus();e.preventDefault();}
  if(e.code==='Space'){controls.add(e.code);jump();e.preventDefault()}
  if(e.code==='KeyE')use();
  if(e.code==='KeyH')showHelp();
  if(e.code==='KeyR')home();
  if(e.code.startsWith('Arrow')||/^Key[WASD]$/.test(e.code)){canvas.focus({preventScroll:true});controls.add(e.code)}
});
window.addEventListener('keyup',e=>controls.delete(e.code));
const joy=$('joystick');
function stick(e){
  const r=joy.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;
  const d=max(hypot(dx,dy),r.width*.32);
  side=dx/d;ahead=-dy/d;
  joy.firstElementChild.style.transform='translate('+side*27+'px,'+(-ahead*27)+'px)';
}
joy.onpointerdown=e=>{joy.setPointerCapture(e.pointerId);stick(e)};
joy.onpointermove=e=>{if(joy.hasPointerCapture(e.pointerId))stick(e)};
joy.onlostpointercapture=releaseStick;
const jumpButton=$('jump');
jumpButton.onpointerdown=e=>{
  if(e.button!==0||jumpPointer!==undefined)return;
  e.preventDefault();prompt.blur();jumpPointer=e.pointerId;
  jumpButton.setPointerCapture(jumpPointer);jump();
};
jumpButton.onpointerup=jumpButton.onpointercancel=jumpButton.onlostpointercapture=e=>{
  if(e.pointerId===jumpPointer)jumpPointer=undefined;
};
jumpButton.onclick=e=>{if(!e.detail)jump()};
let drag,tap;
canvas.onpointerdown=e=>{
  if(ride.active)return;
  prompt.blur();drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);
  tap=drag;
};
canvas.onpointermove=e=>{
  if(ride.active||!canvas.hasPointerCapture(e.pointerId))return;
  if(tap&&hypot(e.clientX-tap[0],e.clientY-tap[1])<6)return;
  tap=null;
  manualView=true;
  yaw-=(e.clientX-drag[0])*.005;
  pitch=clamp(pitch+(e.clientY-drag[1])*.004,-.78,.16);
  drag=[e.clientX,e.clientY];
};
canvas.onpointerup=e=>{
  if(tap&&hypot(e.clientX-tap[0],e.clientY-tap[1])<6)crew?.pick(e.clientX,e.clientY);
  tap=null;
};
canvas.onpointercancel=()=>{tap=null;};
function updateLocation(){
  const turf=!m.jet&&!m.flight&&skyFloor(m.x,m.z,m.y+.03);
  const skyland=turf&&abs(turf.y-m.base)<.03?turf.island:null;
  const island=islands.find(a=>hypot(m.x-a.x,m.z-a.z)<4.6&&abs(m.y-a.y)<1.5);
  const castle=m.z<-51.8&&m.z> -56.05&&abs(m.x-16)<3.3&&abs(m.y-6)<1.5;
  const pad=!m.air&&padAt(m.x,m.z)!==undefined;
  if(pad&&!nearPad)toast(t('Neuron City · '+(matchMedia('(pointer:coarse)').matches?'Tap jump':'Press Space')+' to ride a signal'),2400);
  nearPad=pad;
  const place=m.jet?t('In flight'):m.node>=0||m.flight?'Neuron City':skyland?.name??island?.name??(castle?'Crown Terrace':m.z<-4.5?'Token Express':'Token Station');
  if($('location').textContent!==place)$('location').textContent=place;
  if(!m.air&&skyland&&!skyland.visited){
    skyland.visited=true;note(4);note(9,.1);
    toast(t('{place} discovered',{place:skyland.name}));
  }
  if(!m.air&&island&&!island.collected&&hypot(m.x-island.x,m.z-island.z)<1.4){
    island.collected=true;melody();toast(t(island===islands[0]?'Memory Grove · Found the book of context':'Lens Lookout · Found the attention lens'));
  }
  if(!m.air&&castle&&!visitedCastle){
    visitedCastle=true;melody();toast(t('Crown Terrace · You reached the end of the line'));
  }
  const next=m.air?'':hypot(m.x-npc.x,m.z-npc.z)<2.62?'claude':hypot(m.x+3.57,m.z-.36)<2.24?'keys':island===islands[0]&&library.memories.length?'books':island||castle?'idea':'';
  if(next!==interaction){
    interaction=next;
    const action={claude:'Talk to Claude',keys:'Write a prompt',books:'Read your books',idea:'Try a local question'}[next];
    $('talk').textContent=action?(matchMedia('(pointer:coarse)').matches?'':'E  ·  ')+t(action):'';
  }
  $('talk').hidden=!interaction||(!!view&&view!=='chat');
  $('home').hidden=!moved&&!yaw&&!pitch;
}
const pressed=(a,b=a)=>Number(controls.has(a)||controls.has(b));
function direction(){
  let forward=ahead+pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown');
  let across=side+pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft');
  const size=max(hypot(forward,across),1);
  forward/=size;across/=size;
  return {across,forward,dx:across*cos(yaw)-forward*sin(yaw),dz:-across*sin(yaw)-forward*cos(yaw)};
}
let stride=0;
function move(dt){
  yaw+=(pressed('KeyJ')-pressed('KeyL'))*dt*1.75;
  pitch=clamp(pitch+(pressed('KeyI')-pressed('KeyK'))*dt,-.78,.16);
  let {across,forward,dx,dz}=direction();
  if(m.node<0&&!m.air&&abs(m.y-track(-m.z).y)<.24&&abs(across)<.04&&abs(forward)>.1&&abs(yaw)<.02&&m.z> -56.1&&m.z<=(forward>0?1.5:-4.1)){
    const target=track(-m.z+Math.sign(forward)*1.9);
    if(abs(m.x-target.x)<(m.z>-4?3.1:2.7)){
      dx=clamp((target.x-m.x)*.58,-.72,.72)*abs(forward);
      dz=-Math.sign(forward)*Math.sqrt(max(0,forward*forward-dx*dx));
    }
  }
  const {flight,jet,air,node,thrust,x,z,impulse}=m;
  m.move(dx,dz,dt,controls.has('Space')||jumpPointer!==undefined);
  if(impulse)moved=true;
  if(!m.air&&!air&&!impulse){
    stride+=hypot(m.x-x,m.z-z);
    if(stride>1.18){effect('step');stride%=1.18;}
  }else stride=0;
  if(air&&!m.air&&!flight&&m.node<0)effect('land');
  if(!jet&&m.jet){
    moved=true;
    if(!flightHint){
      flightHint=true;
      toast(t('Hold '+(matchMedia('(pointer:coarse)').matches?'jump':'Space')+' to rise · Release to descend'),2300);
    }
  }
  if(!thrust&&m.thrust)effect('jet');
  if(node!==m.node)score();
  if(air&&!m.air&&(flight||m.node>=0)){
    pulseUntil=time+1.4;
    if(m.node>=0){
      const first=!visited.has(m.node);
      visited.add(m.node);
      note(2+circuit[m.node].layer,.02,.6);
      if(first&&visited.size===exit-1){melody();toast(t('All 12 neurons lit · The whole network is firing'));}
      else if(m.node===2)toast(t('Choose a branch · Aim left or right and jump'),2200);
      else if(m.node===1)toast(t('Keep jumping to pass the signal onward'),1900);
    }else{
      nearPad=true;
      melody();toast(t('Signal delivered · Back on the railway'));
    }
    score();
  }
  if(m.speed>.04){
    moved=true;
    if(view==='books'||(view==='info'&&!interaction))hidePanel();
  }
  player.position.set(m.x,m.y,m.z);
  document.body.classList.toggle('travelling',moved);
  const a=m.face-player.rotation.y;
  player.rotation.y+=Math.atan2(sin(a),cos(a))*(1-Math.exp(-16*dt));
  shadow.visible=!m.flight&&m.base!==null&&m.y>=m.base;
  if(shadow.visible){
    shadow.position.set(m.x,m.base+.025,m.z);shadow.material.opacity=max(.39,.88-.42*(m.y-m.base));
  }
  animate(time,dt,m.speed,m.air,time<talkUntil,m.thrust);
  const power=$('power');
  power.hidden=!m.jet&&m.charge===1;
  if(!power.hidden){
    const percent=Math.ceil(m.charge*100);
    power.style.setProperty('--power',percent+'%');
    power.dataset.state=m.empty?'empty':m.thrust?'burn':'idle';
    if(power.lastElementChild.textContent!==percent+'%'){
      power.lastElementChild.textContent=percent+'%';
      power.setAttribute('aria-valuenow',percent);
    }
  }
  updateLocation();
}
let follow=0,boostView=0,flightHint=false;
function orbit(dt,view=camera){
  if(!reduceMotion.checked&&round&&!round.done&&!manualView&&m.node>=0&&m.node!==round.target&&!m.air){
    const goal=circuit[round.target];
    const turn=Math.atan2(m.x-goal.x,m.z-goal.z)-yaw;
    yaw+=Math.atan2(sin(turn),cos(turn))*(1-Math.exp(-4*dt));
  }
  follow+=((moved?1:0)-follow)*(1-Math.exp(-4*dt));
  boostView+=((m.jet&&!reduceMotion.checked?1:0)-boostView)*(1-Math.exp(-6*dt));
  const elevation=1.58+follow*1.39+boostView*1.45;
  const distance=5.47+(camera.aspect<1?1.52:0);
  const offset=.62*(1-follow)+(camera.aspect<1?.56:0);
  const range=distance*cos(pitch);
  // Cut away roofs and passing train cars between the trailing camera and courier.
  const down=.26*follow-.012-pitch+.31*boostView+(round ? .14*follow*(1-boostView) : 0);
  const bottomRay=sin(down)+cos(down)*Math.tan(camera.fov*Math.PI/360);
  const near=min(distance-1.77,.95*(elevation-distance*sin(pitch))/max(.05,bottomRay));
  if(view.near!==near){view.near=near;view.updateProjectionMatrix();}
  const centerX=m.x+offset*cos(yaw),centerZ=m.z-offset*sin(yaw);
  const x=centerX+sin(yaw)*range,z=centerZ+cos(yaw)*range;
  const lift=m.jet?(m.base===null?.55:clamp((m.y-m.base)*.66,0,.55)):(m.y-m.base)*.66;
  const y=m.y-lift+elevation-distance*sin(pitch);
  view.position.set(x,y,z);
  view.rotation.set(-down,yaw,0,'YXZ');
}
function beginReturn(){
  if(reduceMotion.checked){home();toast(t('Back at Token Station'));return;}
  ride.start();resetPosition();prompt.blur();
  ride.update(0);
  document.body.classList.add('returning');
  $('location').textContent=t('Signal return');
  $('notice').hidden=true;shadow.visible=false;
  pulseUntil=time+7;
  effect('return');
}
let previous=performance.now();
function frame(now){
  const dt=min(.09,(now-previous)*.001);
  previous=now;
  const paused=help.open||crew?.open;
  if(!paused){
    time+=dt;
    if(ride.active&&reduceMotion.checked)home();
    if(ride.active){
      orbit(0,ride.endCamera);
      if(ride.update(dt))home();
      else animate(time,dt,0,true,false,false,true);
    }
    if(!ride.active){
      move(dt);
      if(round&&!m.fallen)updateDefense(dt);
      orbit(dt);
      if(m.fallen)beginReturn();
    }
  }
  const courier=paused||ride.active||round?undefined:m;
  const pickup=library.update(time,courier);
  if(pickup){
    effect('book');readBook(pickup);toast(t('Book caught · Read it again in Memory Grove'));
  }
  const activity=round?(round.blocked?0:1):busy?1:clamp(pulseUntil-time,0,1);
  const target=patrol(time,paused?0:dt,round);
  $('target').hidden=!target;
  if(target){
    target.project(camera);
    $('target').style.left=clamp((1+target.x)*innerWidth/2,50,innerWidth-50)+'px';
    $('target').style.top=clamp((1-target.y)*innerHeight/2,75,innerHeight-160)+'px';
  }
  webTick(time,activity);neuronTick(time,visited,activity,round);
  gateTick(time);skyTick(time);islandTick(time);
  words.update(time,courier,camera,(n,total)=>{
    collected=n;score();note([0,2,4,7,9,12,14,16][n-1]);
    if(n===total){library.add(entry);melody();toast(t('A book appeared in Memory Grove. Take the first branch to read it.'),4800)}
  });
  crew?.update(time,dt);
  render(scene,camera);
  $('loading').hidden=true;
  requestAnimationFrame(frame);
}
if(import.meta.sites){
  // Set the camera before the boarding dialog pauses movement.
  player.position.set(m.x,m.y,m.z);orbit(0);
  crew=createCrew({scene,camera,renderer,player,m,setRole,setTeam,clearControls,toast,localModel,effect,
    getPlaceholder,isRiding:()=>ride.active,inDefense:()=>!!round,isBusy:()=>busy});
}
requestAnimationFrame(frame);

window.addEventListener('languagechange',()=>{
  if(sampleUntouched&&!crew?.directing){
    prompt.value=t(sample);
    words.spawn(prompt.value);
  }
  if(help.open)helpContent();
  if(!$('report').hidden)$('report').hidden=true;
  if(view==='chat')chat();
  else if(view==='info'&&interaction==='claude')use();
  showMode();score();defenseLabel();
  $('peek').textContent=t(status);
  $('notice').hidden=true;
  interaction='';
});
