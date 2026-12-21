import * as T from 'three';
import {createPeer} from './characters.js';
import {validName} from './conduct.js';
import {rewrite,cancel} from './model.js';
import {teamPicker,paint} from './uniform.js';
import {teams} from './teams.js';
import {createField} from './field-art.js';
import {FieldContact,FieldPower,FieldRelay,fieldClock} from './field.js';
import {playClock} from './presence.js';
import {START} from './route.js';
import {t} from './i18n.js';

const $=id=>document.getElementById(id);
const colors={scout:'#44fff4',healer:'#69f5a4',tank:'#ffb444',engineer:'#bb97ff'};
const title=role=>t(role[0].toUpperCase()+role.slice(1));

function guestKey(){
  const key='token-station.team';
  const guest=crypto.randomUUID();
  try{
    const stored=window.localStorage.getItem(key);
    if(stored&&/^[0-9a-f-]{36}$/.test(stored))return stored;
    window.localStorage.setItem(key,guest);
  }catch{
    // Storage can be unavailable in an embedded or private browser.
  }
  return guest;
}

async function call(op,session,body={}){
  const response=await fetch('/api/room',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({op,...session,...body}),keepalive:op==='leave',
    signal:AbortSignal.timeout(9000)
  }).catch(()=>{throw new Error('Station unavailable. Try again.');});
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data){
    const err=new Error(data?.error||'Station unavailable. Try again.');
    err.roomError=data?.error;
    err.expired=response.status===401;
    err.locked=data?.locked===true;
    throw err;
  }
  return data;
}

export function createCrew({scene,camera,renderer,player,m,setRole,setTeam,clearControls,toast,localModel,isRiding,inDefense,isBusy,getPlaceholder,effect}){
  const board=$('boarding'),form=$('joinForm'),prompt=$('prompt'),arrow=prompt.form.querySelector('button');
  const crew=$('crew'),preview=$('radioStatus'),send=$('sendRadio'),name=$('callsign');
  const guest=guestKey();
  const picker=teamPicker(renderer,()=>call('team',null,{guest}));
  const field=$('field'),meter=$('fieldPower'),power=new FieldPower();
  const relay=new FieldRelay();
  const advancePower=fieldClock(power,document,()=>{
    if(document.hidden)relay.clear();
    showField();
  });
  let nextHit=0;
  function showField(){
    if(field.hidden!==!me)field.hidden=!me;
    const enabled=String(power.active);
    if(field.getAttribute('aria-pressed')!==enabled)field.setAttribute('aria-pressed',enabled);
    const value=power.percent;
    const hidden=!me||(!power.active&&value===100);
    if(meter.hidden!==hidden)meter.hidden=hidden;
    if(hidden)return;
    if(meter.getAttribute('aria-valuenow')!==String(value)){
      meter.setAttribute('aria-valuenow',value);
      meter.style.setProperty('--power',value+'%');
      meter.lastElementChild.textContent=value+'%';
    }
    meter.classList.toggle('charging',!power.active);
  }
  function depleted(){
    effect('fieldOff');
    toast(t('Field empty · Recharging'),1400);
  }
  function toggleField(){
    if(!me||board.open||isRiding()||document.hidden)return;
    if(!power.active&&!power.ready){toast(t('Recharge the field to 34%'),1300);return;}
    power.toggle();
    showField();
    effect(power.active?'fieldOn':'fieldOff');
    toast(t(power.active?'Force field on':'Force field off'),1000);
  }
  field.onclick=event=>{
    toggleField();
    if(event.detail)$('world').focus({preventScroll:true});
  };
  // Call signs are moving buttons and may be hidden or out of view.
  // Announce incoming speech in a stable region outside those controls.
  const incoming=document.createElement('div');
  incoming.className='sr-only';incoming.setAttribute('role','status');
  document.body.append(incoming);
  const peers=new Map(),seen=new Set(),muted=new Set();
  const point=new T.Vector3(),ray=new T.Raycaster();
  let session,me,timer,target,draft,check=0,checking=false,sending=false,ready,editing=false;
  let reconnecting=false,returnFocus,joinKey='',radioKey,radioParams,announced,joined=false;
  const play=playClock(),departing=new Set();
  function activity(){
    if(session&&!document.hidden)play.input();
  }
  for(const event of ['keydown','pointerdown','input'])window.addEventListener(event,activity,true);
  window.addEventListener('pointermove',e=>{if(e.buttons)activity();});
  function idle(){
    if(!session||!play.expired())return false;
    leave();
    boardingActions();
    toast(t('Disconnected after 5 minutes of inactivity. Select Join to return.'),4500);
    return true;
  }
  function joinStatus(key){
    joinKey=key;
    $('joinError').textContent=key?t(key):'';
  }
  function radioStatus(key,params){
    radioKey=key;radioParams=params;
    const line=t(key,params);
    if(preview.textContent!==line)preview.textContent=line;
  }
  function pose(){
    const angle=player.rotation.y;
    return [m.x,m.y,m.z,Math.atan2(Math.sin(angle),Math.cos(angle)),m.speed,+m.air,+m.thrust,+isRiding(),+power.active]
      .map(n=>Math.round(n*1000)/1000);
  }
  function badge(avatar,local=false){
    const tag=document.createElement(local?'div':'button');
    const label=document.createElement('span'),speech=document.createElement('span');
    tag.className='callSign';speech.className='bubble';speech.hidden=true;tag.hidden=true;
    speech.translate=false;speech.dir='auto';
    tag.append(speech,label);$('players').append(tag);
    const peer={...avatar,tag,speech,label,local,position:new T.Vector3(),field:createField(avatar.player)};
    if(!local){
      peer.contact=new FieldContact();
      tag.onclick=()=>select(peer);
      peer.row=document.createElement('button');
      peer.row.className='crewRow';peer.row.onclick=tag.onclick;
      $('roster').append(peer.row);
    }
    return peer;
  }
  function identify(peer,data){
    peer.id=data.id;peer.name=data.name;peer.role=data.role;
    peer.team=data.team;
    const team=teams[data.team];
    peer.setRole(data.role);
    peer.setTeam(team??null);
    peer.field.setTeam(team);
    if(peer.local&&team){paint(field,team);paint(meter,team);}
    peer.tag.style.setProperty('--role',colors[data.role]);
    label(peer);
    if(peer===target)$('recipient').textContent=data.name;
  }
  function label(peer){
    const team=teams[peer.team],role=title(peer.role);
    peer.label.textContent=peer.name+' · '+role;
    if(team){
      const emblem=document.createElement('small');
      paint(emblem,team);
      emblem.translate=false;emblem.textContent=team.name;
      peer.label.append(emblem);
    }
    if(peer.local)return;
    const action=t('Chat with {name}',{name:peer.name});
    const info=' · '+role+(team?' · '+team.name:'')+(muted.has(peer.id)?' · '+t('Muted'):'');
    peer.row.style.setProperty('--role',colors[peer.role]);
    if(team)paint(peer.row,team);
    peer.row.textContent=peer.name+info;
    for(const button of [peer.row,peer.tag]){
      button.setAttribute('aria-label',action+info);
      button.setAttribute('aria-pressed',String(peer===target));
    }
  }
  function bubble(peer,text,age=0){
    // Give a reply room above closely spaced couriers at spawn.
    if(peer!==me){
      me.speech.hidden=true;
      announced=peer;
      effect('message');
      incoming.textContent=t('Message from {name}.',{name:peer.name})+' '+text;
    }
    peer.until=performance.now()+Math.max(3000,14000-age);
    peer.speech.textContent=text;peer.speech.hidden=false;
  }
  function roster(){
    const status=reconnecting?t('Reconnecting…'):session?t('{n} online',{n:peers.size+1}):t('Join');
    $('crewText').textContent=status;
    crew.title=session?t('Crew · {name} · {role}',{name:me.name,role:title(me.role)}):t('Join multiplayer');
    crew.setAttribute('aria-label',session?status+' · '+crew.title:crew.title);
  }
  function finish(peer){
    peer.tag.remove();peer.dispose();departing.delete(peer);
  }
  function remove(peer,fade=false){
    if(target===peer){deselect();toast(t('{name} went offline.',{name:peer.name}));}
    peer.row.remove();peer.field.dispose();peers.delete(peer.id);
    if(!fade||$('reduceMotion').checked||!peer.player.visible){finish(peer);return;}
    peer.tag.inert=true;peer.speech.hidden=true;
    peer.departed=performance.now();
    departing.add(peer);
  }
  function collide(peer,local,now){
    const impact=peer.contact.sample(local,peer.pose,now);
    if(!impact)return;
    // Apply motion only to our own courier. A second contact cannot stack
    // a push, and raising the local field always counters a remote one.
    if(impact.kind==='hit'){
      if(power.active||now<nextHit)return;
      nextHit=now+1;
      m.shove(impact.dx,impact.dz);
      toast(t('{name} pushed you',{name:peer.name}),1200);
    }else{
      if(!power.active)return;
      relay.contact(local,now);
      me.field.impact();
      toast(impact.kind==='block'?t('Fields canceled out'):t('You pushed {name}',{name:peer.name}),1200);
      power.drain(1.2);
      if(!power.active)depleted();
    }
    peer.field.impact();
    effect(impact.kind);
  }
  function apply(snapshot){
    let changed=false;
    if(me.team!==snapshot.team){
      identify(me,snapshot);
      if(board.open)picker.refresh();
    }
    for(const peer of peers.values()){
      if(!snapshot.peers.some(p=>p.id===peer.id)){
        const moved=snapshot.peers.some(p=>p.name.toLowerCase()===peer.name.toLowerCase());
        remove(peer,!moved);changed=true;
      }
    }
    const waiting=board.open||$('helpPanel').open||document.hidden||document.activeElement===prompt;
    const local=waiting?null:relay.sample(pose()),now=performance.now()/1000;
    for(const data of snapshot.peers){
      let p=peers.get(data.id);
      if(!p){
        p=badge(createPeer());peers.set(data.id,p);
        p.player.position.fromArray(data.pose);scene.add(p.player);
      }
      if(p.name!==data.name||p.role!==data.role||p.team!==data.team){
        if(p===target&&(p.name!==data.name||p.role!==data.role))deselect();
        identify(p,data);changed=true;
      }
      p.pose=data.pose;p.position.fromArray(p.pose);
      p.stale=data.age>1250;
      collide(p,p.stale?null:local,now);
    }
    if(changed)roster();
    for(const msg of snapshot.messages){
      const key=msg.sent+'-'+msg.id;
      if(seen.has(key))continue;
      seen.add(key);
      if(seen.size>160)seen.delete(seen.values().next().value);
      const p=peers.get(msg.sender);
      if(p&&!muted.has(msg.sender))bubble(p,msg.body,msg.age);
    }
  }
  function leave(){
    if(!session)return;
    clearTimeout(timer);deselect();
    call('leave',session).catch(()=>{});
    session=undefined;reconnecting=false;
    for(const peer of peers.values())remove(peer);
    for(const peer of departing)finish(peer);
    me.tag.remove();me.field.dispose();me=undefined;announced=null;incoming.textContent='';
    relay.clear();power.stop();showField();
    setRole(null);setTeam(null);seen.clear();muted.clear();roster();
  }
  async function sync(current){
    if(session!==current||idle())return;
    let delay;
    try{
      const report=play.poll();
      const snapshot=await call('sync',current,{pose:relay.publish(pose(),performance.now()/1000),active:report.active});
      play.ack(report);
      if(session!==current)return;
      apply(snapshot);
      if(reconnecting){reconnecting=false;roster();}
      const fields=power.active||snapshot.peers.some(p=>p.pose[8]);
      delay=document.hidden?3500:peers.size?(fields?150:220):1250;
    }catch(err){
      if(session!==current)return;
      if(err.expired){leave();toast(t('Crew session expired. Select Join to reconnect.'));return;}
      if(!reconnecting){reconnecting=true;roster();}
      delay=2000;
    }
    timer=setTimeout(()=>sync(current),delay);
  }
  function boardingActions(){
    $('board').textContent=t(me?'Save changes':'Join crew');
    $('solo').textContent=t(me?'Leave crew':'Play solo');
  }
  function open(event){
    if(editing||isRiding())return;
    returnFocus=event?.detail===0?crew:$('world');
    prompt.blur();clearControls();
    joinStatus('');boardingActions();
    if(me){name.value=me.name;form.elements.role.value=me.role;}
    board.showModal?.();
    if(board.open)picker.open(!me&&!joined);
  }
  function close(){
    picker.close();board.close();
    returnFocus?.focus({preventScroll:true});
  }
  crew.hidden=false;$('crewHelp').hidden=false;$('fieldHelp').hidden=false;crew.onclick=open;
  $('dismissBoard').onclick=close;
  board.oncancel=e=>{e.preventDefault();if(!editing)close();};
  $('solo').onclick=()=>{leave();close();};
  form.onsubmit=async e=>{
    e.preventDefault();
    if(editing||$('board').disabled)return;
    const nickname=name.value.trim().normalize('NFKC'),role=form.elements.role.value;
    if(!validName(nickname)){
      joinStatus('Pick a friendly nickname. Use letters, numbers, spaces, _ or -.');
      return;
    }
    const team=picker.value;
    if(!team){joinStatus('Choose a team to join.');return;}
    editing=true;
    for(const id of ['board','dismissBoard','solo'])$(id).disabled=true;
    joinStatus('Connecting…');
    const old=session;
    let reloadTeam=false;
    try{
      const result=await call(session?'profile':'join',session,{name:nickname,role,team,guest,pose:pose()});
      if(session!==old)return;
      clearTimeout(timer);deselect();
      session={id:result.id,key:result.key??old?.key};reconnecting=false;
      play.reset();joined=true;
      me??=badge({player,setRole,setTeam},true);
      identify(me,result);apply(result);roster();
      showField();
      // Keep arrivals visible and selectable if someone is already at spawn.
      if(!old&&!m.air&&m.x===START.x&&m.z===START.z){
        for(const x of [START.x,.65,-1.84,1.92,3.2,4.4]){
          if(result.peers.every(p=>Math.hypot(p.pose[0]-x,p.pose[2]-m.z)>1.1)){m.x=x;break;}
        }
      }
      close();sync(session);
      toast(t(peers.size?'Click a courier or their name to chat.':'Crew online · Waiting for another player.'));
    }catch(err){
      if(err.expired)leave();
      reloadTeam=err.locked;
      joinStatus(err.message);
    }finally{
      editing=false;
      for(const id of ['board','dismissBoard','solo'])$(id).disabled=false;
      if(reloadTeam)picker.refresh();
    }
  };
  window.addEventListener('pagehide',leave);
  roster();
  if(new URLSearchParams(window.location.search).get('checkOpenAI')!=='1')open();

  function invalidate(){
    check++;ready=null;send.hidden=true;
    if(checking){checking=false;cancel();}
  }
  function deselect(){
    if(!target)return;
    const peer=target;
    peer.tag.classList.remove('selected');target=null;label(peer);invalidate();
    document.body.classList.remove('directing');$('direct').hidden=true;
    prompt.blur();prompt.readOnly=false;prompt.maxLength=400;
    prompt.value=draft.value;prompt.placeholder=getPlaceholder?.()??draft.placeholder;
    prompt.setAttribute('aria-label',t('Prompt'));
    arrow.title=t('Send prompt (Enter)');arrow.setAttribute('aria-label',t('Send prompt'));
  }
  function chatLabels(){
    const off=muted.has(target.id),params={name:target.name};
    $('mutePlayer').textContent=t(off?'Unmute':'Mute');
    $('mutePlayer').setAttribute('aria-label',t(off?'Unmute {name}':'Mute {name}',params));
    prompt.placeholder=t('Message {name}…',params);
    prompt.setAttribute('aria-label',t('Message {name}',params));
    arrow.title=ready?t('Send to {name}',params):t('Preview robot message');
    arrow.setAttribute('aria-label',arrow.title);
    send.setAttribute('aria-label',t('Send to {name}',params));
    prompt.readOnly=off||!localModel;
  }
  function hint(){
    chatLabels();
    radioStatus(muted.has(target.id)?'This player is muted.':!localModel?'Player chat requires the local model.':
      'Only the robot rewrite is shared. Preview uses SmolLM2 · 390 MB on first use.');
  }
  function select(peer){
    if(isRiding()||editing||!peers.has(peer.id))return;
    if(inDefense()){
      if(!board.open)open();
      joinStatus('Leave Defend to chat.');
      return;
    }
    if(board.open)close();
    if(target===peer){prompt.focus();return;}
    deselect();clearControls();target=peer;
    target.tag.classList.add('selected');label(target);
    draft={value:prompt.value,placeholder:prompt.placeholder};
    prompt.value='';prompt.maxLength=160;
    $('recipient').textContent=peer.name;
    document.body.classList.add('directing');$('direct').hidden=false;
    hint();prompt.focus();
  }
  $('deselect').onclick=deselect;
  $('mutePlayer').onclick=()=>{
    if(!target)return;
    invalidate();
    if(muted.has(target.id))muted.delete(target.id);
    else{muted.add(target.id);target.speech.hidden=true;}
    hint();label(target);
  };
  async function submit(){
    if(!target||prompt.readOnly||checking||sending)return;
    if(ready){await deliver();return;}
    if(isBusy()){radioStatus('Wait for your station reply to finish.');return;}
    const text=prompt.value.trim();
    if(!text){
      radioStatus('Enter a message first.');
      return;
    }
    const id=++check;
    checking=true;radioStatus('Rewriting as a robot…');
    try{
      const message=await rewrite(text,status=>{if(id===check)radioStatus(status);});
      if(id!==check)return;
      ready=message;preview.textContent=message;send.hidden=false;chatLabels();
    }catch(err){if(id===check)radioStatus(err.message);}
    finally{if(id===check)checking=false;}
  }
  async function deliver(){
    if(!ready||!target||sending||prompt.readOnly)return;
    const peer=target,owner=me,message=ready,id=check;
    sending=true;send.disabled=true;
    try{
      await call('say',session,{to:peer.id,robot:message});
      if(owner===me)bubble(me,message);
      if(check===id){
        prompt.value='';prompt.blur();invalidate();chatLabels();
        radioStatus('Sent to {name}.',{name:peer.name});
      }
    }catch(err){if(id===check){invalidate();chatLabels();radioStatus(err.message);}}
    finally{sending=false;send.disabled=false;}
  }
  send.onclick=deliver;
  function pick(x,y){
    if(!session||!peers.size||isRiding())return;
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera);
    let nearest=Infinity,hit;
    for(const p of peers.values()){
      if(!p.player.visible)continue;
      const match=ray.intersectObject(p.player,true).find(i=>i.distance>=camera.near);
      if(match&&match.distance<nearest){nearest=match.distance;hit=p;}
    }
    if(hit)select(hit);
  }
  function project(peer,now){
    if(peer.until<=now)peer.speech.hidden=true;
    const speaking=!peer.speech.hidden;
    const tag=peer.tag;
    point.copy(peer.player.position);point.y+=1.25;
    const distance=point.distanceTo(camera.position);
    point.project(camera);
    const off=point.z>1||point.z< -1||Math.abs(point.x)>.94||Math.abs(point.y)>.88||distance>23;
    tag.hidden=isRiding()||((!peer.player.visible||off)&&!speaking);
    if(tag.hidden)return;
    const w=Math.min(innerWidth*.4,speaking?160:82);
    const x=off?innerWidth/2:(point.x+1)*innerWidth/2;
    const y=off?innerHeight*.32:(1-point.y)*innerHeight/2;
    tag.style.left=T.MathUtils.clamp(x,w,innerWidth-w)+'px';
    tag.style.top=T.MathUtils.clamp(y,speaking?Math.min(196,innerHeight*.46):48,innerHeight-55)+'px';
    tag.classList.toggle('speaking',speaking);
  }
  function update(time,dt){
    const now=performance.now();
    const wasActive=power.active;
    advancePower(now);
    if(isRiding()||document.hidden){power.stop();relay.clear();}
    if(!me||idle())return;
    if(m.speed&&!board.open&&!$('helpPanel').open&&!isRiding())activity();
    if(power.active&&m.speed&&!m.air)relay.moved(pose());
    if(wasActive&&!power.active&&!isRiding())depleted();
    showField();
    const reduced=$('reduceMotion').checked;
    me.field.update(time,power.active,reduced);
    if(announced&&(announced.until<=now||announced.speech.hidden||!peers.has(announced.id))){
      announced=null;incoming.textContent='';
    }
    camera.updateMatrixWorld();
    for(const p of departing){
      const alpha=1-(now-p.departed)/850;
      if(reduced||alpha<=0){finish(p);continue;}
      p.fade(alpha);p.tag.style.opacity=String(alpha);
      project(p,now);
    }
    for(const p of peers.values()){
      const [,,,angle,speed,air,thrust,returning]=p.pose;
      p.player.visible=!returning;
      const pos=p.player.position;
      pos.lerp(p.position,pos.distanceToSquared(p.position)>30?1:1-Math.exp(-12*dt));
      const turn=angle-p.player.rotation.y;
      p.player.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-15*dt));
      p.animate(time,dt,speed,!!air,false,!!thrust,false);
      p.field.update(time,p.pose[8]===1&&!returning&&!p.stale,reduced);
      project(p,now);
    }
    project(me,now);
  }
  function localize(){
    if(me)label(me);
    for(const peer of peers.values())label(peer);
    roster();boardingActions();joinStatus(joinKey);picker.localize();
    if(target){
      chatLabels();
      // Ready previews are model output, even if they match a UI key.
      if(!ready)radioStatus(radioKey,radioParams);
    }
  }
  window.addEventListener('languagechange',localize);
  return {update,pick,deselect,submit,localize,toggleField,edit(){invalidate();hint();},
    get directing(){return !!target;},get open(){return board.open;}};
}
