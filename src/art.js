import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function paint(w,h,draw){
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  draw(c.getContext('2d'),w,h);
  const texture=new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace; texture.anisotropy=4;
  return texture;
}
// Repaint only the fixed signs that contain UI text, never player content.
export function signTexture(w,h,draw){
  const map=paint(w,h,draw);
  const repaint=()=>{
    const surface=map.image;
    surface.width=w;
    draw(surface.getContext('2d'),w,h);
    map.needsUpdate=true;
  };
  if(typeof window!=='undefined'){
    window.addEventListener('languagechange',repaint);
    map.addEventListener('dispose',()=>window.removeEventListener('languagechange',repaint));
  }
  return map;
}
export function label(scene,x,y,z,w,h,texture,angle=0){
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
  mesh.position.set(x,y,z); mesh.rotation.y=angle; scene.add(mesh);
  return mesh;
}
export function rng(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
export function effects(scene){
  const halo=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [s,a] of [[0,1],[.1,.78],[.24,.41],[.5,.14],[.8,.022],[1,0]]) g.addColorStop(s,'rgba(255,255,255,'+a+')');
    c.fillStyle=g; c.fillRect(0,0,128,128);
  });
  const sprites=new Map();
  function glow(x,y,z,size,color,opacity=.6) {
    const key=color+':'+opacity;
    if(!sprites.has(key)) sprites.set(key,new T.SpriteMaterial({map:halo,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
    const sprite=new T.Sprite(sprites.get(key)); sprite.position.set(x,y,z); sprite.scale.setScalar(size); sprite.renderOrder=1;
    scene.add(sprite); return sprite;
  }
  const shadowTex=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#10061b');g.addColorStop(.38,'#120627b0');g.addColorStop(1,'#11062900');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  function shadow(x,z,w,d,opacity=.7,y=.014){
    const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,opacity}));
    m.position.set(x,y,z); m.rotation.x=-Math.PI/2; scene.add(m); return m;
  }
  const batches=new Map(), transform=new T.Object3D();
  function instance(geometry,x,y,z,w,h,d,color,lit=false,rz=0,ry=0,rx=0){
    if(!batches.has(geometry)) batches.set(geometry,[[],[]]);
    transform.position.set(x,y,z); transform.scale.set(w,h,d); transform.rotation.set(rx,ry,rz,'YXZ');
    transform.updateMatrix(); batches.get(geometry)[+!!lit].push([transform.matrix.clone(),color]);
  }
  const cube=new T.BoxGeometry(), bevel=new RoundedBoxGeometry(1,1,1,1,.055);
  const block=(...args)=>instance(cube,...args);
  const soft=(...args)=>instance(bevel,...args);
  function flush(){
    for(const [geometry,pair] of batches) pair.forEach((rows,lit)=>{
      if(!rows.length)return;
      const mat=lit?new T.MeshBasicMaterial():new T.MeshPhongMaterial({specular:0x302335,shininess:25});
      const m=new T.InstancedMesh(geometry,mat,rows.length);
      rows.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,new T.Color(color))});
      m.receiveShadow=true; m.castShadow=!lit; scene.add(m);
    });
    batches.clear();
  }
  return {block,soft,instance,glow,shadow,flush};
}
