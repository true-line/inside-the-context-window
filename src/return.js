import * as T from 'three';
import {circuit,links,exit} from './circuit.js';
import {pipes} from './neurons.js';
import {GATE,START} from './route.js';

const {smoothstep,clamp}=T.MathUtils;
const capture=.4, enter=1.85, leave=5.45, arrive=6.65, drop=arrive+.18;
const height=3.5, center=.52;
const home=new T.Vector3(START.x,height+center,START.z);
const gate=new T.CubicBezierCurve3(pipes[0].v0,new T.Vector3(GATE,2,-10),
  new T.Vector3(GATE,3.4,-2.2),home);

// Follow the existing synapses backwards. Take the fork on the side of the fall.
export function returnPath(origin){
  const network=new T.CurvePath();
  const right=origin.x>circuit[2].x;
  for(let node=0;node<exit-1;){
    const outgoing=([from])=>from===node;
    const next=right?links.findLastIndex(outgoing):links.findIndex(outgoing);
    network.add(pipes[next]);
    node=links[next][1];
  }
  const end=network.getPoint(1);
  const feed=new T.CubicBezierCurve3(origin,origin.clone().add(new T.Vector3(-3,-6,-2)),
    end.clone().add(new T.Vector3(-7,-10,-4)),end);
  function sample(t,out){
    if(t<enter){
      const u=clamp((t-capture)/(enter-capture),0,1);
      return feed.getPointAt(u*u*(2.7-1.7*u),out);
    }
    if(t<leave)return network.getPoint(1-(t-enter)/(leave-enter),out);
    const u=clamp((t-leave)/(arrive-leave),0,1);
    return gate.getPointAt(u+u*u*(1-u),out);
  }
  return {sample,network,feed};
}

export function signalRide(scene,fx,player,camera){
  const group=new T.Group();
  group.visible=false;scene.add(group);
  const overlay={transparent:true,depthTest:false,depthWrite:false,fog:false};
  const tail=new T.InstancedMesh(new T.SphereGeometry(1,16,12),new T.MeshBasicMaterial(overlay),15);
  tail.frustumCulled=false;tail.renderOrder=6;
  for(let i=0;i<tail.count;i++)tail.setColorAt(i,new T.Color().lerp(new T.Color(0x05eeff),i/tail.count));
  const halo=fx.glow(0,0,0,2.4,0x00faff,1);
  halo.material=halo.material.clone();halo.material.depthTest=false;halo.renderOrder=5;
  const ring=new T.Mesh(new T.RingGeometry(.94,1,48),new T.MeshBasicMaterial({...overlay,color:0x74ffff}));
  ring.renderOrder=7;
  const cable=new T.MeshBasicMaterial({color:0x17e4ff,transparent:true,opacity:.8,depthWrite:false});
  const tube=curve=>new T.Mesh(new T.TubeGeometry(curve,72,.063,8),cable);
  group.add(tail,halo,ring,tube(gate));
  const bead=new T.Object3D(),point=new T.Vector3(),eye=new T.Vector3(),focus=new T.Vector3();
  const chase=new T.Vector3(),startCamera=new T.PerspectiveCamera(),endCamera=new T.PerspectiveCamera();
  let route,inlet,t;

  function start(){
    startCamera.copy(camera);chase.copy(camera.position);
    const origin=player.position.clone();origin.y+=center;
    route=returnPath(origin);t=0;
    inlet=tube(route.feed);group.add(inlet);group.visible=true;
  }
  function stop(){
    if(!route)return;
    group.remove(inlet);inlet.geometry.dispose();route=null;
    group.visible=false;player.visible=true;player.scale.setScalar(1);
  }
  function update(dt){
    t+=dt;
    const size=smoothstep(t,.05,capture)*(1-smoothstep(t,arrive-.06,drop));
    const fall=8.5*Math.max(0,t-drop)**2;
    route.sample(t,point);
    player.position.copy(point);
    player.position.y-=center*(1-size)+Math.min(height,fall);
    player.scale.setScalar(1-size);player.visible=size<1;
    if(!player.visible)player.rotation.y=Math.PI-.28;
    const radius=.235*size;
    for(let i=0;i<tail.count;i++){
      route.sample(t-i*.015,bead.position);
      bead.scale.setScalar(radius*(1-i/tail.count)**1.4);
      bead.updateMatrix();tail.setMatrixAt(i,bead.matrix);
    }
    tail.instanceMatrix.needsUpdate=true;
    halo.position.copy(point);halo.scale.setScalar(size*(2.6+.24*Math.sin(26*t)));
    ring.position.copy(point);ring.scale.setScalar(size*(.34+.18*((t*3)%1)));
    ring.material.opacity=1-((t*3)%1);
    cable.opacity=.8*size;

    // Smooth over the bends with a chase camera, keeping the pulse on the pipe.
    const pan=smoothstep(t,leave-.95,arrive-.25);
    const angle=-1.98*(1-pan);
    eye.set(4.45*Math.sin(angle),2.8,4.45*Math.cos(angle)).add(point);
    const blend=smoothstep(t,0,.67);
    eye.lerp(startCamera.position,1-blend);
    chase.lerp(eye,1-Math.exp(-18*dt));
    camera.position.copy(chase);
    focus.copy(point);focus.y-=Math.min(height,fall);
    camera.lookAt(focus);
    camera.quaternion.slerp(startCamera.quaternion,1-blend);
    const land=smoothstep(t,arrive-.08,drop+.64);
    camera.position.lerp(endCamera.position,land);
    camera.quaternion.slerp(endCamera.quaternion,land);
    // Cut away nearby branches and roofs without clipping the moving signal.
    const near=Math.min(3.2,Math.max(.12,camera.position.distanceTo(focus)-1.4));
    if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix();}
    ring.quaternion.copy(camera.quaternion);
    return fall>=height;
  }
  return {start,stop,update,endCamera,get active(){return !!route}};
}
