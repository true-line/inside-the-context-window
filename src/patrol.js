import * as T from 'three';
import {circuit} from './circuit.js';
import {createSaboteur} from './saboteur.js';

export function createPatrol(scene){
  const drone=createSaboteur(),p=new T.Vector3(),aim=new T.Vector3();
  const ring=new T.Mesh(new T.RingGeometry(1.17,1.33,48),new T.MeshBasicMaterial({side:T.DoubleSide}));
  ring.rotation.x=-Math.PI/2;
  scene.add(drone.root,ring);
  drone.root.visible=ring.visible=false;
  return (time,dt,round)=>{
    drone.root.visible=ring.visible=!!round&&!round.done;
    if(!drone.root.visible)return;
    const start=circuit[round.from],end=circuit[round.target];
    const u=T.MathUtils.smoothstep(round.age,0,1.55);
    p.copy(start).lerp(end,u);
    p.x+=.6*Math.sin(Math.PI*u);p.y+=.65+1.45*Math.sin(Math.PI*u);
    drone.root.position.copy(p);
    drone.root.rotation.y=-.2+.31*Math.sin(time*2);
    drone.animate(time,dt,round.blocked);
    ring.position.copy(end);ring.position.y+=.06;
    ring.material.color.setHex(round.blocked?0xff1554:0xffb13e);
    ring.scale.setScalar(1+.038*Math.sin(time*8));
    return aim.set(p.x,p.y+1.9,p.z);
  };
}
