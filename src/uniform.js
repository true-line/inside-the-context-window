import * as T from 'three';
import {createPeer} from './characters.js';
import {teams} from './teams.js';

const $=id=>document.getElementById(id);

export function paint(element,team){
  element.style.setProperty('--suit',team.primary);
  element.style.setProperty('--trim',team.trim);
  element.style.setProperty('--glow',team.glow);
}

// Render only when a selection changes. Use the same WebGL context and
// courier rig as the world, without dressing the actual player before save.
function fittingRoom(renderer){
  const canvas=$('outfit'),ctx=canvas.getContext('2d');
  if(!ctx)return ()=>{};
  const {width,height}=canvas,frame=ctx.createImageData(width,height);
  const target=new T.WebGLRenderTarget(width,height,{colorSpace:T.SRGBColorSpace,samples:4});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(28,width/height,.1,8);
  camera.position.set(0,1.06,2.65);camera.lookAt(0,.58,0);
  const key=new T.DirectionalLight(0xfff1df,2);
  key.position.set(3,5,4);
  const rim=new T.DirectionalLight(0x9adfff,3);
  rim.position.set(-2,2,-3);
  const courier=createPeer();
  scene.add(courier.player,key,rim,new T.HemisphereLight(0xf7fbff,0xffc8da,1.65));
  return (team,role,back)=>{
    courier.setTeam(team);
    courier.setRole(role);
    courier.player.rotation.y=back?Math.PI-.46:-.46;
    courier.animate(.45,.016);
    const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
    try{
      renderer.setClearAlpha(0);
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      renderer.readRenderTargetPixels(target,0,0,width,height,new Uint8Array(frame.data.buffer));
      ctx.putImageData(frame,0,0);
    }finally{
      renderer.setRenderTarget(previous);
      renderer.setClearAlpha(alpha);
    }
  };
}

export function teamPicker(renderer,lookup){
  const board=$('boarding'),form=$('joinForm'),choices=$('teamChoice');
  const render=fittingRoom(renderer);
  let back=false,request=0,timer,current;
  for(const [id,team] of Object.entries(teams)){
    const label=document.createElement('label'),input=document.createElement('input');
    const tile=document.createElement('span');
    input.type='radio';input.name='team';input.value=id;
    tile.textContent=team.name;
    paint(label,team);
    label.append(input,tile);$('teams').append(label);
  }
  function preview(){
    const team=teams[form.elements.team.value];
    paint($('uniform'),team??{primary:'#367bb2',trim:'#ff9234',glow:'#5cffff'});
    $('uniformName').textContent=team?.name??'Select a team';
    render(team??null,form.elements.role.value,back);
  }
  form.addEventListener('change',preview);
  $('rotateSuit').onclick=()=>{back=!back;preview();};
  function close(){
    request++;clearTimeout(timer);
  }
  board.addEventListener('close',()=>{if(!board.open)close();});
  async function refresh(){
    const id=++request;
    clearTimeout(timer);
    choices.disabled=true;
    $('board').disabled=true;
    $('teamRules').textContent='Checking your team…';
    try{
      const state=await lookup();
      if(id!==request||!board.open)return;
      current=state.team;
      for(const input of form.elements.team)input.checked=input.value===current;
      board.classList.toggle('locked',!state.canPick);
      choices.disabled=!state.canPick;
      $('teamScope').textContent=state.account?'Saved to your account':'Saved in this browser';
      const date=new Date(state.nextSunday).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
      $('teamRules').textContent=!current?'Choose carefully. You can switch once on Sundays (UTC).':
        state.canPick?'Sunday switch available. Save a new team once today (UTC), or keep yours.':
          'Locked until Sunday, '+date+' at 00:00 UTC.';
      preview();
      timer=setTimeout(refresh,state.refreshIn+100);
      $('board').disabled=false;
    }catch{
      if(id!==request||!board.open)return;
      $('teamRules').textContent='Unable to check your team. Reconnecting…';
      timer=setTimeout(refresh,4000);
    }
  }
  function open(){
    back=false;
    preview();
    refresh();
  }
  return {open,close,refresh,get value(){return choices.disabled?current:form.elements.team.value;}};
}
