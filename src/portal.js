import * as T from 'three';
import {paint,label,rng} from './art.js';
import {GATE as X} from './route.js';

export function portal(scene,fx){
  const Y=1.48,Z=-4.73,rand=rng(87),{soft,block,glow}=fx;
  const stone=[0x89626a,0x7b5a5a,0x997069,0xa67868,0x72525a,0x9c756e,0xb3866e];
  const dark=0x432e3b,gold=0xe89a36,brass=0xb4672c,light=0xffe999;
  function arc(r,width,z,d,n,colors,lit=false,fill=.986,start=-3,end=n/2+3){
    for(let i=start;i<end;i++){
      const a=(i+.5)*Math.PI*2/n;
      soft(X+r*Math.cos(a),Y+r*Math.sin(a),Z+z,width,2*r*Math.tan(Math.PI/n)*fill,d,colors[Math.floor(rand()*colors.length)],lit,a);
    }
  }
  arc(4.4,1.06,0,1.1,48,[dark],false,1.12);
  arc(4.65,.72,.03,1.22,48,stone);
  arc(5.04,.16,.08,1.25,48,[brass,gold]);
  arc(4.27,.16,.13,1.25,48,[gold,brass]);
  arc(4.02,.3,.1,1.15,64,[dark,0x3a3744]);
  arc(3.86,.074,.12,.31,64,[0x63ffff],true,1.03);
  arc(3.79,.048,.05,.15,64,[0xffffff],true,1.03);
  arc(3.68,.08,.02,.14,80,[0x13e8ff],true,.81);
  arc(3.59,.03,-.22,.08,64,[0xbbffff],true,1.04);
  for(let i=-2;i<=26;i++){
    const a=i*Math.PI/24, c=Math.cos(a),s=Math.sin(a);
    const tile=(r,w,h,d,z,color,lit=false)=>soft(X+c*r,Y+s*r,Z+z,w,h,d,color,lit,a);
    tile(4.62,.16,.16,.12,.65,brass);
    tile(4.62,.084,.084,.13,.67,light,true);
    tile(4.025,.15,i%3===0?.59:.09,.035,.694,i%3===0?0x2efaff:gold,i%3===0);
    if(i%4===0){
      tile(4.63,1.19,.65,1.53,0,stone[2]);
      tile(4.66,1.07,.53,.13,.77,brass);
      tile(4.66,.84,.4,.16,.8,dark);
      tile(4.66,.54,.12,.17,.81,0x59ffff,true);
    }
    if(i%2===0)glow(X+c*3.77,Y+s*3.77,Z+.77,2.3,0x00deff,.48);
  }
  // A segmented inner ring rotates independently of the masonry.
  const hoops=new T.Group();hoops.position.set(X,Y,Z+.5);scene.add(hoops);
  const segments=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xb8ffff}),80);
  const tmp=new T.Object3D();
  for(let i=0;i<80;i++){
    const a=i*Math.PI/40;tmp.rotation.z=a;tmp.position.set(3.705*Math.cos(a),3.705*Math.sin(a),0);
    tmp.scale.set(i%5?.055:.14,.032,.08);tmp.updateMatrix();segments.setMatrixAt(i,tmp.matrix);
  }
  hoops.add(segments);
  function plaque(x,y,w,h,art){
    const z=Z+.94;
    soft(x,y,z,w+.28,h+.28,.4,dark);
    soft(x,y,z+.15,w+.15,h+.15,.28,gold);
    soft(x,y,z+.27,w,h,.15,0x352034);
    for(let s of [-1,1])for(let v of [-1,1])soft(x+s*w*.5,y+v*h*.5,z+.32,.17,.17,.11,brass);
    label(scene,x,y,z+.36,w,h,art);
  }
  plaque(X,5.79,3.03,.97,paint(960,305,(c,w,h)=>{
    c.textAlign='center';c.fillStyle='#fffad9';c.shadowColor='#ff7a00';c.shadowBlur=30;
    c.font='bold 245px Georgia,serif'; c.textBaseline='middle';
    for(let i=0;i<3;i++) c.fillText('L L M',w/2,h*.55,745);
  }));
  glow(X,5.8,Z+1.34,3.6,0xff8523,.38);
  const chat=paint(320,300,c=>{
    c.strokeStyle=c.fillStyle='#c9ffff'; c.lineWidth=13;c.lineJoin='round';c.shadowColor='#00ffff';c.shadowBlur=17;
    c.beginPath();c.moveTo(79,64);c.lineTo(241,64);c.arcTo(268,64,268,92,26);c.lineTo(268,177);
    c.arcTo(268,204,240,204,26);c.lineTo(144,204);c.lineTo(91,247);c.lineTo(91,204);c.lineTo(80,204);
    c.arcTo(52,204,52,176,26);c.lineTo(52,91);c.arcTo(52,64,80,64,26);c.stroke();c.stroke();
    for(let x of [108,160,212]){c.beginPath();c.arc(x,133,12,0,7);c.fill()}
  });
  for(let sign of [-1,1]){
    const x=X+sign*4.44;
    plaque(X+sign*3.89,3.66,1.14,1.04,chat);
    glow(X+sign*3.89,3.68,Z+1.34,1.8,0x35fffb,.32);
    for(let [y,w,h,col] of [[.15,1.67,.3,dark],[.37,1.59,.16,brass],[.75,1.41,.65,stone[0]],[1.12,1.55,.14,gold],[1.34,1.32,.35,stone[3]],[1.58,1.43,.13,brass]]){
      soft(x,y,Z,w,h,w+.17,col);
    }
    block(x,.77,Z+.81,.76,.51,.048,dark);
    soft(x,.77,Z+.86,.28,.28,.1,light,true,Math.PI*.25);
    glow(x,.77,Z+1.02,1.6,0xff9013);
    fx.shadow(x,Z,3.7,3.9,.83);
  }
  return t=>{hoops.rotation.z=t*.14};
}
