import * as T from 'three';
import {rng} from './art.js';

// The two farthest curves pass behind the towers. Keep the foreground open for
// the rail, side paths, and jumping platforms running north from the station.
const neurons=[
  [-.8,14.1,-57,1.22],[30,13.8,-80,1.49],[-17,27,-56,1.82],
  [35,16,-43,1.78],[-32,9,-19,2.1],[34,-3,-24,1.65],
  [-24,-9,-38,1.66],[14,34,-88,2.28],[2,6,-99,1.3],
  [-18,12,31,1.62],[16,17,34,2.27],[39,10,12,1.83],[-20,-7,-86,1.65]
];
// Endpoints and control points for the long connections.
const cables=[
  [2,0,[-10,19,-65],[-12,14,-53]],
  [0,7,[6,16,-74],[-3,36,-88]],
  [7,1,[27,27,-92],[23,18,-83]],
  [1,3,[36,12,-61],[25,21,-56]],
  [3,5,[39,7,-35],[31,11,-34]],
  [4,2,[-40,15,-42],[-25,13,-52]],
  [6,4,[-14,-3,-23],[-32,-4,-17]],
  [8,0,[3,5,-83],[-6,5,-78]],
  [1,8,[17,6,-97],[11,11,-105]],
  [5,11,[37,3,-9],[28,6,1]],
  [11,10,[34,17,27],[31,14,36]],
  [10,9,[6,17,23],[-6,7,32]],
  [9,4,[-37,12,18],[-23,7,-7]],
  [12,6,[-27,-12,-57],[-21,4,-54]],
  [8,12,[-3,-5,-94],[-18,4,-96]]
];

export function createWeb(scene,fx) {
  const random=rng(17351);
  const time={value:0}, power={value:0};
  const pos=[], normals=[], info=[], indices=[];
  const point=(i)=>new T.Vector3(...neurons[i]);
  const tau=Math.PI*2;

  // Parallel-transport the cross-section along each strand, avoiding sudden
  // flips at bends. The third attribute selects copper branches or blue fibers.
  function tube(points,radius,kind) {
    const sides=kind?6:5;
    const n=new T.Vector3(0,0,1), b=new T.Vector3(), v=new T.Vector3(), tangent=new T.Vector3();
    const phase=random();
    let distance=0;
    for(let j=0;j<points.length;j++) {
      const p=points[j], u=j/(points.length-1);
      if(j)distance+=p.distanceTo(points[j-1]);
      tangent.subVectors(points[Math.min(j+1,points.length-1)],points[Math.max(j-1,0)]).normalize();
      if(Math.abs(tangent.dot(n))>.995)n.set(1,0,0);
      b.crossVectors(tangent,n).normalize();
      n.crossVectors(b,tangent).normalize();
      const r=kind ? radius : radius*(.039+.43*(1-u)+.53*Math.pow(1-u,6));
      const start=pos.length/3;
      for(let k=0;k<sides;k++){
        const a=tau*k/sides;
        v.copy(n).multiplyScalar(Math.cos(a)).addScaledVector(b,Math.sin(a));
        normals.push(v.x,v.y,v.z);
        pos.push(p.x+v.x*r,p.y+v.y*r,p.z+v.z*r);
        info.push(distance,phase,kind);
        if(j){
          const q=start+k, next=start+(k+1)%sides;
          indices.push(q-sides,next-sides,q,next-sides,next,q);
        }
      }
    }
  }

  function dendrite(base,angle,span,width,branch) {
    const points=[base], steps=branch?5:9;
    let heading=angle;
    const tilt=(random()-.5)*1.6;
    for(let i=0;i<steps;i++){
      heading+=(random()-.5)*.77;
      const delta=new T.Vector3(Math.cos(heading),Math.sin(heading),tilt+random()*.42-.21);
      points.push(points[i].clone().addScaledVector(delta,span/steps));
      if(!branch && (i===3 || i===6)){
        const sign=i===3?-1:1;
        dendrite(points[i+1],heading+sign*(.49+random()*.53),
          span*(.18+random()*.32),width*(i===3?.29:.18),true);
      }
    }
    tube(points,width,0);
  }
  neurons.forEach((node,i)=>{
    const center=point(i), size=node[3];
    for(let k=0;k<9;k++) {
      const a=tau*(k+random()*.47)/9;
      const base=center.clone().add(new T.Vector3(.58*size*Math.cos(a),.58*size*Math.sin(a),0));
      dendrite(base,a,(3.35+random()*3.4)*size,.38*size,false);
    }
  });
  for(const [i,j,c1,c2] of cables) {
    const path=new T.CubicBezierCurve3(point(i),new T.Vector3(...c1),new T.Vector3(...c2),point(j));
    const points=path.getPoints(42);
    tube(points,.107,1);
    for(const sign of [-1,1]) {
      const curve=points.map((p,k)=>{
        const a=k*.34+sign;
        const d=.27+.15*Math.sin(k*.24);
        return p.clone().addScaledVector(new T.Vector3(Math.cos(a),Math.sin(a),Math.cos(a+.9)),sign*d);
      });
      tube(curve,.038,2);
    }
  }

  const geometry=new T.BufferGeometry();
  for(const [attr,array] of [['position',pos],['normal',normals],['fiber',info]]){
    geometry.setAttribute(attr,new T.Float32BufferAttribute(array,3));
  }
  geometry.setIndex(indices);
  const lines=new T.ShaderMaterial({
    uniforms:{time,power},
    vertexShader:`
      attribute vec3 fiber;
      varying vec3 data;
      varying vec3 surface;
      varying vec3 eye;
      void main(){
        data=fiber;
        surface=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float time,power;
      varying vec3 data,surface,eye;
      void main(){
        float facing=abs(dot(normalize(surface),normalize(eye)));
        float isBlue=step(.5,data.z);
        float period=mix(.16,.041,isBlue);
        float phase=data.x*period+data.y-time*.49;
        float pulse=pow(max(0.,cos(phase*6.283185)),64.);
        float spark=pow(max(0.,sin(phase*12.56637)),24.)*power;
        vec3 warm=mix(vec3(.84,.14,.028),vec3(1.,.57,.17),facing*facing);
        vec3 cool=mix(vec3(.012,.3,1.),vec3(.08,.88,1.),facing*facing);
        vec3 color=mix(warm,cool,isBlue);
        color*=1.-step(1.5,data.z)*.31;
        color+=vec3(.72,.74,.56)*(pulse+.65*spark);
        float air=smoothstep(45.,126.,length(eye))*.51;
        gl_FragColor=vec4(mix(color,vec3(.032,.11,.51),air),1.);
        #include <colorspace_fragment>
      }`
  });
  scene.add(new T.Mesh(geometry,lines));

  const amber=cellMaterial(time,power);
  const cells=new T.InstancedMesh(new T.IcosahedronGeometry(1,4),amber,neurons.length);
  neurons.forEach(([x,y,z,r],i)=>{
    cells.setMatrixAt(i,new T.Matrix4().makeScale(r,r,r).setPosition(x,y,z));
  });
  scene.add(cells);

  const halos=new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{time,power},
    vertexShader:`
      uniform float time,power;
      varying vec2 local;
      varying float strength;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix[3];
        p.xy+=position.xy*instanceMatrix[0].x;
        local=position.xy*2.;
        strength=(.74+.19*sin(time*2.7+instanceMatrix[3].x))*(1.+power*.65);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 local;
      varying float strength;
      void main(){
        float light=pow(max(0.,1.-length(local)),4.)*strength;
        gl_FragColor=vec4(1.,.40,.045,light);
        #include <colorspace_fragment>
      }`
  });
  const blooms=new T.InstancedMesh(new T.PlaneGeometry(),halos,neurons.length);
  neurons.forEach(([x,y,z,r],i)=>{
    blooms.setMatrixAt(i,new T.Matrix4().makeScale(9*r,9*r,9*r).setPosition(x,y,z));
  });
  scene.add(blooms);
  return (t,activity=0)=>{time.value=t;power.value=activity};
}

export function cellMaterial(time,power){
  return new T.ShaderMaterial({
    uniforms:{time,power},
    vertexShader:`
      uniform float time,power;
      varying float energy,facet;
      varying vec3 normalV,eye;
      void main(){
        energy=.5+.5*sin(time*2.7+instanceMatrix[3].x);
        facet=fract(dot(normal,vec3(41.3,91.7,327.8)));
        float radius=.96+.058*facet+.051*energy*power;
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position*radius,1.);
        eye=-p.xyz;
        normalV=normalMatrix*normal;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float power;
      varying float energy,facet;
      varying vec3 normalV,eye;
      void main(){
        float h=abs(dot(normalize(normalV),normalize(eye)));
        float core=pow(h,4.);
        vec3 c=mix(vec3(1.,.24,.024),vec3(1.,.93,.36),core);
        c+=vec3(.53,.49,.12)*step(.69,facet);
        c+=vec3(.58,.48,.19)*pow(1.-h,3.);
        c+=energy*(.14+.39*power)*vec3(1.,.85,.63);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
}
