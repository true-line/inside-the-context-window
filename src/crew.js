import * as T from 'three';
import {createPeer} from './characters.js';
import {validName} from './conduct.js';
import {rewrite,cancel} from './model.js';
import {teamPicker,paint} from './uniform.js';
import {teams} from './teams.js';
import {START} from './route.js';

const $=id=>document.getElementById(id);
const colors={scout:'#44fff4',healer:'#69f5a4',tank:'#ffb444',engineer:'#bb97ff'};
const title=role=>role[0].toUpperCase()+role.slice(1);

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
  });
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data){
    const err=new Error(data?.error||'Station unavailable. Try again.');
    err.expired=response.status===401;
    err.locked=data?.locked===true;
    throw err;
  }
  return data;
}

export function createCrew({scene,camera,renderer,player,m,setRole,setTeam,clearControls,toast,localModel,isRiding,inDefense,isBusy}){
  const board=$('boarding'),form=$('joinForm'),prompt=$('prompt'),arrow=prompt.form.querySelector('button');
  const crew=$('crew'),preview=$('radioStatus'),send=$('sendRadio'),name=$('callsign');
  const guest=guestKey();
  const picker=teamPicker(renderer,()=>call('team',null,{guest}));
  const peers=new Map(),seen=new Set(),muted=new Set();
  const point=new T.Vector3(),ray=new T.Raycaster();
  let session,me,timer,target,draft,check=0,checking=false,sending=false,ready,editing=false;
  function pose(){
    const angle=player.rotation.y;
    return [m.x,m.y,m.z,Math.atan2(Math.sin(angle),Math.cos(angle)),m.speed,+m.air,+m.thrust,+isRiding()]
      .map(n=>Math.round(n*1000)/1000);
  }
  function badge(avatar,local=false){
    const tag=document.createElement(local?'div':'button');
    const label=document.createElement('span'),speech=document.createElement('span');
    tag.className='callSign';speech.className='bubble';speech.hidden=true;tag.hidden=true;
    speech.setAttribute('role','status');
    tag.append(speech,label);$('players').append(tag);
    const peer={...avatar,tag,speech,label,local,position:new T.Vector3()};
    if(!local)tag.onclick=()=>select(peer);
    return peer;
  }
  function identify(peer,data){
    peer.id=data.id;peer.name=data.name;peer.role=data.role;
    peer.team=data.team;
    const team=teams[data.team];
    peer.setRole(data.role);
    peer.setTeam(team??null);
    peer.tag.style.setProperty('--role',colors[data.role]);
    peer.label.textContent=data.name+' · '+title(data.role);
    if(team){
      const emblem=document.createElement('small');
      paint(emblem,team);
      emblem.textContent=team.name;
      peer.label.append(emblem);
    }
    if(peer===target)$('recipient').textContent=data.name;
  }
  function bubble(peer,text,age=0){
    // Give a reply room above closely spaced couriers at spawn.
    if(peer!==me)me.speech.hidden=true;
    peer.until=performance.now()+Math.max(3000,14000-age);
    peer.speech.textContent=text;peer.speech.hidden=false;
  }
  function roster(){
    $('roster').replaceChildren();
    for(const p of peers.values()){
      const row=document.createElement('button');
      row.className='crewRow';row.style.setProperty('--role',colors[p.role]);
      const team=teams[p.team];
      if(team)paint(row,team);
      row.textContent=p.name+' · '+title(p.role)+(team?' · '+team.name:'')+(muted.has(p.id)?' · Muted':'');
      row.onclick=()=>select(p);
      $('roster').append(row);
    }
    $('crewText').textContent=session?(peers.size+1)+' online':'Join';
    crew.title=session?'Crew · '+me.name+' · '+title(me.role):'Join multiplayer';
    crew.setAttribute('aria-label',crew.title);
  }
  function remove(peer){
    if(target===peer){deselect();toast(peer.name+' went offline.');}
    peer.tag.remove();peer.dispose();peers.delete(peer.id);
  }
  function apply(snapshot){
    let changed=false;
    if(me.team!==snapshot.team){
      identify(me,snapshot);
      if(board.open)picker.refresh();
    }
    for(const peer of peers.values()){
      if(!snapshot.peers.some(p=>p.id===peer.id)){remove(peer);changed=true;}
    }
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
    session=undefined;
    for(const peer of peers.values())remove(peer);
    me.tag.remove();me=undefined;
    setRole(null);setTeam(null);seen.clear();muted.clear();roster();
  }
  async function sync(current){
    if(session!==current)return;
    let delay;
    try{
      const snapshot=await call('sync',current,{pose:pose()});
      if(session!==current)return;
      apply(snapshot);
      $('crewText').textContent=(peers.size+1)+' online';
      delay=document.hidden?3500:peers.size?220:1250;
    }catch(err){
      if(session!==current)return;
      if(err.expired){leave();toast('Crew session expired. Select Join to reconnect.');return;}
      $('crewText').textContent='Reconnecting…';delay=2000;
    }
    timer=setTimeout(()=>sync(current),delay);
  }
  function open(){
    if(editing||isRiding())return;
    prompt.blur();clearControls();
    $('joinError').textContent='';
    $('board').textContent=me?'Save changes':'Join crew';
    $('solo').textContent=me?'Leave crew':'Play solo';
    if(me){name.value=me.name;form.elements.role.value=me.role;}
    board.showModal?.();
    if(board.open)picker.open();
  }
  function close(){picker.close();board.close();document.activeElement.blur();}
  crew.hidden=false;$('crewHelp').hidden=false;crew.onclick=open;
  $('dismissBoard').onclick=close;
  board.oncancel=e=>{if(editing)e.preventDefault();};
  $('solo').onclick=()=>{leave();close();};
  form.onsubmit=async e=>{
    e.preventDefault();
    if(editing||$('board').disabled)return;
    const nickname=name.value.trim().normalize('NFKC'),role=form.elements.role.value;
    if(!validName(nickname)){
      $('joinError').textContent='Pick a friendly nickname. Use letters, numbers, spaces, _ or -.';
      return;
    }
    const team=picker.value;
    if(!team){$('joinError').textContent='Choose a team to join.';return;}
    editing=true;
    for(const id of ['board','dismissBoard','solo'])$(id).disabled=true;
    $('joinError').textContent='Connecting…';
    const old=session;
    let reloadTeam=false;
    try{
      const result=await call(session?'profile':'join',session,{name:nickname,role,team,guest,pose:pose()});
      if(session!==old)return;
      clearTimeout(timer);deselect();
      session={id:result.id,key:result.key??old?.key};
      me??=badge({player,setRole,setTeam},true);
      identify(me,result);apply(result);roster();
      // Keep arrivals visible and selectable if someone is already at spawn.
      if(!old&&!m.air&&m.x===START.x&&m.z===START.z){
        for(const x of [START.x,.65,-1.84,1.92,3.2,4.4]){
          if(result.peers.every(p=>Math.hypot(p.pose[0]-x,p.pose[2]-m.z)>1.1)){m.x=x;break;}
        }
      }
      close();sync(session);
      toast(peers.size?'Click a courier or their name to chat.':'Crew online · Waiting for another player.');
    }catch(err){
      if(err.expired)leave();
      reloadTeam=err.locked;
      $('joinError').textContent=err.message;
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
    target.tag.classList.remove('selected');target=null;invalidate();
    document.body.classList.remove('directing');$('direct').hidden=true;
    prompt.blur();prompt.readOnly=false;prompt.maxLength=400;
    prompt.value=draft.value;prompt.placeholder=draft.placeholder;
    prompt.setAttribute('aria-label','Prompt');
    arrow.title='Send prompt (Enter)';arrow.setAttribute('aria-label','Send prompt');
  }
  function hint(){
    const off=muted.has(target.id);
    $('mutePlayer').textContent=off?'Unmute':'Mute';
    prompt.readOnly=off||!localModel;
    preview.textContent=off?'This player is muted.':!localModel?'Player chat requires the local model.':
      'Only the robot rewrite is shared. Preview uses SmolLM2 · 390 MB on first use.';
  }
  function select(peer){
    if(isRiding()||editing||!peers.has(peer.id))return;
    if(inDefense()){
      if(!board.open)open();
      $('joinError').textContent='Leave Defend to chat.';
      return;
    }
    if(board.open)close();
    if(target===peer){prompt.focus();return;}
    deselect();clearControls();target=peer;
    target.tag.classList.add('selected');
    draft={value:prompt.value,placeholder:prompt.placeholder};
    prompt.value='';prompt.maxLength=160;prompt.placeholder='Message '+peer.name+'…';
    prompt.setAttribute('aria-label','Message '+peer.name);
    arrow.title='Preview robot message';arrow.setAttribute('aria-label',arrow.title);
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
    hint();roster();
  };
  async function submit(){
    if(!target||prompt.readOnly||checking||sending)return;
    if(ready){await deliver();return;}
    if(isBusy()){preview.textContent='Wait for your station reply to finish.';return;}
    const text=prompt.value.trim();
    if(!text){
      preview.textContent='Enter a message first.';
      return;
    }
    const id=++check;
    checking=true;preview.textContent='Rewriting as a robot…';
    try{
      const message=await rewrite(text,status=>{if(id===check)preview.textContent=status;});
      if(id!==check)return;
      ready=message;preview.textContent=message;send.hidden=false;
    }catch(err){if(id===check)preview.textContent=err.message;}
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
        prompt.value='';prompt.blur();invalidate();
        preview.textContent='Sent to '+peer.name+'.';
      }
    }catch(err){if(id===check){invalidate();preview.textContent=err.message;}}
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
    if(!me)return;
    const now=performance.now();
    camera.updateMatrixWorld();
    for(const p of peers.values()){
      const [,,,angle,speed,air,thrust,returning]=p.pose;
      p.player.visible=!returning;
      const pos=p.player.position;
      pos.lerp(p.position,pos.distanceToSquared(p.position)>30?1:1-Math.exp(-12*dt));
      const turn=angle-p.player.rotation.y;
      p.player.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-15*dt));
      p.animate(time,dt,speed,!!air,false,!!thrust,false);
      project(p,now);
    }
    project(me,now);
  }
  return {update,pick,deselect,submit,edit(){invalidate();hint();},
    get directing(){return !!target;},get open(){return board.open;}};
}
