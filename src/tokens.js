import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {paint} from './art.js';
import {lanes,parts} from './route.js';

export function tokens(scene,fx){
  const box=new RoundedBoxGeometry(1,1,1,2,.09);
  const glass=new T.MeshPhongMaterial({color:0x37e6ff,emissive:0x0097b9,shininess:75,specular:0xffffff});
  const plane=new T.PlaneGeometry();
  const particles=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0x90ffff}),44);
  const dummy=new T.Object3D();
  let burstAt=-2,center,launchTime=0,active=false,collected=0,items=[];
  particles.frustumCulled=false;particles.count=0;scene.add(particles);
  function spawn(text){
    for(let it of items){
      scene.remove(it.mesh);
      it.panel.material.map.dispose();
      it.panel.material.dispose();
    }
    let pieces=parts(text),goals=lanes(pieces.length),dist=0;
    active=false;collected=0;
    items=pieces.map((piece,i)=>{
      const str=Array.from(piece.trim());
      const short=str.length>11?str.slice(0,10).join('')+'…':str.join('');
      const width=Math.min(2.27,.38+Array.from(short).length*.19);
      const mesh=new T.Group();
      const body=new T.Mesh(box,glass);
      body.scale.set(width,.78,.17);mesh.add(body);
      const map=paint(Math.round(280*width),219,(c,w,h)=>{
        c.beginPath();c.roundRect(2,2,w-4,h-4,23);c.clip();
        const grad=c.createLinearGradient(0,0,0,h);
        grad.addColorStop(0,'#02c4ee');grad.addColorStop(.43,'#0074b4');grad.addColorStop(1,'#009fcd');
        c.fillStyle=grad;c.fillRect(0,0,w,h);
        c.lineWidth=10;c.strokeStyle='#caffff';c.shadowColor='#00faff';c.shadowBlur=32;c.stroke();c.stroke();
        c.fillStyle='white'; c.textAlign='center';c.textBaseline='middle';
        c.font='bold 112px sans-serif'; c.shadowColor='#034374';c.shadowBlur=14;
        c.fillText(short,w/2,h*.54,w*.82);
      });
      const panel=new T.Mesh(plane,new T.MeshBasicMaterial({map,alphaTest:.5}));
      panel.scale.set(width,.78,1);panel.position.z=.094;
      const back=panel.clone();back.position.z=-.094;back.rotation.y=Math.PI;
      mesh.add(panel,back);
      const glow=fx.glow(0,0,0,2.36,0x00ddff,.51);
      mesh.add(glow);scene.add(mesh);
      const start=new T.Vector3(-.12+dist*.85,2.68-dist*.105,-1.57-dist*.96);
      dist+=width+.26;
      const goal=goals[i];goal.y+=.93;
      return {mesh,start,panel,goal,done:false};
    });
  }
  function update(t,player,camera,onTake){
    items.forEach(({mesh,start,goal,done},i)=>{
      if(done)return;
      const f=active?T.MathUtils.smoothstep(t-launchTime-i*.065,0,1.17):0;
      mesh.position.copy(start).lerp(goal,f);
      mesh.position.y+=.05*Math.sin(t*1.5-i*.54)+Math.sin(Math.PI*f)*1.45;
      const angle=Math.atan2(camera.position.x-mesh.position.x,camera.position.z-mesh.position.z);
      mesh.rotation.y=.7*(1-f)+angle*f;
      mesh.scale.setScalar((1-i*.054)*(1-f)+f*.86);
      if(f===1&&player&&Math.abs(player.y+.6-goal.y)<1.1&&Math.hypot(player.x-goal.x,player.z-goal.z)<1.08){
        burstAt=t;center=mesh.position.clone();mesh.visible=false;items[i].done=true;
        onTake(++collected,items.length);
      }
    });
    const d=t-burstAt;
    if(d>.72){particles.count=0;return}
    particles.count=44;
    for(let i=0;i<44;i++){
      const radius=d*(1+i%7*.38);
      dummy.position.copy(center); dummy.position.x+=Math.cos(i*9.3)*radius;dummy.position.z+=Math.sin(i*9.3)*radius;
      dummy.position.y+=d*(i%11*.57)-d*d*5;
      dummy.rotation.set(t+i,d*6,i);dummy.scale.setScalar(.095*(1-d/.72));
      dummy.updateMatrix();particles.setMatrixAt(i,dummy.matrix);
    }
    particles.instanceMatrix.needsUpdate=true;
  }
  return {spawn,update,launch(t){launchTime=t;active=true},count:()=>items.length};
}
