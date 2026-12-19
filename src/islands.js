import * as T from 'three';
import {effects, label, paint, rng} from './art.js';
import {track} from './route.js';

export const islands = [
  {x:-6, z:-14, y:track(14).y, name:'Memory Grove'},
  {x:18, z:-26, y:track(26).y, name:'Lens Lookout'}
];

const tau=Math.PI*2, brass=0xe4a343, gold=0xffdd89, bronze=0x8e4a2c, wood=0x533043;
const cyan=0x59faff, pages=0xfff3ce, ink=0x202044, cylinder=new T.CylinderGeometry(.5,.5,1,24);
const emerald=0x26776a, purple=0x6c497f;

function walkway(scene,fx,isle,side,rand) {
  const {x,y,z}=isle, {block,soft,glow}=fx;
  const start=x+side*3.68, end=track(-z).x-side*.98, length=Math.abs(end-start);
  const cx=(start+end)/2;
  const count=Math.ceil(length/.44), pitch=length/count;
  for(let j=0;j<count;j++) {
    const bx=start+side*pitch*(j+.5);
    block(bx,y-.098,z,pitch-.016,.196,2.4,rand()>.5?0xb46b51:0xcf825e);
    for(const s of [-1,1]) block(bx,y+.008,z+s*.89,.078,.014,.078,brass);
  }
  for(const s of [-1,1]) {
    const bz=z+s*1.17;
    block(cx,y-.24,bz,length,.33,.19,wood);
    block(cx,y-.24,bz+s*.102,length,.061,.014,cyan,true);
    block(cx,y+.53,bz,length,.09,.11,brass);
    block(cx,y+.27,bz,length,.054,.079,bronze);
    for(let j=0;j<=3;j++) {
      const bx=start+side*length*j/3;
      block(bx,y+.19,bz,.16,.99,.16,wood);
      block(bx,y+.64,bz,.205,.13,.205,brass);
      if(j===0 || j===3) {
        soft(bx,y+.822,bz,.169,.26,.169,gold,true);
        block(bx,y+.988,bz,.24,.065,.24,bronze);
        glow(bx,y+.85,bz,1.64,0xff9823,.57);
      }
    }
  }

  // Face the approaching player without hiding the landmark behind the nameplate.
  const sx=x+side*3, sz=z-1.9, angle=side*.83;
  const w=2.66, h=.61;
  block(sx,y+.95,sz,.141,2,.141,wood);
  soft(sx,y+1.84,sz,w+.14,h+.14,.185,brass,false,0,angle);
  soft(sx,y+1.84,sz,w,h,.205,ink,false,0,angle);
  const sign=paint(768,176,(c,a,b)=>{
    c.font='bold 83px Georgia,serif'; c.fillStyle='#ffecaa';
    c.textBaseline='middle'; c.textAlign='center'; c.shadowBlur=14; c.shadowColor='#fa9522';
    c.fillText(isle.name,a*.5,b*.54,a*.92);
  });
  label(scene,sx+.108*Math.sin(angle),y+1.84,sz+.108*Math.cos(angle),w,h,sign,angle);
}

function platform(fx,isle,side,rand) {
  const {x,y,z}=isle, {instance,block}=fx;
  const grove=side>0;
  const rock=[0x584263,0x654f77,0x7b6589,0x443860,0x545184];
  for(let i=-4;i<=4;i++) for(let j=-4;j<=4;j++) {
    const d=Math.hypot(i,j);
    if(d>4.35) continue;
    const h=4.8-.87*d+rand()*.9;
    block(x+i*.813,y-.42-h/2,z+j*.813,.815,h,.815,rock[Math.floor(rand()*5)]);
  }
  function disc(d,top,h,color,lit=false) {
    instance(cylinder,x,y+top-h/2,z,d,h,d,color,lit);
  }
  disc(7.97,-.49,.32,wood);
  disc(8.05,-.436,.055,brass);
  disc(8.15,-.39,.045,cyan,true);
  disc(8,-.2,.19,grove?emerald:ink);
  disc(8.1,-.13,.071,brass);
  disc(8,0,.13,grove?0x80a086:0x373159);
  disc(5.36,.004,.022,brass);
  disc(5.26,.006,.02,grove?0xb79073:0x474669);
  disc(2.58,.008,.02,wood);
  disc(2.39,.011,.019,grove?0xf49e91:brass);
  disc(2.26,.013,.018,grove?0x773458:0x282e5e);
  disc(1.63,.016,.012,gold,true);
  disc(1.57,.019,.019,ink);
  for(let j=0;j<32;j++) {
    const a=tau*j/32, ca=Math.cos(a), sa=Math.sin(a);
    const rim=(r,h,w,b,d,col,lit=false)=>block(x+r*sa,y+h,z+r*ca,w,b,d,col,lit,0,a);
    rim(.97,.02,.074,.022,j%4?.1:.27,gold,true);
    rim(3.11,.007,.573,.014,.824,grove?0x96ae8c:0x50446c);
    if(side*sa>.89) continue;
    rim(3.91,.12,.758,.21,.26,grove?0x486859:0x713d4d);
    rim(3.91,.24,.758,.04,.28,brass);
    if(j%4===0) {
      rim(3.89,.43,.21,.85,.21,wood);
      rim(3.89,.757,.31,.114,.31,brass);
      rim(3.89,.966,.217,.304,.217,gold,true);
      rim(3.89,1.146,.3,.073,.3,brass);
      fx.glow(x+3.89*sa,y+.97,z+3.89*ca,1.61,0xffae44);
    }
    if(grove) for(let k=0;k<3;k++){
      const fxp=x+3.55*sa+rand()*.33-.16, fzp=z+3.55*ca+rand()*.33-.16;
      block(fxp,y+.126,fzp,.13,.25,.137,emerald,false,rand()-.5);
      block(fxp,y+.272,fzp,.13,.11,.147,rand()>.5?0xff8aaf:gold);
    }
  }
  fx.shadow(x,z,1.8,1.8,.68,y+.034);
}

function cherry(fx,x,y,z,s,rand) {
  const {block}=fx;
  const leaves=[0xe669a3,0xf697ba,0xffb7cb,0xcb528d,0xe7749e,0xf085c7];
  block(x,y+.91*s,z,.355*s,1.82*s,.35*s,wood);
  for(let i=0;i<8;i++){
    const a=tau*i/8, r=.71*s;
    const bx=x+Math.sin(a)*r, bz=z+Math.cos(a)*r;
    const by=y+s*(1.9+rand()*.69);
    block(bx,by-.38*s,bz,.154*s,.802*s,.154*s,wood);
    block((x+bx)/2,by-.611*s,(z+bz)/2,.21*s,.213*s,.83*s,wood,false,0,a);
    for(let j=0;j<13;j++) {
      const dx=rand()-.5, dz=rand()-.5, h=.39-Math.hypot(dx,dz)*.5;
      block(bx+dx*s,by+(h+rand()*.28)*s,bz+dz*s,.433*s,.35*s,.431*s,leaves[Math.floor(rand()*6)]);
    }
    if(i%2===0) {
      block(bx,by-.38*s,bz+.116,.049,.92*s,.053,brass);
      block(bx,by-.843*s,bz+.12,.125,.189,.126,gold,true);
    }
  }
  block(x,y+2.84*s,z,1.3*s,.58*s,1.3*s,0xf69dca);
  fx.shadow(x,z,2,2,.91,y+.037);
}

function fountain(scene,fx,{x,y,z}) {
  const {instance,block,glow}=fx;
  const tray=(dy,w,h,col,lit=false)=>instance(cylinder,x,y+dy,z,w,h,w,col,lit);
  tray(.17,1.9,.34,wood); tray(.35,1.95,.068,brass);
  tray(.39,1.79,.03,cyan,true);
  for(let i=0;i<7;i++) {
    const h=y+.46+i*.129, a=i*1.1;
    block(x,h,z,.605,.12,.454,[purple,emerald,wood][i%3],false,0,a);
    block(x,h,z,.576,.076,.465,pages,false,0,a);
  }
  tray(1.364,.813,.079,brass); tray(1.416,.746,.048,cyan,true);
  glow(x,y+1.6,z,2,cyan,.63);
  fx.shadow(x,z,2.75,2.75,.89,y+.038);
  // Small bound volumes arc away from the stack, dissolving into the pool.
  const bindings=new T.InstancedMesh(new T.BoxGeometry(.28,.028,.216),new T.MeshPhongMaterial(),22);
  const paper=new T.InstancedMesh(new T.BoxGeometry(.26,.084,.192),new T.MeshBasicMaterial({color:pages}),11);
  for (const batch of [bindings,paper]) {
    batch.position.set(x,y,z);
    batch.boundingSphere=new T.Sphere(new T.Vector3(0,1.5,0),1.7);
    scene.add(batch);
  }
  for(let j=0;j<22;j++) bindings.setColorAt(j,new T.Color([0xfe70ad,0x198790,0x99315a,brass][Math.floor(j/2)%4]));
  const temp=new T.Object3D(), offset=new T.Matrix4(), matrix=new T.Matrix4();
  return t=>{
    for(let i=0;i<11;i++){
      const p=(i*.391+t*.41)%1, a=i*tau/11;
      temp.position.set(Math.sin(a)*p*.8,1.44+4.3*p-5.355*p*p,Math.cos(a)*p*.8);
      temp.rotation.set(p*3.65,i+t,p*1.3);
      temp.scale.setScalar(Math.pow(Math.sin(p*Math.PI),.35));
      temp.updateMatrix();
      paper.setMatrixAt(i,temp.matrix);
      for(let k=0;k<2;k++) {
        offset.makeTranslation(0,k?.055:-.055,0);
        bindings.setMatrixAt(i*2+k,matrix.multiplyMatrices(temp.matrix,offset));
      }
    }
    paper.instanceMatrix.needsUpdate=bindings.instanceMatrix.needsUpdate=true;
  };
}

function telescope(fx,{x,y,z}) {
  const {instance,block}=fx;
  const disc=(h,d,w,col)=>instance(cylinder,x,y+h,z,d,w,d,col);
  disc(.1,2,.2,wood);disc(.24,1.83,.12,brass);disc(.31,1.72,.033,ink);
  for(let j=0;j<3;j++){
    const a=j*tau/3;
    block(x+Math.sin(a)*.39,y+1.02,z+Math.cos(a)*.39,.133,1.65,.173,bronze,false,0,a,-.416);
    block(x+Math.sin(a)*.66,y+.428,z+Math.cos(a)*.66,.17,.3,.23,brass,false,0,a,-.416);
  }
  disc(1.71,.55,.15,brass);disc(1.87,.33,.16,wood);disc(2.12,.21,.5,bronze);
  const pitch=.56, yaw=.39, cp=Math.cos(pitch);
  function tube(length,width,d,color,lit=false){
    instance(cylinder,x+Math.cos(yaw)*cp*d,y+2.29+Math.sin(pitch)*d,z-Math.sin(yaw)*cp*d,
      width,length,width,color,lit,pitch-Math.PI/2,yaw);
  }
  tube(1.14,.343,-1,wood);
  tube(.2,.22,-1.62,brass);
  tube(.32,.18,-1.85,ink);
  tube(.05,.17,-2,cyan,true);
  tube(2.35,.6,.55,brass);
  tube(1.83,.64,.74,0x364374);
  tube(.9,.83,1.61,brass);
  for(const d of [-1.49,-.92,-.59,-.16,.03,.9,1.14,1.75,2.04]){
    const w=d<-.65?.44:d<1?.73:.921;
    tube(.085,w,d,d===-.16||d===1.75?gold:bronze);
  }
  tube(.08,.94,2.1,gold);
  tube(.09,.82,2.13,ink);
  tube(.03,.72,2.184,cyan,true);
  fx.glow(x+1.74,y+3.51,z-.73,2.4,cyan);
  fx.shadow(x,z,3,3,.89,y+.037);
}

function prize(scene,fx,isle,grove){
  const group=new T.Group(), {block,instance,flush}=effects(group);
  const light=fx.glow(isle.x,isle.y+1.11,isle.z,2.3,grove?0xff79c8:cyan,.5);
  const shadow=grove?fx.shadow(isle.x,isle.z,1.48,.98,.9,isle.y+.04):null;
  if(grove) {
    for(const k of [-1,1]){
      block(k*.216,0,0,.46,.054,.59,0xce4386,false,k*.33);
      block(k*.202,.062,0,.432,.083,.54,pages,true,k*.33);
      for(let i=0;i<4;i++) block(k*.185,.12,-.165+i*.09,.26,.008,.021,bronze,false,k*.33);
    }
    block(0,.072,.217,.053,.026,.39,0xe33565);
    group.rotation.order='YXZ'; group.rotation.x=.62;
  } else {
    instance(cylinder,0,0,0,.677,.131,.677,brass,false,0,0,Math.PI/2);
    instance(cylinder,0,0,0,.537,.137,.537,0x234a7a,false,0,0,Math.PI/2);
    block(0,0,0,.175,.175,.18,0x8bffff,true,Math.PI/4);
    for(let i=0;i<8;i++){
      const a=i*tau/8;
      block(.375*Math.sin(a),.375*Math.cos(a),0,.078,i%2?.16:.31,.066,gold,true,-a);
    }
  }
  flush(); scene.add(group);
  return t=>{
    light.visible=group.visible=!isle.collected;
    group.position.set(isle.x,isle.y+1.1+.113*Math.sin(t*2.3),isle.z);
    group.rotation.y=t*.95;
    light.position.y=group.position.y;
    if(shadow){
      shadow.visible=group.visible;
      shadow.rotation.z=group.rotation.y;
    }
  };
}

export function createIslands(scene,fx){
  const rand=rng(4391), animate=[];
  islands.forEach((isle,i)=>{
    const side=i===0?1:-1, {x,y,z}=isle;
    platform(fx,isle,side,rand);
    walkway(scene,fx,isle,side,rand);
    const back={x,y,z:z-2.77};
    if(!i){
      cherry(fx,x-3.72,y,z+.63,1.28,rand);
      cherry(fx,x-2.51,y,z-2.84,1.12,rand);
      cherry(fx,x+1.57,y,z-3.49,.95,rand);
      animate.push(fountain(scene,fx,back));
    }else{
      telescope(fx,back);
    }
    animate.push(prize(scene,fx,isle,!i));
  });
  return t=>{for(const update of animate) update(t)};
}
