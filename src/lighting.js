import * as T from 'three';
import {paint,rng} from './art.js';

// Baked streaks of reflected light across uneven paving, in one draw call.
export function paving(scene){
  const random=rng(321);
  const map=paint(2048,1536,(c,w,h)=>{
    c.fillStyle='#000';c.fillRect(0,0,w,h);
    c.globalCompositeOperation='lighter';
    function pool(x,z,width,depth,color,alpha){
      c.save();c.translate((x+10)*w/20,(4.5+z)*h/13.5);c.scale(width*w/20,depth*h/13.5);
      c.globalAlpha=alpha;
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,color);g.addColorStop(.48,color+'62');g.addColorStop(1,color+'00');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    }
    for(const [x,z,color] of [[-2,-2,'#ff991f'],[4.84,-2,'#ff9517'],[-3.8,.65,'#ff7812'],[4,1,'#ff9e31'],[-1.25,-2,'#1ce6ff'],[3.32,-2,'#0cd7ff'],[1.3,-3.4,'#5aa6ff']]){
      pool(x,z,1.35,5,color,.39);
      for(let i=0;i<150;i++){
        let dz=random()*6-1.7;
        pool(x*(.89-.057*dz)+(random()+random()-1)*.76,z+dz,.095+random()*.43,.012+.068*random(),color,random()*.87);
      }
    }
    for(let i=0;i<24000;i++){
      c.globalAlpha=random()*.15;c.fillStyle='#ffcba6';
      c.fillRect(w*random(),h*random(),1+random()*6,1+random()*2);
    }
  });
  const m=new T.Mesh(new T.PlaneGeometry(20,13.5),new T.MeshBasicMaterial({map,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:.63}));
  m.position.set(0,.002,2.25);m.rotation.x=-Math.PI/2;
  scene.add(m);
}

// A low-resolution highlight buffer keeps small stained-glass lights luminous.
export function lightPass(renderer){
  const target=new T.WebGLRenderTarget(1,1,{samples:4,colorSpace:T.SRGBColorSpace});
  const mist=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;
  const size=new T.Vector2();
  function pass(code){
    return new T.ShaderMaterial({
      uniforms:{image:{value:target.texture},haze:{value:mist.texture},size:{value:size}},
      vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`varying vec2 p;uniform sampler2D image,haze;uniform vec2 size;
      void main(){
        ${code}
      }`,
      depthTest:false,depthWrite:false
    });
  }
  const bright=pass(`
    vec3 col=vec3(0.);
    for(int i=-3;i<=3;i++)for(int j=-3;j<=3;j++){
      vec2 d=vec2(float(i),float(j));
      vec3 sampleCol=texture2D(image,p+d*3.6/size).rgb;
      float peak=max(sampleCol.r,max(sampleCol.g,sampleCol.b));
      col+=smoothstep(.73,1.,peak)*sampleCol*max(0.,1.-length(d)*.23);
    }
    gl_FragColor=vec4(col/21.,1.);`);
  const finish=pass(`
    vec3 col=texture2D(image,p).rgb;
    vec3 glow=texture2D(haze,p).rgb;
    col+=.32*glow*(1.-col);
    col*=1.08-.5*dot(p-.5,p-.5);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  `);
  return (scene,view)=>{
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x,size.y);
    mist.setSize(Math.ceil(size.x/7),Math.ceil(size.y/7));
    renderer.setRenderTarget(target);renderer.render(scene,view);
    quad.material=bright;renderer.setRenderTarget(mist);renderer.render(quad,camera);
    quad.material=finish;renderer.setRenderTarget(null);renderer.render(quad,camera);
  };
}
