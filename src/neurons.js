import * as T from 'three';
import {cellMaterial} from './web.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {circuit,exit,links,radius} from './circuit.js';
import {label,paint,rng} from './art.js';

const tau=2*Math.PI;
// The cables, ambient pulses and the courier's return share these paths.
export const pipes=links.map(([i,j])=>{
  const point=(n,dy)=>new T.Vector3(n.x,n.y+dy,n.z);
  const start=point(circuit[i],i===0?.15:-.7),end=point(circuit[j],j===exit?.2:-.7);
  const mid=start.clone().lerp(end,.5);
  mid.y-=.3;mid.x+=.24;
  return new T.QuadraticBezierCurve3(start,mid,end);
});

function terminal(scene,fx){
  const {soft,block}=fx, {x,y,z}=circuit[0];
  const sx=x+1.44,sz=z-1.24;
  block(sx,y+.68,sz,.12,1.38,.12,0x995323);
  soft(sx,y+1.58,sz,2,.62,.14,0xffbc4d);
  soft(sx,y+1.58,sz+.06,1.92,.54,.1,0x22223e);
  label(scene,sx,y+1.58,sz+.12,1.89,.5,paint(672,180,(c,w,h)=>{
    c.font='bold 92px Georgia,serif';c.textAlign='center';c.textBaseline='middle';
    c.shadowColor='#ff9236';c.shadowBlur=13;c.fillStyle='#fff0b9';c.fillText('Neuron City',w/2,h/2,w*.92);
  }));
}

export function createNeurons(scene,fx){
  const {block,instance,glow}=fx,random=rng(2371);
  const cylinder=new T.CylinderGeometry(.5,.5,1,20);
  const cell=new T.IcosahedronGeometry(.5,2);
  const gold=0xffa126,cream=0xffea96,cyan=0x54ffff;
  const cables=[],fibers=[];
  const clock={value:0},power={value:0};
  const bodies=new T.InstancedMesh(new T.IcosahedronGeometry(1,4),cellMaterial(clock,power),exit-1);
  scene.add(bodies);
  const temp=new T.Object3D();
  function tube(batch,curve,r,segments=12){
    batch.push(new T.TubeGeometry(curve,segments,r,6,false));
  }
  terminal(scene,fx);
  const lights=new T.InstancedMesh(new T.RingGeometry(.79,.89,32),new T.MeshBasicMaterial(),circuit.length);
  for(const [i,n] of circuit.entries()){
    const {x,y,z}=n,pad=i===0||i===exit;
    const top=y+(pad?(i===0?.045:.17):0);
    const disk=(height,w,h,color,lit=false)=>instance(cylinder,x,top+height,z,w,h,w,color,lit);
    temp.position.set(x,top+.012,z);temp.rotation.set(-Math.PI/2,0,0);temp.updateMatrix();
    lights.setMatrixAt(i,temp.matrix);
    disk(-.027,radius*2,.054,0x27355a);
    disk(-.014,1.43,.04,0x3c567d);
    disk(-.004,.53,.024,gold,true);
    disk(.004,.35,.019,cream,true);
    for(let k=0;k<16;k++){
      const a=k*tau/16;
      const bar=(r,w,d,col)=>block(x+r*Math.sin(a),top+.009,z+r*Math.cos(a),w,.018,d,col,true,0,a);
      bar(1.055,.32,.077,k%4?gold:cream);
      bar(.54,.034,k%2?.115:.36,k%2?gold:cyan);
      if(k%2===0)bar(.704,.091,.079,cream);
    }
    if(pad)continue;
    // A faceted cell body under the landing surface. Radiating branches
    // split into finer tips with a glowing terminal on each one.
    disk(-.12,radius*2,.16,0xb96a29);
    disk(-.22,2.25,.05,cream,true);
    disk(-.29,2.19,.115,0x733847);
    disk(-.39,2.05,.073,0xff9011,true);
    const body=new T.Matrix4().makeScale(1,.94,1).setPosition(x,y-1.07,z);
    bodies.setMatrixAt(i-1,body);
    glow(x,y-.91,z+.55,3.6,0xff8628,.71);
    for(let j=0;j<9;j++){
      const a=j*tau/9+.25*random(),reach=1.22+random()*.64;
      const along=(r,h,b=0)=>new T.Vector3(x+Math.sin(a+b)*r,y+h,z+Math.cos(a+b)*r);
      const root=along(.48,-1.21),elbow=along(1.04,-1.15-random()*.34,.12);
      const fork=along(reach,-1.33-random()*.31);
      tube(fibers,new T.QuadraticBezierCurve3(root,elbow,fork),.061,5);
      for(let s of [-1,1]){
        const end=along(reach+.49,-1.4-random()*.83,s*.2);
        tube(fibers,new T.QuadraticBezierCurve3(fork,along(reach+.18,-1.49,s*.18),end),.023,4);
        instance(cell,end.x,end.y,end.z,.085,.085,.085,cream,true);
      }
    }
  }
  scene.add(lights);
  for(const curve of pipes){
    const {v0:start,v1:mid,v2:end}=curve;
    tube(cables,curve,.064);
    for(const side of [-1,1]){
      const offset=mid.clone();offset.y+=side*.31;offset.x+=side*.19;
      tube(cables,new T.QuadraticBezierCurve3(start,offset,end),.025);
    }
  }
  function batch(list,color){
    const mesh=new T.Mesh(mergeGeometries(list),new T.MeshBasicMaterial({color}));
    scene.add(mesh);
  }
  batch(fibers,0xffbe4b);batch(cables,0x1ad8ff);
  const pulses=new T.InstancedMesh(cell,new T.MeshBasicMaterial({color:0xcfffff}),pipes.length);
  pulses.frustumCulled=false;scene.add(pulses);
  const color=new T.Color();
  return (t,visited,activity,round)=>{
    clock.value=t;power.value=activity;
    for(const [i,n] of circuit.entries()){
      const active=round||visited.has(i);
      const target=round&&!round.done&&i===round.target;
      const tint=target?(round.blocked?0xff153b:0xffa224):active?0x5affa5:cyan;
      color.setHex(tint).multiplyScalar(.84+.16*Math.sin(3*t-n.layer));
      lights.setColorAt(i,color);
    }
    lights.instanceColor.needsUpdate=true;
    pipes.forEach((p,i)=>{
      // The same clock drives the physical signals and the castle replay.
      const phase=((round&&!round.done?round.onlineTime:t)*.94+i*.17)%1;
      p.getPoint(phase,temp.position);
      temp.scale.setScalar(.19+.13*activity);
      temp.updateMatrix();pulses.setMatrixAt(i,temp.matrix);
    });
    pulses.instanceMatrix.needsUpdate=true;
  };
}
