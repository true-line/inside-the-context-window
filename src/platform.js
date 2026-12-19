import {t} from './i18n.js';
import * as T from 'three';
import {track,slope,GATE,princess} from './route.js';
import {rng,label,paint,signTexture} from './art.js';

export function platform(scene,fx){
  const {block,soft,glow,shadow}=fx,rand=rng(134),pick=a=>a[Math.floor(rand()*a.length)];
  const brass=0xd98d41,gold=0xffbf58,lit=0xffedaa,dark=0x462739,wood=0x823f32,cyan=0x42faff;
  const tiles=[0x988391,0x967c80,0xa68f93,0x897489,0xac9691,0x77667a,0xa3827d];
  block(0,-.45,2.25,20,.84,13.5,0x5c4149);
  block(0,-.92,2.25,19.5,.18,13.4,brass);
  block(0,-1.7,2.25,18.9,1.46,12.8,dark);
  for(let i=0;i<32;i++)for(let j=0;j<24;j++){
    const x=(i-15.5)*.625,z=(j-11.5)*.5625+2.25;
    const color=new T.Color(pick(tiles));
    color.multiplyScalar(.84+.11*Math.cos(4*x)+.12*rand());
    soft(x,-.075,z,.619,.148,.557,color);
    if(rand()<.13)block(x,.001,z,.052,.003,.052,brass,false,0,.785);
  }
  // Inlaid light guides and hand-cut brass edging.
  for(let side of [-1,1]){
    for(let i=0;i<24;i++){
      const z=8.72-i*.5625, x=(Math.round((GATE+side*(z< -2?1.25:z<0?1.875:3.125))/.625))*.625;
      block(x,.001,z,.104,.008,.564,dark);
      block(x,.006,z,.067,.006,.55,cyan,true);
      if(i===16||i===20)block(x+side*(i===16?.625:.3125),.005,z+.28,i===16?1.32:.7,.008,.071,cyan,true);
      if(i%3===0)soft(x,.01,z,.14,.01,.14,0xcaffff,true,0,.785);
    }
  }
  for(let i=-16;i<16;i++){
    const x=(i+.5)*.625;
    soft(x,.01,-4.34,.618,.08,.29,Math.abs(x-GATE)<1.5?gold:brass);
  }
  function lamp(x,z,y=0,k=1){
    function part(height,w,h,color,shine=false,angle=0){
      soft(x,y+height*k,z,w*k,h*k,w*k,color,shine,0,angle);
    }
    part(.12,.6,.24,dark); part(.26,.54,.09,brass);part(.45,.38,.32,wood);
    part(.6,.49,.09,gold);part(.72,.45,.18,dark);part(.845,.61,.09,brass);
    part(1.18,.39,.6,lit,true);
    for(let i of [-1,1])for(let j of [-1,1])block(x+i*.212*k,y+1.18*k,z+j*.212*k,.046*k,.64*k,.046*k,dark);
    part(1.51,.62,.11,brass);part(1.61,.48,.12,dark);part(1.71,.32,.1,gold);part(1.83,.13,.18,brass);
    glow(x,y+1.17*k,z+.28*k,2.4*k,0xff8f14,.84);
    shadow(x,z,k*1.8,k*1.8,.78,y+.022);
  }
  function flowerbox(x,z,w){
    soft(x,.26,z,w,.52,.76,wood); soft(x,.49,z,w+.08,.11,.86,brass);
    shadow(x,z,w*1.5,1.65);
    for(let i=0;i<32*w;i++){
      const a=x+(rand()-.5)*w,b=z+(rand()-.5)*.66,y=.55+.35*rand();
      block(a,y,b,.2,.32,.19,pick([0x739728,0x98bb32,0x366346,0x4c8125]),false,rand()-.5,rand());
      if(i%2===0)block(a,y+.2,b,.13,.12,.12,pick([0xff9872,0xffd540,0xff90ea,0xffefb5,0xff7954]));
    }
  }
  for(let z of [-3.25,.37,3.93,7.5]){
    lamp(6.96,z,0,1.25);
    if(z<7)flowerbox(7.08,z+1.8,.83);
  }
  for(let x=-4;x<=5;x+=3){ lamp(x,8.03); flowerbox(x+1.5,8.03,2.35) }
  for(let y of [.27,.92]){
    block(7.17,y,2.4,.13,.14,11.6,brass);block(1.6,y,8.17,11,.14,.13,brass);
  }
  lamp(-1.97,-3.38);lamp(5.35,-3.34);
  flowerbox(4.12,-3.85,1.56);
  for(let x of [6.76,9.37]){
    for(let [y,w,h,c] of [[2.7,.51,5.4,wood],[.4,.78,.8,dark],[.87,.75,.13,gold],[4.1,.71,.21,dark],[4.29,.87,.17,brass],[5.2,.89,.46,dark],[5.5,1.1,.18,brass]])soft(x,y,-2.66,w,h,w,c);
  }
  for(let j=0;j<4;j++)block(8,4.68+j*.23,-2.66,4.1-j*.28,.26,2.38-j*.32,j%2?wood:dark);
  block(7.05,2.91,-2.02,1.36,2.39,.1,0xd74412);
  label(scene,7.05,2.91,-1.96,1.36,2.38,paint(312,540,(c,w,h)=>{
    c.strokeStyle='#ffd06d';c.lineWidth=6;c.strokeRect(12,12,w-24,h-24);
    c.strokeStyle='#ffedb3';c.lineWidth=10;
    for(let s of [-1,1]){
      c.beginPath();c.moveTo(156,344);c.quadraticCurveTo(156+44*s,303,156+100*s,316);
      c.lineTo(156+100*s,201);c.quadraticCurveTo(156+44*s,188,156,229);c.closePath();c.stroke();
    }
    for(let i of [70,440]){c.fillStyle='#ffd06d';c.fillRect(147,i,18,18)}
  }));
  const sx=5.85,sz=-1.37;
  soft(sx,.79,sz,1.37,1.3,.24,brass,false,0,-.28);
  label(scene,sx-.046,.79,sz+.15,1.28,1.2,signTexture(384,360,(c,w,h)=>{
    c.fillStyle='#392033';c.beginPath();c.roundRect(0,0,w,h,47);c.fill();
    c.fillStyle='#ffe69c';c.textAlign='center';c.font='bold 69px sans-serif';c.fillText(t('Princess'),192,190,350);c.fillText('Claude',192,274);
    c.fillStyle='#ffbd3f';c.beginPath();c.moveTo(155,95);c.lineTo(140,40);c.lineTo(177,65);c.lineTo(192,32);c.lineTo(211,65);c.lineTo(244,40);c.lineTo(230,95);c.fill();
  }),-.28);
  shadow(sx,sz,2.6,1.6);shadow(princess.x,princess.z,3.47,2.52,.97);
  // The rail bed is sampled from the very same curve as player collisions.
  for(let i=0;i<112;i++){
    const s=4.5+(i+.5)*.46, {x,y,z}=track(s), a=slope(s);
    const L=.46/Math.cos(a);
    const pitch=Math.atan((track(s+.23).y-track(s-.23).y)/L);
    function rail(offset,h,w,height,length,col,bright=false){
      block(x+Math.cos(a)*offset,y+h,z-Math.sin(a)*offset,w,height,length,col,bright,0,a,pitch);
    }
    rail(0,-.29,3.22,.45,L+.11,0x39263d);
    rail(0,-.067,3.3,.12,L*.82,pick([0x916369,0xae6e50,0x7e504b,0x895962]));
    for(let k of [-1,1]){
      rail(k*.7,.053,.13,.15,L+.03,brass);
      rail(k*.7,.131,.087,.016,L+.03,0xb5ffff,true);
      rail(k*1.55,.053,.18,.17,L+.06,brass);
      rail(k*1.55,.147,.105,.028,L+.06,cyan,true);
      rail(k*1.63,-.24,.04,.06,L+.04,0x30dfff,true);
      if(i%6===2){
        rail(k*1.55,.18,.21,.29,.18,dark);
        rail(k*1.55,.37,.165,.16,.165,lit,true);
        glow(x+k*1.55*Math.cos(a),y+.42,z-k*1.55*Math.sin(a),.85,0xff9f2a,.72);
      }
    }
    if(i%12===0){
      rail(0,-.63,3.63,.35,.84,brass);
      rail(0,-1.02,2.64,.55,.72,0x594157);
      rail(0,-2.14,1.81,1.72,.62,0x544268);
      rail(0,-3.01,1.04,.73,.54,gold);
    }
  }
  const end=track(54.5);
  for(let j=0;j<4;j++)soft(end.x,end.y-.18-j*.4,-54.44,7-j*.86,.38,5.7-j*.67,j%2?brass:0x826481);
  for(let sign of [-1,1])lamp(end.x+sign*2.4,-52.26,6,1.19);
  block(end.x,6.021,-54.6,4.27,.035,3.74,brass);
  block(end.x,6.041,-54.6,4.13,.034,3.58,0x624592);
  for(let side of [-1,1])block(end.x+side*1.9,6.066,-54.6,.069,.018,3.34,lit,true);
}
