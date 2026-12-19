import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {sin,cos,PI}=Math;
const graphite=0x252538, steel=0x535470, ivory=0xfff5de, ink=0x09071b;
const mint=0x4affca, red=0xff1149, hot=0xffdcde;
const point=(...xyz)=>new T.Vector3(...xyz);

export function createSaboteur(){
  const root=new T.Group();
  const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.21});
  const light=new T.MeshBasicMaterial({vertexColors:true});
  // Each movable part batches its enamel and luminous details separately.
  function part(parent,x=0,y=0,z=0){
    const node=new T.Group(), pieces=[[],[]];
    node.position.set(x,y,z);parent.add(node);
    function add(geo,color){
      if(geo.index)geo=geo.toNonIndexed();
      geo.deleteAttribute('uv');
      const rgb=new T.Color(color), colors=new Float32Array(geo.attributes.position.count*3);
      for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
      geo.setAttribute('color',new T.BufferAttribute(colors,3));
      pieces[Number(color===mint||color===red||color===hot)].push(geo);
    }
    function box(color,x,y,z,w,h,d,r=.02,tilt=0,sweep=0){
      add(new RoundedBoxGeometry(w,h,d,1,r).rotateX(sweep).rotateZ(tilt).translate(x,y,z),color);
    }
    function shaft(color,a,b,r,tip=r){
      const p=point(...a),q=point(...b),v=q.clone().sub(p);
      const g=new T.CylinderGeometry(tip,r,v.length(),12);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(point(0,1,0),v.normalize()));
      add(g.translate(...p.lerp(q,.5).toArray()),color);
    }
    function finish(){
      pieces.forEach((group,i)=>{
        if(group.length)node.add(new T.Mesh(mergeGeometries(group),i?light:enamel));
      });
      return node;
    }
    return {node,box,shaft,finish};
  }

  const body=part(root), mask=part(body.node,0,1.01,0);
  const jets=part(body.node,0,.385,-.242), claws=[];
  // A dark glass face sits proud of the porcelain shell.
  mask.box(ivory,0,0,0,.974,.64,.682,.2);
  mask.box(graphite,0,0,.258,.965,.57,.328,.141);
  mask.box(ink,0,-.003,.344,.894,.481,.214,.099);
  mask.box(graphite,0,.304,-.026,.49,.073,.41,.036);
  for(let i=-1;i<=1;i++)mask.box(mint,i*.09,.342,.044,.044,.009,.14);
  for(const s of [-1,1]){
    mask.box(red,s*.205,.043,.453,.297,.103,.029,.014,s*.34);
    mask.box(hot,s*.196,.043,.47,.163,.023,.008,.004,s*.34);
    mask.box(red,s*.365,.136,.444,.055,.021,.02,.008,s*.34);
    // Swept aerials, side bearings and luminous ear vents.
    mask.box(graphite,s*.407,.275,-.149,.126,.472,.176,.034,-s*.48,-.53);
    mask.box(mint,s*.485,.409,-.24,.132,.053,.18,.02,-s*.48,-.53);
    const hub=(color,x0,x1,r)=>mask.shaft(color,[s*x0,0,0],[s*x1,0,0],r);
    hub(graphite,.456,.515,.208);
    hub(mint,.515,.535,.17);
    hub(steel,.535,.563,.145);
    hub(ink,.563,.571,.114);
    hub(red,.571,.583,.064);
    mask.box(ivory,s*.31,-.01,-.307,.244,.4,.127,.062,s*.12);
    for(let j=-1;j<=1;j++)mask.box(graphite,s*.313,j*.075,-.376,.132,.037,.024,.01,s*.12);
  }
  // A lopsided mint grin with one missing pixel.
  for(let i=-3;i<=3;i++)if(i!==1)mask.box(mint,i*.048,-.133+.005*i*i+.004*i,.453,.04,.029,.012,.005,i*.17);
  // Rear turbine with a bright, rotating hot core.
  const turbine=part(mask.node,0,0,-.39);
  mask.shaft(graphite,[0,0,-.287],[0,0,-.382],.26,.226);
  mask.shaft(mint,[0,0,-.382],[0,0,-.394],.209);
  mask.shaft(ink,[0,0,-.394],[0,0,-.398],.179);
  for(let j=0;j<8;j++){
    const a=j*PI/4;
    turbine.box(steel,.123*cos(a),.123*sin(a),-.017,.079,.042,.024,.01,a+.42);
  }
  turbine.shaft(red,[0,0,-.012],[0,0,-.037],.072);
  turbine.box(hot,0,0,-.04,.023,.091,.015);
  const rotor=turbine.finish(),head=mask.finish();

  // Concentric emitter beneath the chassis, flanked by two hover engines.
  const collar=(color,y,h,r,R=r)=>body.shaft(color,[0,y,0],[0,y+h,0],r,R);
  collar(graphite,.39,.338,.234,.383);
  collar(ivory,.456,.121,.294,.339);
  collar(mint,.61,.036,.353);
  collar(steel,.32,.1,.178,.24);
  collar(ink,.256,.069,.165);
  collar(red,.23,.032,.124);
  for(const s of [-1,1]){
    const x=s*.26;
    body.shaft(graphite,[x,.395,-.242],[x,.667,-.242],.105,.117);
    body.shaft(ivory,[x,.462,-.242],[x,.635,-.242],.112);
    body.shaft(mint,[x,.385,-.242],[x,.411,-.242],.093);
    jets.shaft(mint,[x,0,0],[x,-.288,-.058],.074,.002);
    jets.shaft(hot,[x,0,-.035],[x,-.184,-.082],.048,.003);
    body.shaft(steel,[s*.267,.642,0],[s*.548,.548,0],.102,.082);
    const arm=part(body.node,s*.528,.549,0);
    arm.shaft(graphite,[0,0,-.137],[0,0,.137],.124);
    for(const f of [-1,1]){
      arm.shaft(mint,[0,0,f*.134],[0,0,f*.145],.078);
      arm.shaft(ink,[0,0,f*.145],[0,0,f*.156],.046);
      // A split pair of tapered magnetic cutters reaches under each elbow.
      const heel=[s*.07,-.299,f*.111], bend=[-s*.067,-.457,f*.159];
      arm.shaft(graphite,[0,0,f*.065],heel,.068);
      arm.box(ivory,s*.04,-.189,f*.105,.157,.24,.128,.043,s*.23);
      arm.shaft(graphite,[s*.07,-.299,f*.044],[s*.07,-.299,f*.181],.081);
      arm.shaft(ivory,[s*.07,-.299,f*.181],[s*.07,-.299,f*.19],.043);
      arm.shaft(steel,heel,bend,.081,.059);
      arm.shaft(red,bend,[-s*.254,-.503,f*.127],.059,.009);
    }
    arm.box(ink,s*.128,-.189,0,.03,.151,.203,.012,s*.23);
    arm.box(red,s*.149,-.19,0,.024,.049,.158,.009,s*.23);
    claws.push({s,arm:arm.finish()});
  }
  const hull=body.finish(),exhaust=jets.finish();

  // Anchor the discharge to the pad, stretching only the column as the drone bobs.
  const ray=part(root);
  ray.shaft(hot,[0,0,0],[0,1,0],.031,.045);
  for(let j=0;j<4;j++){
    const a=j*PI/2;
    ray.shaft(red,[.051*sin(a),.003,.051*cos(a)],[.087*sin(a+1),1,.087*cos(a+1)],.018,.026);
  }
  const beam=ray.finish();
  const halo=new T.Mesh(new T.CylinderGeometry(.118,.087,1,16),
    new T.MeshBasicMaterial({color:red,transparent:true,opacity:.43,depthWrite:false}));
  halo.position.y=.5;beam.add(halo);
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),16);
  sparks.boundingSphere=new T.Sphere(point(0,.2,0),.67);
  sparks.boundingBox=new T.Box3(point(-.57,0,-.57),point(.57,.35,.57));
  for(let i=0;i<sparks.count;i++)sparks.setColorAt(i,new T.Color(i%3?red:hot));
  root.add(sparks);
  const spark=new T.Object3D();
  let grip=0;
  function animate(t,dt,jamming=false){
    grip=T.MathUtils.damp(grip,jamming?1:0,11,dt);
    hull.position.y=.071+.057*sin(t*3.2)-.042*grip;
    head.rotation.set(.055+.22*grip,.214*sin(t*1.9)*(1-grip),.07*sin(2.5*t));
    rotor.rotation.z+=dt*(2+grip*12);
    exhaust.scale.y=.93+.12*sin(t*35)+.055*cos(t*23);
    for(const {s,arm} of claws){
      arm.rotation.z=s*(.19+.094*sin(t*4+s)-.566*grip);
    }
    beam.visible=sparks.visible=jamming;
    beam.position.y=sparks.position.y=jamming?-.65:0;
    if(!jamming){beam.scale.y=0;return;}
    beam.scale.y=.902+hull.position.y;
    beam.rotation.y=t*9;
    halo.material.opacity=.42+.16*sin(t*42);
    for(let i=0;i<sparks.count;i++){
      const a=i*2.4,p=(t*2.5+i*.618)%1;
      spark.position.set(.53*p*cos(a),.054+.99*p*(1-p),.53*p*sin(a));
      spark.scale.setScalar(.039*(1-p));
      spark.updateMatrix();
      sparks.setMatrixAt(i,spark.matrix);
    }
    sparks.instanceMatrix.needsUpdate=true;
  }
  animate(0,0);
  return {root,animate};
}
