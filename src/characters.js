import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const {sin,cos,PI} = Math
const tau = 2 * PI
const pearl = 0xfff7f5, rubber = 0x282036, navy = 0x1a1d38, aqua = 0x36faff
const brass = 0xf09a27, gold = 0xffce51, copper = 0xc54e0e
const ivory = 0xffefd6, skin = 0xffae79, chestnut = 0x831f0e, auburn = 0xb03511
const primary=solo=>({solo,slot:'primary'})
const trim=solo=>({solo,slot:'trim'})
const glow=solo=>({solo,slot:'glow'})
const vec = (x,y,z)=>new T.Vector3(x,y,z)
const joint = (parent,x=0,y=0,z=0)=>{
  const node = new T.Group()
  node.position.set(x,y,z)
  parent.add(node)
  return node
}

// Build in each bone's local space and combine its rigid parts by finish.
function workshop() {
  const satin = new T.MeshStandardMaterial({vertexColors:true, roughness:0.53, side:T.DoubleSide})
  const enamel = new T.MeshStandardMaterial({vertexColors:true, roughness:0.29, metalness:0.22, side:T.DoubleSide})
  const lit = new T.MeshBasicMaterial({vertexColors:true})
  const batches = new Map()
  const panels = new Map()
  let currentTeam=null
  const add = (parent,geo,color,finish=satin)=>{
    let parts = batches.get(parent)
    if(!parts) batches.set(parent,parts = new Map())
    if(!parts.has(finish)) parts.set(finish,[])
    if(geo.index) geo = geo.toNonIndexed()
    geo.deleteAttribute('uv')
    if(color.slot)geo.userData.uniform=color
    const tint = new T.Color(color.solo??color)
    const colors = new Float32Array(geo.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3) tint.toArray(colors,i)
    geo.setAttribute('color', new T.BufferAttribute(colors,3))
    parts.get(finish).push(geo)
  }
  function finish() {
    for (const [parent,parts] of batches) for(const [material,geos] of parts) {
      const mesh = new T.Mesh(mergeGeometries(geos),material)
      // Preserve the color ranges of the suit parts inside each merged batch.
      // Role accessories and the princess share materials but have no ranges.
      let start=0
      const ranges=[]
      for(const g of geos){
        const end=start+g.attributes.color.count
        if(g.userData.uniform)ranges.push({start,end,...g.userData.uniform})
        start=end
      }
      if(ranges.length)panels.set(mesh.geometry.attributes.color,ranges)
      mesh.castShadow = !material.isMeshBasicMaterial
      parent.add(mesh)
    }
    batches.clear()
  }
  function setTeam(palette){
    const key=palette?[palette.primary,palette.trim,palette.glow].join('/'):null
    if(key===currentTeam)return
    currentTeam=key
    const tint=new T.Color()
    for(const [colors,ranges] of panels){
      for(const {start,end,slot,solo} of ranges){
        tint.set(palette?.[slot]??solo)
        for(let i=start;i<end;i++)tint.toArray(colors.array,3*i)
      }
      colors.needsUpdate=true
    }
  }
  function ball(node,color,x,y,z,rx,ry=rx,rz=rx,finish,tilt=0,n=10){
    add(node,new T.SphereGeometry(1,n,Math.max(6,n*0.65|0)).scale(rx,ry,rz).rotateZ(tilt).translate(x,y,z),color,finish)
  }
  function box(node,color,x,y,z,w,h,d,r=0.01,finish,tilt=0) {
    add(node,new RoundedBoxGeometry(w,h,d,1,r).rotateZ(tilt).translate(x,y,z),color,finish)
  }
  function rod(node,color,a,b,r1,r2=r1,finish,n=12) {
    const p = vec(...a), q = vec(...b), d = q.clone().sub(p)
    const geo = new T.CylinderGeometry(r2,r1,d.length(),n)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),d.normalize()))
    add(node,geo.translate(...p.lerp(q,0.5).toArray()),color,finish)
  }
  function line(node,color,points,r,finish){
    const curve = new T.CatmullRomCurve3(points.map(p=>vec(...p)))
    add(node,new T.TubeGeometry(curve,points.length*3,r,6),color,finish)
  }
  return {add,ball,box,rod,line,enamel,lit,finish,setTeam}
}

function jetpack(body,{ball,rod,box,enamel,lit}) {
  // The tanks share the body batches. Both plumes pulse together at the nozzle.
  const plume=joint(body,0,-.059,-.224)
  const fringe=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.46,depthWrite:false})
  for(const s of [-1,1]){
    const x=.202*s
    const ring=(low,high,bottom,top,color,finish=enamel)=>
      rod(body,color,[x,low,-.224],[x,high,-.224],bottom,top,finish)
    ring(.047,.224,.058,.058,primary(pearl))
    ball(body,primary(0xff7711),x,.23,-.224,.059,.056,.059,enamel)
    ring(.202,.23,.061,.061,trim(brass))
    ring(.171,.202,.059,.059,navy)
    ring(.18,.191,.06,.06,glow(aqua),lit)
    box(body,trim(0xf9690e),x,.115,-.279,.033,.079,.015,.007,enamel)
    ring(.017,.055,.054,.062,trim(0xff7711))
    ring(-.037,.017,.067,.038,navy)
    ring(-.054,-.034,.068,.068,trim(brass))
    ring(-.063,-.054,.059,.061,glow(aqua),lit)
    const mouth=[x,0,0]
    rod(plume,0xf7ffff,mouth,[x+s*.041,-.46,-.052],.052,.004,lit)
    rod(plume,glow(0x06f6ff),mouth,[x+s*.075,-.72,-.087],.077,.001,fringe)
  }
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),22)
  sparks.boundingSphere=new T.Sphere(vec(0,-.47,0),.8)
  const spark=new T.Object3D()
  for(let i=0;i<sparks.count;i++)sparks.setColorAt(i,new T.Color([aqua,0xff9919,0xffffff,aqua][i%4]))
  plume.add(sparks)
  plume.visible=false
  plume.scale.y=0
  return (t,active)=>{
    plume.visible=active
    plume.scale.y=active ? 1+.09*sin(t*34)+.05*sin(t*55) : 0
    if(!active)return
    for(let i=0;i<sparks.count;i++){
      const p=(t*2.8+i*.618)%1, a=i*2.4, s=i%2?1:-1
      const r=.052+p*.093, size=.019*(1-p*p)
      spark.position.set(s*(.202+.09*p)+cos(a)*r,-.91*p,-.1*p+sin(a)*r)
      spark.scale.set(size,size*2.4,size)
      spark.rotation.z=s*.12+cos(a)*.15
      spark.updateMatrix()
      sparks.setMatrixAt(i,spark.matrix)
    }
    sparks.instanceMatrix.needsUpdate=true
  }
}

const roleColors={scout:0x44fff4,healer:0x69f5a4,tank:0xffb444,engineer:0xbb97ff}

// One lit batch covers both status displays. The helmet mount follows head motion.
function equipment(kit,body,helmet){
  const {box,rod,add,lit,enamel}=kit
  let role=null,mount,display
  function setRole(next){
    if(typeof next!=='string'||!Object.hasOwn(roleColors,next))next=null
    if(next===role)return
    if(role){
      for(const group of [mount,display]){
        group.removeFromParent()
        for(const mesh of group.children)mesh.geometry.dispose()
      }
      mount=display=null
    }
    role=next
    if(!role)return
    const color=roleColors[role]
    mount=joint(helmet)
    display=joint(body)
    for(const s of [-1,1]){
      const z=s>0?.147:-.315
      add(display,new T.BoxGeometry(.143,.136,.013).translate(0,.15,z),navy,lit)
      const mark=(x,y,w,h,a=0)=>add(display,
        new T.BoxGeometry(w,h,.006).rotateZ(a).translate(x,y+.15,z+s*.01),color,lit)
      if(role==='healer'){
        mark(0,0,.102,.032);mark(0,0,.032,.102)
      }else if(role==='engineer'){
        mark(0,0,.072,.072,PI/4)
      }else{
        for(const side of [-1,1]){
          if(role==='tank'){
            mark(side*.035,.012,.024,.066)
            mark(side*.019,-.029,.024,.058,side*-1)
          }else{
            for(const y of [-.021,.021])mark(side*.022,y,.055,.021,-side*.49)
          }
        }
        if(role==='tank')mark(0,.035,.092,.021)
      }
    }
    if(role==='healer'){
      // A hovering medical beacon with a cross facing either approach.
      add(mount,new T.TorusGeometry(.205,.014,6,28).rotateX(PI/2),color,lit)
      box(mount,navy,0,0,0,.132,.119,.032,.014,enamel)
      add(mount,new T.BoxGeometry(.102,.033,.044),color,lit)
      add(mount,new T.BoxGeometry(.033,.102,.044),color,lit)
    }else if(role==='engineer'){
      // The inspection wheel rotates between the two antennae.
      rod(mount,navy,[0,0,-.022],[0,0,.022],.071,.071,enamel)
      for(let i=0;i<8;i++){
        const a=i*PI/4
        add(mount,new T.BoxGeometry(.036,.04,.045).translate(0,.076,0).rotateZ(-a),color,lit)
      }
      rod(mount,color,[0,0,-.026],[0,0,.026],.059,.059,lit)
      rod(mount,navy,[0,0,-.03],[0,0,.03],.029,.029,enamel,6)
    }else for(const s of [-1,1]){
      if(role==='scout'){
        for(const y of [.003,.071]){
          box(mount,navy,s*.277,y,0,.054,.179,.056,.018,enamel,-s*.7)
          box(mount,color,s*.283,y+.01,0,.027,.14,.065,.011,lit,-s*.7)
        }
      }else{
        box(mount,navy,s*.222,0,0,.132,.252,.245,.047,enamel,s*.12)
        box(mount,color,s*.229,.016,0,.119,.124,.257,.033,lit,s*.12)
        box(mount,navy,s*.273,.016,0,.045,.092,.157,.017,enamel,s*.12)
      }
    }
    kit.finish()
    update(0)
  }
  function update(t){
    if(role==='healer')mount.position.y=.282+.012*sin(3*t)
    if(role==='engineer'){mount.position.set(0,.302,.006);mount.rotation.z=t*1.72}
    if(role==='scout')mount.rotation.x=.16*sin(4*t)
    if(role==='tank')mount.position.y=.009*sin(3*t)
  }
  return {setRole,update}
}

function courier(kit) {
  const {ball,box,rod,line,enamel,lit}=kit
  const player = new T.Group()
  const body = joint(player,0,0.325)
  const helmet = joint(body,0,0.455)
  const limbs = []
  ball(body,primary(pearl),0,.127,0,.151,.183,.126)
  rod(body,navy,[0,.221,0],[0,.268,0],.148,.129,enamel,24)
  rod(body,trim(brass),[0,.23,0],[0,.245,0],.146,.146,enamel,24)
  rod(body,rubber,[0,.052,0],[0,.078,0],.146,.148)
  box(body,trim(brass),0,.064,.137,.065,.035,.018,.008,enamel)
  box(body,navy,0,.156,.123,.116,.064,.015)
  box(body,glow(aqua),-.018,.159,.134,.048,.012,.004,.002,lit)
  ball(body,glow(0xff8839),.03,.159,.134,.009,.009,.006,lit)
  // Helmet, inset visor and luminous eyes.
  // Sweep the helmet from ear to ear, with two continuous racing stripes.
  // Adjacent bands meet at the same normals and share a single draw call.
  let angle=0
  for(const [end,steps,paint] of [[1.32,6,primary],[1.41,2,trim],[1.5,2,primary],[1.77,2,trim],[PI,6,primary]]){
    const band=new T.SphereGeometry(1,24,steps,0,tau,angle,end-angle)
    kit.add(helmet,band.rotateZ(PI/2).scale(.223,.216,.214),paint(pearl),enamel)
    angle=end
  }
  ball(helmet,trim(0xd3782a),0,-.012,.099,.209,.17,.145,enamel,0,24)
  ball(helmet,0x131222,0,-.012,.107,.211,.166,.15,enamel,0,24)
  ball(helmet,0x163354,0,-.012,.133,.195,.145,.139,enamel,0,24)
  line(helmet,glow(aqua),[[-.028,-.046,.269],[0,-.057,.267],[.028,-.046,.269]],.004,lit)
  line(helmet,0xadb5cc,[[-.197,-.087,-.067],[-.114,-.085,-.165],[0,-.083,-.198],[.114,-.085,-.165],[.197,-.087,-.067]],.004)
  for(const s of [-1,1]){
    ball(helmet,glow(aqua),s*.074,.003,.263,.015,.035,.007,lit)
    rod(helmet,navy,[s*.196,-.012,.009],[s*.235,-.012,.009],.085,.075,enamel,24)
    rod(helmet,glow(aqua),[s*.235,-.012,.009],[s*.244,-.012,.009],.066,.066,lit,24)
    rod(helmet,trim(pearl),[s*.244,-.012,.009],[s*.256,-.012,.009],.053,.045,enamel,24)
    ball(helmet,trim(brass),s*.074,.189,-.035,.036,.025,.032,enamel)
    rod(helmet,navy,[s*.074,.19,-.035],[s*.118,.37,-.065],.009,.005,enamel)
    ball(helmet,0x347ea9,s*.118,.37,-.065,.032,.032,.032,enamel)
    ball(helmet,glow(aqua),s*.118,.378,-.065,.032,.03,.032,lit)
    line(body,rubber,[[s*.118,.07,-.095],[s*.116,.2,-.085],[s*.102,.24,.055],[s*.089,.065,.109]],.019)
    // Split hip and knee joints for the stride and mid-air tuck.
    const leg = joint(body,s*.079,.024,0)
    const knee = joint(leg,0,-.158,0)
    const arm = joint(body,s*.159,.193,0)
    limbs.push({s,leg,knee,arm})
    ball(leg,primary(pearl),0,-.069,0,.067,.104,.071)
    rod(leg,navy,[0,-.112,0],[0,-.143,0],.065,.061)
    ball(knee,trim(0xe8e1e4),0,-.024,0,.061,.085,.065)
    ball(knee,primary(pearl),0,-.107,.011,.073,.068,.092)
    box(knee,navy,0,-.149,.015,.146,.055,.189,.026)
    box(knee,trim(pearl),0,-.125,.023,.148,.041,.181,.02)
    box(knee,glow(brass),0,-.098,-.073,.052,.028,.013)
    ball(arm,primary(pearl),0,-.044,0,.065,.099,.069)
    rod(arm,trim(copper),[0,-.082,0],[0,-.105,0],.067,.066)
    ball(arm,primary(pearl),0,-.137,.009,.06,.079,.061)
    rod(arm,navy,[0,-.174,.017],[0,-.202,.023],.06,.058)
    ball(arm,rubber,0,-.232,.033,.053,.064,.055)
    ball(arm,rubber,-s*.03,-.219,.072,.027,.039,.025)
  }
  // Orange hard-shell pack with a recessed status display, guards and latches.
  box(body,rubber,0,.14,-.143,.284,.322,.1,.039)
  box(body,primary(0xf86a07),0,.143,-.202,.294,.31,.121,.034,enamel)
  box(body,trim(0xb54411),0,.144,-.256,.234,.247,.026,.012)
  box(body,primary(0xff8616),0,.145,-.268,.215,.229,.027,.013)
  box(body,trim(0x57353a),0,.148,-.281,.15,.151,.028,.013,enamel)
  box(body,primary(0x0598b8),0,.15,-.297,.12,.119,.012,.006,lit)
  box(body,glow(aqua),0,.15,-.304,.089,.088,.006,.004,lit)
  for(const s of [-1,1]){
    for(const y of [.025,.262]){
      box(body,trim(0x762e10),s*.127,y,-.236,.047,.048,.064)
      ball(body,primary(brass),s*.127,y,-.271,.011,.011,.006,enamel)
    }
    box(body,trim(brass),s*.15,.147,-.2,.021,.08,.075,.009,enamel)
  }
  const exhaust=jetpack(body,kit)
  const gear=equipment(kit,body,helmet)
  let phase=0, run=0, air=0, boost=0, tuck=0
  function update(t,dt,speed,jump,thrust,returning){
    gear.update(t)
    run = T.MathUtils.damp(run,speed,14,dt)
    air = T.MathUtils.damp(air,jump?1:0,18,dt)
    boost = T.MathUtils.damp(boost,thrust&&!returning?1:0,16,dt)
    tuck = T.MathUtils.damp(tuck,returning?1:0,16,dt)
    exhaust(t,thrust&&!returning)
    const free=1-boost-tuck
    phase += dt*speed*14
    const step = (sin(phase)*run+.15*(1-run))*(1-air)
    body.position.y=.325+.003*sin(3*t)+.013*step*step+.025*boost*sin(8*t)
    body.rotation.set((.115*run+.03*air)*free+.42*boost-.39*tuck,.09*step*free,.045*step*free+.07*boost*sin(4*t))
    helmet.rotation.set(-.04*run*free+.024*cos(3*t)-.31*boost+.53*tuck,-.09*step*free,.04*step*free)
    for(const {s,arm,leg,knee} of limbs){
      const kick=s*sin(7*t)
      arm.rotation.z=s*((.19+.045*cos(3*t)+air*.93)*free+(.85+.06*kick)*boost-.14*tuck)
      arm.rotation.x=(s*step*.78-.13)*free+.3*boost-1.18*tuck
      leg.rotation.x=(-s*step*.8-air*(s===1 ? .85 : -.3))*free+(-.14+.24*kick)*boost-1.36*tuck
      knee.rotation.x=(Math.max(0,s*cos(phase))*.82*run+.44*air)*free+(.68+.19*kick)*boost+1.59*tuck
    }
  }
  return {player,update,setRole:gear.setRole}
}

// Sew a sequence of rings, optionally opening a wedge in the front for the cape.
function fabric(profile,pleat=0,opening=0,depth=1,count=64) {
  const pos=[],idx=[]
  profile.forEach(([y,r,cut=opening],i)=>{
    for(let j=0;j<=count;j++){
      const angle=cut+(tau-2*cut)*j/count
      const radius=r*(1+pleat*cos(16*angle))
      pos.push(radius*sin(angle),y,radius*depth*cos(angle))
      const k=pos.length/3-1
      if(i && j) idx.push(k-count-2,k-count-1,k,k-count-2,k,k-1)
    }
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

function princessHead(head,{ball,line,rod,add,enamel,lit}){
  // All facial features follow the convex surface of the face.
  const eyes=joint(head), mouth=joint(head)
  const brow = 0x641713, ink = 0x321019
  ball(head,skin,0,0,.033,.269,.282,.238,undefined,0,36)
  ball(head,0xff9a69,0,-.082,.263,.018,.013,.017)
  for (const s of [-1,1]){
    ball(head,skin,s*.257,-.055,.029,.045,.069,.042)
    ball(head,gold,s*.269,-.098,.061,.016,.016,.017,enamel)
    rod(head,gold,[s*.269,-.097,.06],[s*.269,-.157,.06],.006,.004,enamel,7)
    ball(head,0xffc120,s*.269,-.154,.06,.023,.035,.023,enamel)
    const eye = (color,x,y,z,w,h,d,mat,tilt=0)=>{
      const geo = new T.SphereGeometry(1,w<.015?7:14,w<.015?5:10).scale(w,h,d).rotateZ(s*tilt).rotateY(s*.37)
      add(eyes,geo.translate(s*x,y,z),color,mat)
    }
    eye(ink,.101,-.023,.249,.06,.058,.011,undefined,.08)
    eye(0xfffaf2,.101,-.028,.252,.057,.052,.012,undefined,.08)
    eye(0x421309,.094,-.023,.262,.039,.05,.009)
    eye(0xaa360f,.094,-.025,.265,.033,.045,.01)
    eye(0x270d16,.094,-.017,.271,.025,.036,.008)
    eye(0xfffaf4,.094-s*.012,-.002,.279,.011,.013,.004,lit)
    eye(0xffe186,.096+s*.012,-.049,.275,.006,.005,.003,lit)
    line(eyes,ink,[[s*.049,-.012,.264],[s*.071,.018,.262],[s*.112,.031,.247],[s*.153,.018,.224],[s*.175,.034,.213]],.008)
    line(eyes,ink,[[s*.143,.022,.232],[s*.158,.027,.224],[s*.165,.042,.217]],.005)
    line(head,brow,[[s*.054,.07,.255],[s*.096,.09,.238],[s*.135,.09,.222],[s*.164,.075,.209]],.01)
  }
  // Curved smile and lower lip.
  line(mouth,0xe96750,[[-.052,-.126,.241],[0,-.158,.231],[.052,-.126,.241]],.007)
  ball(mouth,0x942329,0,-.139,.239,.053,.022,.009)
  line(mouth,0xfff1e7,[[-.041,-.132,.242],[0,-.139,.247],[.041,-.132,.242]],.005)
  // Curled copper bob. Elliptical sweeps taper to a point at the end of a lock.
  ball(head,chestnut,0,.046,-.068,.313,.293,.304,undefined,0,24)
  ball(head,chestnut,0,-.117,-.13,.332,.21,.239,undefined,0,24)
  function lock(points,r,shade){
    const curve=new T.CatmullRomCurve3(points.map(p=>vec(...p)))
    const segments=18, sides=9
    const frames=curve.computeFrenetFrames(segments,false)
    const pos=[],idx=[]
    for(let i=0;i<=segments;i++){
      const f=i/segments
      const center=curve.getPointAt(f)
      const taper=Math.pow(sin(PI*f),.55)*(1.25-.56*f)
      for(let j=0;j<sides;j++){
        const a=tau*j/sides
        const v=center.clone().addScaledVector(frames.normals[i],cos(a)*r*taper)
          .addScaledVector(frames.binormals[i],sin(a)*r*taper)
        pos.push(v.x,v.y,v.z)
        if(i>0){
          const k=i*sides+j,l=i*sides+(j+1)%sides
          idx.push(k-sides,l-sides,l,k-sides,l,k)
        }
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    add(head,geo,shade)
  }
  for(let i=0;i<=8;i++){
    const a=(i-4)*.39
    const p=(r,y)=>[r*sin(a),y,-r*cos(a)-.06]
    lock([p(.012,.32),p(.25,.213),p(.311,-.006),p(.34,-.139),p(.378,-.183),p(.398,-.225),p(.371,-.251),p(.247,-.279)],.102,i%2?0x99280c:0x892111)
  }
  for(const s of [-1,1]){
    lock([[0,.3,0],[s*.219,.209,.075],[s*.271,.022,.089],[s*.242,-.127,.149],[s*.313,-.211,.159],[s*.407,-.172,.124]],.067,chestnut)
    lock([[0,.296,.086],[s*.23,.157,.136],[s*.258,.059,.14],[s*.232,-.06,.165],[s*.27,-.118,.149]],.047,auburn)
  }
  lock([[.107,.27,.095],[.018,.24,.175],[-.101,.18,.223],[-.203,.135,.176],[-.288,.141,.087]],.083,auburn)
  lock([[.112,.222,.144],[.034,.175,.218],[-.031,.14,.235],[-.123,.122,.201]],.033,0xd54513)
  lock([[.049,.281,.133],[.123,.195,.196],[.203,.118,.165],[.29,.065,.09]],.072,0x9b270b)
  lock([[.062,.225,.151],[.138,.148,.202],[.217,.095,.162],[.255,.025,.129]],.033,0xc0380b)
  // Sunburst tiara, bezel and jewel.
  const tiara=[]
  for(let i=-6;i<=6;i++){
    const a=i*.24
    tiara.push([.277*sin(a),.251-.037*Math.abs(sin(a)),.259*cos(a)-.017])
  }
  line(head,brass,tiara,.027,enamel)
  line(head,gold,tiara.map(([x,y,z])=>[x,y+.022,z]),.009,enamel)
  for(let i=-4;i<=4;i++){
    const a=i*.345
    const r=i%2 ? .442 : .517
    const base=[.26*sin(a),.241-.026*Math.abs(sin(a)),.25*cos(a)-.032]
    const tip=[r*sin(a),.108+r*.82*cos(a),.186*cos(a)-.061]
    rod(head,gold,base,tip,.022,.005,enamel)
    ball(head,gold,...tip,.014,.02,.014,enamel,-a)
  }
  ball(head,gold,0,.273,.25,.054,.066,.029,enamel)
  ball(head,0x00bdbf,0,.273,.271,.034,.046,.019,enamel)
  ball(head,aqua,-.011,.285,.286,.007,.009,.005,lit)
  return {eyes,mouth}
}

function gown(node,{add,line,rod,ball,enamel}) {
  const skirt = [[.01,.94],[.056,.943],[.082,.927],[.095,.895],[.151,.893],[.19,.877],
    [.206,.854],[.36,.799],[.64,.677],[.94,.522],[1.18,.313],[1.285,.203]]
  add(node,fabric(skirt,.033,0,.94),0xf35606)
  add(node,fabric([[.022,.955],[.079,.956],[.099,.929]],.033,0,.94),brass,enamel)
  add(node,fabric([[.139,.904],[.19,.891]],.033,0,.94),0xffb520)
  add(node,fabric([[.248,.853],[.261,.849]],.033,0,.94),gold,enamel)
  function sew(angle,y,r,extra=0){
    const rr=r*(1+.033*cos(16*angle))+extra
    return [sin(angle)*rr,y,cos(angle)*rr*.94]
  }
  // The cape conceals the rear half of the skirt.
  for(const i of [1,2,3,4,12,13,14,15]){
    const a=i*PI/8
    const stitch = skirt.slice(7).map(([y,r])=>sew(a,y,r,.006))
    line(node,brass,stitch,.009,enamel)
    const drop=sew(a,.32,.816,.012)
    ball(node,gold,...drop,.024,.04,.024,enamel,0,7)
    if(i===4 || i===15) continue
    const b=a+PI/16
    line(node,gold,[sew(b,.292,.822,.01),sew(b-.068,.38,.795,.01),
      sew(b,.481,.75,.012),sew(b+.068,.38,.795,.01),sew(b,.292,.822,.01)],.009,enamel)
    ball(node,brass,...sew(b,.38,.795,.012),.016,.026,.016,enamel,0,7)
  }
  // Patterned central panel with layered golden trim.
  const panel=[[.281,.869],[.38,.833],[.671,.701],[.95,.565],[1.185,.349],[1.284,.239]]
  add(node,fabric(panel,.008,PI-.226,.94,8).rotateY(PI),0xc73e0c)
  for(const s of [-1,1]){
    line(node,gold,panel.map(([y,r])=>[s*r*.225,y,.924*r]),.014,enamel)
  }
  line(node,gold,[[-.189,.28,.79],[0,.228,.827],[.189,.28,.79]],.015,enamel)
  for(const [y,z] of [[.44,.767],[.75,.632],[1.02,.48]]){
    ball(node,gold,0,y,z,.035,.057,.024,enamel)
  }
  // Cape flares away from the back of the dress.
  const outer = [[.045,1.034,.973],[.138,1.013,1.018],[.556,.857,1.29],
    [.986,.62,1.489],[1.41,.405,1.73],[1.696,.29,1.91]]
  add(node,fabric(outer,.024,0,1.3),ivory)
  add(node,fabric(outer.slice(0,2).map(([y,r,a])=>[y,r+.008,a]),.024,0,1.3),brass,enamel)
  for(const s of [-1,1]){
    for(let j=1;j<outer.length;j++){
      const [p,q]=outer.slice(j-1,j+1).map(([y,r,a])=>{
        const rr=r*(1+.024*cos(16*a))
        return [s*sin(a)*rr,y,cos(a)*rr*1.3]
      })
      rod(node,gold,p,q,.018,.018,enamel,7)
    }
  }
  // Embroider a sunburst on the back.
  const stitchPoint=(x,y)=>{
    const angle=Math.asin(x/(.62-.551*(y-.986)))
    const r=(.62-.551*(y-.986))*(1+.024*cos(angle*16))
    return [x,y,-1.3*r*cos(angle)-.004]
  }
  for(let i=0;i<12;i++){
    const theta=i*PI/6, radius=i%2 ? .165 : .212
    const path=[.069,.099,.128,radius].map(r=>stitchPoint(r*sin(theta),.775+r*cos(theta)))
    line(node,brass,path,.012,enamel)
  }
  ball(node,brass,...stitchPoint(0,.775),.057,.048,.027,enamel)
  add(node,fabric([[1.282,.187],[1.422,.221],[1.54,.263],[1.608,.259],[1.688,.189]],0,0,1,24),0xed4a0c)
  rod(node,skin,[0,1.663,0],[0,1.888,0],.109,.103)
  rod(node,gold,[0,1.251,0],[0,1.321,0],.246,.208,enamel,24)
  for(const s of [-1,1]){
    line(node,brass,[[s*.071,1.305,.199],[s*.124,1.465,.209],[s*.175,1.619,.199]],.014,enamel)
  }
  for(const [y,z] of [[1.286,.234],[1.641,.261]]){
    ball(node,gold,0,y,z,.072,.082,.037,enamel)
    ball(node,0x068d94,0,y,z+.024,.046,.058,.027,enamel)
    ball(node,0x58ffff,-.01,y+.02,z+.048,.008,.014,.005)
  }
  for(const s of [-1,1]){
    line(node,ivory,[[s*.013,1.657,.188],[s*.145,1.678,.121],[s*.253,1.694,-.018],[s*.154,1.724,-.114],[0,1.732,-.128]],.088)
    line(node,gold,[[s*.048,1.622,.247],[s*.192,1.627,.182],[s*.309,1.642,.042],[s*.289,1.639,-.127]],.012,enamel)
  }
}

function princessRig(kit) {
  const {line,rod,ball,enamel}=kit
  const princess=new T.Group()
  gown(princess,kit)
  const head=joint(princess,0,2.074,.009)
  const {eyes,mouth}=princessHead(head,kit)
  const wave=joint(princess,-.26,1.622,0)
  function arm(node,s,elbow,cuff,wrist,palm) {
    const start=[0,0,0]
    const mix=(a,b,f)=>vec(...a).lerp(vec(...b),f).toArray()
    ball(node,0xee5b0b,0,0,0,.117,.12,.114)
    rod(node,0xff7b14,start,elbow,.082,.075)
    ball(node,0xffa634,...elbow,.079,.08,.085)
    rod(node,ivory,elbow,cuff,.082,.126)
    rod(node,gold,mix(elbow,cuff,.82),mix(elbow,cuff,1.026),.123,.132,enamel)
    rod(node,0xfffaf9,cuff,wrist,.059,.039)
    rod(node,brass,mix(cuff,wrist,.78),wrist,.049,.045,enamel)
    rod(node,ivory,wrist,palm,.042,.041)
    ball(node,ivory,...palm,.054,.037,.055)
    for(let i=0;i<4;i++){
      const [x,y,z]=palm
      const a=.028*(i-1.5),length=[.084,.1,.097,.078][i]
      const from=s<0?[x-.02,y,z+a]:[x+a,y-.011,z+.009]
      const to=s<0?[x-length,y+.032-.007*i,z+a*1.52]:[x+a*.9-.021,y-length,z+.043]
      rod(node,ivory,from,to,.014,.009,undefined,6)
      ball(node,ivory,...to,.009,.01,.009,undefined,0,6)
    }
    const [x,y,z]=palm
    const thumb = s<0?[x-.066,y+.064,z-.041]:[x-.071,y-.041,z+.034]
    ball(node,ivory,...thumb,.017,.017,.017,undefined,0,6)
    line(node,ivory,[palm,s<0?[x-.021,y+.031,z-.035]:[x-.043,y-.004,z+.014],
      thumb],.017)
  }
  arm(wave,-1,[-.241,-.118,.026],[-.432,-.029,.094],[-.55,.027,.136],[-.62,.049,.153])
  arm(joint(princess,.26,1.622,0),1,[.096,-.221,.048],[.003,-.299,.192],[-.08,-.33,.262],[-.119,-.349,.308])
  let speaking=0
  function update(t,dt,talking) {
    speaking=T.MathUtils.damp(speaking,talking?1:0,6,dt)
    wave.rotation.z=-.14-.089*sin(t*1.62)-speaking*(.17+.057*sin(6*t))
    wave.rotation.y=.097+.09*cos(1.57*t)
    head.rotation.set(.07+.026*sin(1.9*t)+.065*speaking*sin(5*t),-.05+.076*cos(.97*t),.036*sin(t*1.3))
    head.position.y=2.074+.006*sin(2.13*t)
    const blink=Math.max(0,1-12*Math.abs(t%4.7-3.2))
    eyes.scale.y=1-.92*blink
    eyes.position.y=-.024*(1-eyes.scale.y)
    mouth.scale.y=1+speaking*(.23*sin(t*14)+.15*sin(t*7))
    mouth.position.y=-.128*(1-mouth.scale.y)
  }
  return {princess,update}
}

export function createCharacters() {
  const kit=workshop()
  const astronaut=courier(kit)
  const claude=princessRig(kit)
  kit.finish()
  return {
    player:astronaut.player,
    setRole:astronaut.setRole,
    setTeam:kit.setTeam,
    princess:claude.princess,
    // Time and frame delta are in seconds. Speed is a fraction of full stride.
    animate(t,dt,speed=0,jump=false,talking=false,thrust=false,returning=false) {
      astronaut.update(t,dt,speed,jump,thrust,returning)
      claude.update(t,dt,talking)
    }
  }
}

export function createPeer(){
  const kit=workshop()
  const {player,update,setRole}=courier(kit)
  kit.finish()
  // Track only this rig's resources. Name tags and other scene attachments
  // added by the caller have their own lifetime.
  const owned=new Set()
  player.traverse(node=>{
    if(!node.isMesh)return
    owned.add(node.geometry).add(node.material)
    if(node.isInstancedMesh)owned.add(node)
  })
  const finishes=[...owned].filter(item=>item.isMaterial).map(material=>[material,material.opacity])
  return {
    player,setRole,setTeam:kit.setTeam,
    fade(alpha){
      for(const [material,opacity] of finishes){
        // Three.js compiles opaque materials without alpha, so switching
        // needs a new shader once or the part stays solid while fading.
        if(!material.transparent){material.transparent=true;material.needsUpdate=true;}
        material.depthWrite=false
        material.opacity=opacity*alpha
      }
    },
    animate(t,dt,speed=0,jump=false,talking=false,thrust=false,returning=false){
      update(t,dt,speed,jump,thrust,returning)
    },
    dispose(){
      player.removeFromParent()
      setRole(null)
      for(const resource of owned)resource.dispose()
      owned.clear()
    }
  }
}
