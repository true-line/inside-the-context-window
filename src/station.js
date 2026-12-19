import * as T from 'three'
import { t } from './i18n.js'
import { paint as canvasTexture, signTexture, rng } from './art.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const brass = 0xeea341, bronze = 0xab5c2b, timber = 0x71402d, oak = 0xa75b31
const night = 0x2a2132, ink = 0x191c35, bulb = 0xffeea3, honey = 0xffac33
const stone = 0x96818a, slate = 0x55506a

function paint(w, h, draw, texture=canvasTexture) {
  return new T.MeshBasicMaterial({map: texture(w,h,draw), alphaTest: .18})
}

function timetable(g, w, h) {
  const bg = g.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#5e3e36')
  bg.addColorStop(.4, '#241e31')
  bg.addColorStop(1, '#352533')
  g.fillStyle = bg
  g.fillRect(0,0,w,h)
  g.fillStyle = '#ffda8e'
  g.beginPath()
  g.roundRect(61,24,78,85,17)
  g.fill()
  g.fillStyle = '#553732'
  g.fillRect(75,40,50,34)
  g.fillRect(74,88,11,11)
  g.fillRect(114,88,11,11)
  g.strokeStyle = '#ffda8e'
  g.lineWidth = 9
  g.beginPath()
  g.moveTo(83,100)
  g.lineTo(59,128)
  g.moveTo(117,100)
  g.lineTo(141,128)
  g.stroke()
  g.font = 'bold 92px sans-serif'
  g.fillStyle = '#ffe6ac'
  g.fillText(t('DEPARTURES'), 198, 107, 743)
  const rows = ['Prompting', 'Reasoning', 'Knowledge', 'Creation']
  rows.forEach((destination, i) => {
    const y = 146 + i * 116
    g.fillStyle = '#483039'
    g.fillRect(0, y, w, 113)
    g.fillStyle = '#291e2d'
    g.fillRect(0, y, w, 56)
    g.fillStyle = '#976146'
    g.fillRect(0, y, w, 4)
    g.fillRect(221, y, 4, 115)
    g.fillRect(733, y, 4, 115)
    g.font = 'bold 66px monospace'
    g.fillStyle = '#ffdfb4'
    g.fillText('T00' + (i + 1), 25, y+81)
    g.font = 'bold 65px sans-serif'
    g.fillStyle = '#fff4d6'
    g.fillText(t(destination), 248, y+81, 455)
    g.fillStyle = '#ffc454'
    g.font = 'bold 72px monospace'
    g.fillText('00:' + String(i*5).padStart(2,'0'), 770, y+82)
  })
}

function clockFace(hour, minute) {
  return paint(256,256,g => {
    g.translate(128,128)
    const bg = g.createRadialGradient(0,0,0,0,0,126)
    bg.addColorStop(0,'#ffffc6')
    bg.addColorStop(.85,'#ffd882')
    bg.addColorStop(1,'#fa9428')
    g.fillStyle = bg
    g.fillRect(-128,-128,256,256)
    g.fillStyle = '#62342b'
    for (let i=0; i<12; i++) {
      g.fillRect(-4,-114,8, i%3===0 ? 27 : 15)
      g.rotate(Math.PI/6)
    }
    g.rotate(hour*Math.PI/6)
    g.fillRect(-8,-65,16,78)
    g.rotate((minute/5-hour)*Math.PI/6)
    g.fillRect(-5,-92,10,112)
    g.fillStyle = '#de5a22'
    g.fillRect(-10,-10,20,20)
  })
}

export function createStation(scene, fx) {
  // All static carpentry shares three batches, including the rotated assemblies.
  const cubes = [[], []], trim = []
  const hardware = new T.MeshStandardMaterial({roughness:.72, metalness:.09})
  const anchor = new T.Object3D()
  let parent = new T.Matrix4()
  const matrix = (x,y,z,yaw=0,pitch=0,roll=0) => {
    anchor.position.set(x,y,z)
    anchor.rotation.set(pitch,yaw,roll,'YXZ')
    anchor.updateMatrix()
    return new T.Matrix4().multiplyMatrices(parent,anchor.matrix)
  }
  function frame(x,y,z,yaw,pitch,draw) {
    const outer = parent
    parent = matrix(x,y,z,yaw,pitch)
    draw()
    parent = outer
  }
  function box(x,y,z,w,h,d,color,lit=false,roll=0) {
    const m = matrix(x,y,z,0,0,roll).scale(new T.Vector3(w,h,d))
    cubes[lit ? 1 : 0].push([m,color])
  }
  function bevel(x,y,z,w,h,d,color,r=.04) {
    const geo = new RoundedBoxGeometry(w,h,d,1,r)
    geo.applyMatrix4(matrix(x,y,z))
    const rgb = new T.Color(color)
    const count = geo.getAttribute('position').count
    const colors = new Float32Array(count*3)
    for(let i=0; i<count; i++) rgb.toArray(colors,3*i)
    geo.setAttribute('color',new T.BufferAttribute(colors,3))
    trim.push(geo)
  }
  function face(x,y,z,w,h,mat,round=false) {
    const plane = new T.Mesh(round ? new T.CircleGeometry(w/2,32) : new T.PlaneGeometry(w,h),mat)
    plane.applyMatrix4(matrix(x,y,z))
    scene.add(plane)
  }
  function glow(x,y,z,size,color,opacity) {
    const v = new T.Vector3(x,y,z).applyMatrix4(parent)
    fx.glow(v.x,v.y,v.z,size,color,opacity)
  }

  const rand = rng(142)
  function lantern(x,y,z,s=1) {
    frame(x,y,z,0,0,()=>{
      box(0,0,0,.34*s,.46*s,.34*s,bulb,true)
      for(const side of [-1,1]) {
        box(0,side*.256*s,0,.44*s,.065*s,.44*s,bronze)
        box(0,side*.295*s,0,.37*s,.035*s,.37*s,brass)
        for(const end of [-1,1]) box(side*.173*s,0,end*.173*s,.042*s,.46*s,.042*s,timber)
      }
      box(0,.354*s,0,.28*s,.104*s,.28*s,timber)
      box(0,.43*s,0,.13*s,.056*s,.13*s,brass)
      glow(0,.01,.25*s,2.1*s,0xff9722,.72)
    })
  }

  function planter(x,z,w,kind=0) {
    frame(x,0,z,0,0,()=>{
      box(0,.22,0,w,.44,.67,slate)
      box(0,.15,0,w+.04,.08,.73,stone)
      box(0,.45,0,w+.11,.1,.76,0xd3af96)
      for(let i=0;i<w/.25;i++) box(-w/2+.13+i*.25,.31,.35,.21,.19,.05,i%2?stone:0xb49480)
      const leaves = [0x536120,0x738218,0x9ac832,0x84ab1d,0xc4da50]
      const petals = kind ? [0xffb6b7,0xe55b94,0xfff9be] : [0xfffbda,0xffc548,0xffeed3]
      for (let i=0;i<w*50;i++) {
        const px = (rand()-.5)*w
        const pz = (rand()-.5)*.69
        const py = .53 + rand()*.25 + .085*Math.cos(px*7) - Math.abs(pz)*.24
        const size = .115+rand()*.14
        box(px,py,pz,size,size,size,leaves[Math.floor(rand()*5)],false,rand())
        if(i%3) continue
        const color = petals[Math.floor(rand()*3)]
        box(px,py+.14,pz,.034,.28,.034,0x6e8821)
        box(px,py+.25,pz,.158,.073,.085,color)
        box(px,py+.25,pz,.074,.145,.084,color)
        box(px,py+.25,pz+.05,.052,.051,.04,honey,true)
      }
    })
  }
  function column(x,z,height) {
    box(x,height/2,z,.38,height,.38,timber)
    for(const dx of [-.13,.13]) box(x+dx,height/2,z+.196,.05,height,.028,oak)
    box(x,.26,z,.78,.52,.78,slate)
    box(x,.54,z,.7,.12,.7,stone)
    box(x,.72,z,.57,.26,.57,bronze)
    for(const y of [.91,1.12,height-.9,height-.5]) box(x,y,z,.51,.082,.51,brass)
    box(x,height-.19,z,.87,.33,.82,oak)
    box(x,height-.37,z,.66,.1,.67,bronze)
    box(x,height-.55,z,.59,.18,.54,timber)
  }

  // A bevelled, sloping six-key console. The illuminated switch bases sit
  // behind the caps, so a hint of warm light remains between each pair.
  frame(-3.61,0,.35,.67,0,()=>{
    parent.scale(new T.Vector3(.84,.94,.95))
    box(0,.095,0,2.51,.19,1.24,slate)
    box(0,.22,0,2.57,.075,1.29,brass)
    for(let row=0;row<8;row++){
      box(0,.281+row*.126,-row*.062,2.39,.126,1.16-row*.124,row%2?timber:oak)
    }
    for(const side of [-1,1]) {
      box(side*1.077,.72,-.59,.099,.927,.05,bronze)
      for(const y of [.32,.89,1.138]) box(side*1.077,y,-.629,.054,.054,.025,brass)
    }
    frame(0,.76,0,0,-.76,()=>{
      bevel(0,0,0,2.53,1.58,.19,bronze,.075)
      bevel(0,0,.096,2.43,1.48,.12,ink)
      const labels = ['SYSTEM','USER','ASSISTANT','{ }','</>','>_']
      labels.forEach((title,i)=>{
        const x = (i%3-1)*.774
        const y = i<3?.344:-.344
        bevel(x,y,.178,.755,.653,.09,0x5b3944)
        box(x,y,.244,.678,.58,.084,0xffbc44,true)
        bevel(x,y,.339,.697,.593,.196,0xd4883d,.072)
        bevel(x,y,.419,.673,.573,.153,0xffd89e,.071)
        const key = paint(384,288,(g,w,h)=>{
          g.fillStyle = '#48272a'
          g.font = 'bold '+(i<3?'72px sans-serif':'153px monospace')
          g.textAlign = 'center'
          g.textBaseline = 'middle'
          g.fillText(t(title),w/2,h/2,355)
        },signTexture)
        face(x,y,.498,.583,.446,key)
      })
      for (const side of [-1,1]) {
        box(side*1.239,0,.128,.094,1.52,.186,brass)
        for(const end of [-1,1]) box(side*1.24,end*.677,.236,.045,.041,.031,night)
      }
      for(let i=-3;i<=3;i++) box(i*.31,-.752,.164,.26,.031,.02,i===0?0x68fff9:honey,true)
    })
  })
  planter(-5.46,.677,1.56)
  planter(-5.31,-2.15,1.84,1)
  planter(-6.75,-2.38,1.16)
  // Ticket booth lantern.
  box(-5.93,1.466,-3.891,.266,2.932,.274,timber)
  box(-5.93,2.152,-3.891,.312,.141,.325,brass)
  box(-5.94,2.598,-3.241,.099,.092,.435,bronze)
  lantern(-5.94,2.117,-3.145,.989)

  // Antique departures board and three station clocks.
  frame(-6.49,3.792,-2.56,.851,0,()=>{
    parent.scale(new T.Vector3(.786,.93,1))
    bevel(0,0,0,3.68,2.37,.25,timber,.082)
    bevel(0,0,.12,3.54,2.23,.126,brass)
    bevel(0,0,.18,3.45,2.13,.128,night)
    face(0,0,.247,3.35,2.012,paint(1024,615,timetable,signTexture))
    for (const side of [-1,1]){
      box(side*1.44,1.74,0,.06,1.54,.11,bronze)
      for(const end of [-1,1]) box(side*1.77,end*1.09,.192,.122,.126,.128,bronze)
    }
    box(2.31,-.31,-.044,.85,3.22,.331,timber)
    const names = ['TOKENS','CONTEXT','INFERENCE']
    for(let i=0;i<3;i++){
      const y = .756-i*1.034
      const c = new T.Mesh(new T.CylinderGeometry(.366,.371,.156,24),new T.MeshStandardMaterial({color:brass}))
      c.applyMatrix4(matrix(2.31,y,.17,0,Math.PI/2))
      scene.add(c)
      face(2.31,y,.255,.653,.653,clockFace([11,1,12][i],[48,52,9][i]),true)
      box(2.31,y-.487,.144,.885,.218,.05,night)
      face(2.31,y-.487,.173,.79,.188,paint(320,80,(g,w,h)=>{
        g.font='bold 69px sans-serif'
        g.fillStyle='#ffeaba'
        g.textAlign='center'
        g.fillText(t(names[i]),w/2,h*.81,300)
      },signTexture))
    }
    for(const x of [1.91,2.71]) box(x,-.311,.172,.04,3.235,.04,brass)
  })

  // Main canopy and its lit crossbeams. Exposed underside is visible on approach.
  column(-5.85,-4.18,5.76)
  // Glazed ticket booth beneath the timetable.
  frame(-7.411,0,-3.826,.321,0,()=>{
    box(0,1.258,0,4.3,2.516,.534,timber)
    box(0,2.74,0,4.368,.55,.532,oak)
    box(0,2.68,.215,4.379,.107,.547,brass)
    box(0,2.79,.149,4.422,.153,.723,timber)
    box(0,3.02,0,4.485,.119,.851,bronze)
    for(let i=-2;i<=2;i++) {
      box(i*.821,1.798,.273,.68,1.447,.072,i%2?0xf89e46:0xffcf76,true)
      box(i*.821,1.655,.326,.68,.072,.084,bronze)
      box(i*.821,1.167,.327,.68,.311,.071,timber)
      box(i*.821,1.224,.372,.651,.051,.11,brass)
      glow(i*.821,1.964,.411,1.350,0xff951b,.229)
      box(i*.821,1.799,.325,.061,1.46,.091,bronze)
      box(i*.821,2.134,.326,.68,.076,.084,bronze)
      box(i*.821,.433,.275,.72,.722,.086,oak)
    }
    for(const y of [.925,2.574]) box(0,y,.41,4.44,.146,.512,bronze)
  })
  for(const z of [-3.85,.3,4.5,8.45]){
    column(-7.37,z,5.76)
    box(-6.77,5.78,z,7.05,.32,.38,oak)
    box(-6.77,5.58,z,7.2,.119,.438,bronze)
    for(const s of [-1,1]) box(-7.37+s*.67,5.14,z,1.72,.235,.26,timber,false,s*.715)
    box(-3.37,5.734,z,.24,.364,.51,brass)
    box(-7.126,3.208,z+.142,.582,.074,.23,bronze)
    box(-6.951,3.162,z+.24,.075,.126,.074,brass)
    lantern(-6.951,2.77,z+.24,.91)
  }
  for(let i=0;i<24;i++){
    box(-6.93,6.06,-4.264+i*.57,6.62,.26,.554,i%3===0?timber:oak)
  }
  for(const x of [-10,-8.3,-6.68,-5.19,-3.78]) box(x,5.903,2.32,.232,.27,13.77,timber)
  box(-3.58,6.11,2.32,.188,.388,13.77,bronze)
  box(-3.58,6.24,2.32,.234,.071,13.77,brass)
  for (const z of [.58,4.28,7.55]) {
    box(-3.786,5.295,z,.051,1.321,.051,bronze)
    lantern(-3.786,4.37,z,1.121)
  }

  // Behind the camera the concourse continues with sheltered wooden benches.
  function bench(x,z,yaw){
    frame(x,0,z,yaw,0,()=>{
      for(const side of [-1,1]) {
        box(side*.87,.351,0,.09,.70,.585,night)
        box(side*.87,.71,0,.111,.07,.658,brass)
      }
      for(let i=0;i<4;i++) {
        box(0,.513,-.248+i*.167,1.94,.07,.151,oak)
        box(0,.638+i*.124,-.312,1.94,.11,.07,i%2?oak:timber)
      }
    })
  }
  bench(-7.4,2.48,Math.PI/2)
  bench(-5.65,7.89,Math.PI)
  planter(-7.32,5.58,1.044,1)
  planter(-7.39,7.06,1.009)
  box(-9.81,.736,2.29,.21,.221,13.16,timber)
  box(-9.81,1.167,2.29,.241,.109,13.16,brass)
  for(let i=0;i<27;i++) box(-9.81,.532,-4.145+i*.501,.09,1.063,.085,bronze)

  // Small suspended electric train. Its lit cab looks toward the platform.
  frame(-5.305,0,-6.03,-.159,0,()=>{
    box(0,.31,-2.051,2.27,.46,6.52,slate)
    box(0,-.086,-2.051,2.11,.385,6.472,timber)
    for(let i=0;i<9;i++) {
      box(0,.069,.942-i*.733,2.352,.154,.234,stone)
      box(0,.571,.942-i*.733,2.113,.116,.228,bronze)
    }
    for(const z of [.515,-4.542]) {
      box(0,-.886,z,1.09,1.569,.772,slate)
      box(0,-.438,z,1.667,.248,1.115,stone)
      box(0,-.697,z,1.337,.144,.913,brass)
      box(0,-1.764,z,.801,.65,.651,stone)
    }
    for(const s of [-1,1]){
      box(.64*s,.613,-2.051,.146,.13,6.52,brass)
      box(.64*s,.69,-2.051,.104,.04,6.52,bulb,true)
    }
    bevel(0,1.002,-2.152,1.713,.53,4.23,ink,.123)
    bevel(0,2.066,-2.152,1.989,2.079,4.35,0x865763,.23)
    bevel(0,2.379,-2.157,2.002,1.168,4.371,0x423c58,.18)
    bevel(0,3.078,-2.149,2.092,.313,4.44,0xcfa584,.152)
    box(0,3.267,-1.721,1.466,.215,2.643,slate)
    box(0,3.404,-1.307,1.21,.075,1.644,stone)
    for(let i=0;i<9;i++) {
      box(.736,3.251,-.812-i*.213,.041,.102,.132,ink)
      box(0,3.47,-.572-i*.179,1.041,.118,.073,stone)
    }
    for (const s of [-1,1]) box(s*.81,3.032,-2.145,.256,.138,4.462,brass)
    glow(0,2.388,.195,1.451,0x2efafa,.296)
    box(0,1.445,-2.157,2.023,.139,4.394,brass)
    box(0,1.169,-2.157,2.04,.121,4.423,bronze)
    bevel(0,2.393,.047,1.48,.943,.136,ink,.079)
    const chatWindow=paint(384,250,(g,w,h)=>{
      g.strokeStyle='#72ffff'
      g.shadowColor='#1cffff'
      g.shadowBlur=22
      g.lineWidth=16
      g.beginPath()
      g.roundRect(58,24,271,165,37)
      g.stroke()
      g.fillStyle='#6bffff'
      for(const x of [125,192,259]){
        g.beginPath()
        g.arc(x,106,16,0,Math.PI*2)
        g.fill()
      }
      g.beginPath()
      g.moveTo(132,185)
      g.lineTo(132,230)
      g.lineTo(189,185)
      g.fill()
    })
    face(0,2.376,.118,1.254,.844,chatWindow)
    for (const side of [-1,1]){
      bevel(side*.68,1.49,.082,.42,.44,.25,bronze,.071)
      box(side*.68,1.49,.216,.279,.281,.05,bulb,true)
      glow(side*.68,1.49,.261,1.835,0xff9226,.85)
      for(let i=0;i<5;i++){
        const z=-.56-i*.783
        box(side*1.008,2.348,z,.084,.797,.559,brass)
        box(side*1.072,2.348,z,.075,.714,.48,i%2?0xffde81:honey,true)
        box(side*1.122,2.439,z,.02,.041,.519,bronze)
        box(side*1.122,2.348,z,.022,.717,.041,bronze)
        box(side*1.006,1.51,z-.339,.057,.847,.062,bronze)
      }
    }
  })

  fx.shadow(-3.61,.35,4.28,3.465,.89)
  fx.shadow(-5.46,.676,2.74,1.555)
  fx.shadow(-5.31,-2.15,3.12,1.557)
  fx.shadow(-7.4,2.48,1.545,3.325)
  fx.shadow(-5.65,7.89,3.275,1.55)
  cubes.forEach((entries,index)=>{
    const batch = new T.InstancedMesh(new T.BoxGeometry(),index?new T.MeshBasicMaterial():hardware,entries.length)
    entries.forEach(([m,col],i)=>{
      batch.setColorAt(i,new T.Color(col))
      batch.setMatrixAt(i,m)
    })
    batch.receiveShadow=true
    batch.castShadow=!index
    scene.add(batch)
  })
  const detail = new T.Mesh(mergeGeometries(trim),new T.MeshStandardMaterial({vertexColors:true,roughness:.63}))
  detail.castShadow = detail.receiveShadow = true
  scene.add(detail)
}
