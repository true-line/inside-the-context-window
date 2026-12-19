import * as THREE from 'three'
import { rng } from './art.js'
import { registerIsland, resetSkylands, skySolid } from './skylands.js'

const tau = Math.PI * 2

// Bake the evening sky once. The texture covers the middle 120° of latitude.
function panorama(random) {
  const canvas = document.createElement('canvas')
  const w = 3072, h = w / 3
  canvas.width = w/2
  canvas.height = h/2
  const ctx = canvas.getContext('2d')
  ctx.scale(.5,.5)
  const dusk = ctx.createLinearGradient(0, 0, 0, h)
  for (const [offset, color] of [
    [0,'#03051d'], [.29,'#020932'], [.385,'#051651'], [.455,'#104ab6'],
    [.51,'#79bfff'], [.62,'#8277e4'], [.75,'#353a97'], [1,'#181858']
  ]) dusk.addColorStop(offset, color)
  ctx.fillStyle = dusk
  ctx.fillRect(0, 0, w, h)

  // Multi-scale noise, seamless in longitude, for the Milky Way.
  const noise = document.createElement('canvas')
  const n = noise.getContext('2d')
  ctx.globalCompositeOperation = 'lighter'
  for (let a = 24; a <= 768; a *= 2) {
    noise.width = a + 2
    noise.height = a / 3
    const im = n.createImageData(a + 2, a / 3)
    for (let y = 0; y < a / 3; y++) {
      for (let x = 0; x < a; x++) {
        const t = Math.pow(random(), 5) * 255
        const i = 4 * (y * (a + 2) + x + 1)
        im.data.set([t * .23, t * .45, t, 255], i)
      }
      const i = 4 * y * (a + 2)
      im.data.copyWithin(i, i + 4 * a, i + 4 * a + 4)
      im.data.copyWithin(i + 4 * a + 4, i + 4, i + 8)
    }
    n.putImageData(im, 0, 0)
    ctx.globalAlpha = .18 * Math.pow(24 / a, .29)
    ctx.drawImage(noise, 1, 0, a, a / 3, 0, 0, w, h)
  }
  ctx.globalAlpha = 1
  const haze = (x,y,r,c) => {
    const g = ctx.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,c)
    g.addColorStop(1,'#00000000')
    ctx.fillStyle = g
    ctx.fillRect(x-r,y-r,2*r,2*r)
  }
  haze(w*.71,427,170,'#1484ffcc')
  haze(w*.71,416,93,'#cf85a199')
  haze(w*.83,436,136,'#2165aa8f')
  ctx.globalCompositeOperation = 'source-over'

  // Several banks of clouds. Highlights stay at the top of each billow.
  for (let layer = 0; layer < 5; layer++) {
    const base = 526 + layer * 71
    const shade = ['#7290f5','#435bc9','#383492','#292270','#191858'][layer]
    const light = ['#ffe4f6','#c7ddff','#a1a8fe','#6f82e5','#413a9e'][layer]
    const g = ctx.createLinearGradient(0,base-32,0,base+99)
    g.addColorStop(0,light)
    g.addColorStop(1,shade)
    ctx.fillStyle = g
    ctx.fillRect(0,base+10,w,h-base)
    for (let k = 0; k < 180; k++) {
      const x = k * w / 180
      const y = base + 14*Math.sin(11*x*tau/w + layer) - 15*random()
      const rad = 17 + 28*random() + layer*6
      for (let j=0; j<7; j++) {
        const px = x + rad * (random() - .5)*1.7
        const py = y + random()*29
        const r = rad * (.45 + .55*random())
        const p = ctx.createRadialGradient(px,py+r*.54,1,px,py+r*.54,r*1.58)
        p.addColorStop(0,shade+'00')
        p.addColorStop(.4,shade+'30')
        p.addColorStop(.63,shade+'af')
        p.addColorStop(.9,light+'cd')
        p.addColorStop(1,light+'00')
        ctx.fillStyle = p
        for (const cx of [px, px < w/2 ? px+w : px-w]) {
          if (cx+r < 0 || cx-r > w) continue
          ctx.beginPath()
          ctx.arc(cx,py,r,0,tau)
          ctx.fill()
        }
      }
    }
  }
  const mist = ctx.createLinearGradient(0,410,0,820)
  mist.addColorStop(0,'#6046ed00')
  mist.addColorStop(.29,'#646ade7d')
  mist.addColorStop(1,'#1a1a6588')
  ctx.fillStyle = mist
  ctx.fillRect(0,410,w,h-410)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = THREE.RepeatWrapping
  map.repeat.y = 1.5
  map.offset.y = -.25
  return map
}

function addLights(scene, random, time) {
  const points = [], params = []
  for (let i=0; i<11700; i++) {
    const a = random()*tau, y = random()
    const r = 204 * Math.sqrt(1-y*y)
    points.push(r*Math.sin(a), y*204, r*Math.cos(a))
    params.push(1.4 + 2*random() + 14*Math.pow(random(),18), random()*tau, 0)
  }
  for (let i=0; i<500; i++) {
    points.push(random()*34-12, random()*12-.6, 9-random()*47)
    params.push(.055 + random()*.12, random()*tau, 1)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points,3))
  geo.setAttribute('info', new THREE.Float32BufferAttribute(params,3))
  const material = new THREE.ShaderMaterial({
    uniforms: { time }, transparent: true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float time;
      attribute vec3 info;
      varying vec3 lightColor;
      void main() {
        vec3 p = position;
        float phase = time * .63 + info.y;
        if (info.z > .5) p += vec3(sin(phase),cos(phase * 1.4),cos(phase))*.46;
        vec4 v = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * v;
        gl_PointSize = info.z < .5 ? info.x : clamp(info.x * 800. / -v.z,1.,24.);
        vec3 tint = info.z > .5 && info.y > 3.3 ? vec3(1.,.62,.18) : vec3(.28,.72,1.);
        lightColor = tint * (.73 + .27 * cos(phase*2.)) * smoothstep(1.,3.,-v.z);
      }`,
    fragmentShader:`
      varying vec3 lightColor;
      void main() {
        vec2 p = abs(gl_PointCoord-.5)*2.;
        float r = dot(p,p);
        float k = max(0.,1.-sqrt(r));
        float glow = k*k + 1.4 * k * exp(-20.*min(p.x,p.y));
        gl_FragColor = vec4(lightColor*glow + vec3(.6*exp(-25.*r)),1.);
      }`
  })
  scene.add(new THREE.Points(geo,material))
}

function addStreams(scene,streams,time) {
  const geom = new THREE.BoxGeometry(1,1,1)
  const mat = new THREE.ShaderMaterial({
    uniforms: {time}, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`
      varying vec2 flow;
      void main() {
        vec4 pos = instanceMatrix*vec4(position,1.);
        flow = vec2(position.y+.5, pos.y + instanceMatrix[3].x*9.);
        gl_Position = projectionMatrix * modelViewMatrix * pos;
      }`,
    fragmentShader:`
      uniform float time;
      varying vec2 flow;
      void main() {
        float ripples = pow(.5+.5*sin(flow.y*.8+time*4.),7.);
        float power = smoothstep(0.,.56,flow.x) * (.48+.27*ripples);
        gl_FragColor = vec4(.08+.48*ripples,.86,1.,power);
      }`
  })
  const falls = new THREE.InstancedMesh(geom,mat,streams.length)
  streams.forEach(([x,y,z,s,h],i)=>{
    const m = new THREE.Matrix4().makeScale(s,h,s)
    falls.setMatrixAt(i,m.setPosition(x,y-h*.5,z))
  })
  scene.add(falls)
}

// Billboard all waterfall and spire lights in one draw.
function addHalos(scene,halos) {
  const material = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`
      varying vec3 tint;
      varying vec2 local;
      void main() {
        local = position.xy * 2.;
        vec4 p = modelViewMatrix * instanceMatrix[3];
        p.xy += position.xy * instanceMatrix[0].x;
        gl_Position = projectionMatrix * p;
        tint = instanceColor * smoothstep(3.,10.,-p.z);
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying vec2 local;
      void main() {
        float strength = pow(max(0.,1.-length(local)),3.);
        gl_FragColor = vec4(tint,strength);
      }`
  })
  const batch = new THREE.InstancedMesh(new THREE.PlaneGeometry(),material,halos.length)
  halos.forEach(([x,y,z,size,color,opacity],i)=>{
    const m = new THREE.Matrix4().makeScale(size,size,size)
    batch.setMatrixAt(i,m.setPosition(x,y,z))
    batch.setColorAt(i,new THREE.Color(color).convertLinearToSRGB().multiplyScalar(opacity))
  })
  scene.add(batch)
}

export function createSky(scene,fx) {
  resetSkylands()
  const rand = rng(23093)
  const pick = a => a[Math.floor(rand()*a.length)]
  const time = {value:0}
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(226, 64, 40),
    new THREE.MeshBasicMaterial({ map: panorama(rand), side: THREE.BackSide, fog:false, depthWrite:false })
  )
  sky.renderOrder = -1000
  scene.add(sky)
  addLights(scene,rand,time)

  const {block} = fx
  const halos = []
  const glow = (...params) => halos.push(params)
  const streams = []
  const gold = '#ffdf9d'
  const pink = ['#ce62ae','#ff91d2','#ffa2ca','#bc5eaf','#eb6fab']
  const foliage = ['#59a59e','#71b4b4','#7fb5a0','#83caad']
  const stone = ['#574984','#59437d','#956aab','#6261ae','#64569c','#4c4290']
  function tree(x,y,z,s,clearance) {
    // Keep the blossom canopy above the helmet, even on the smallest trees.
    const lift = Math.max(0,clearance-y-.84*s)
    const trunk = 1.12*s+lift
    block(x,y+trunk/2,z,.16*s,trunk,.16*s,'#513656')
    skySolid(x,z,.16*s,.16*s,y,y+trunk)
    for (let i=0; i<6; i++) {
      const a = i*tau/6
      const bx = x + s*Math.sin(a)*.46, bz = z + s*Math.cos(a)*.46
      const by = y + lift + s*(.63 + rand()*.35)
      const bottom = Math.max(clearance,by-.32*s)
      const height = by+.32*s-bottom
      block(bx,bottom+height/2,bz,.16*s,height,.16*s,'#634166')
      block((bx+x)/2,Math.max(by-s*.2,bottom+.085*s),(bz+z)/2,Math.abs(x-bx)+s*.12,.17*s,Math.abs(z-bz)+s*.12,'#634166')
      for(let j=0; j<6; j++) {
        const h = s*(rand()*.3+.15)
        block(bx+(rand()-.5)*s*.64,by+s*.27+h*.5,bz+(rand()-.5)*s*.64,s*.44,h,s*.44,pick(pink))
      }
    }
    block(x,y+lift+s*1.57,z,s*.85,s*.38,s*.78,pink[1])
  }
  function island(name,x,y,z,r,hasTree=false,falls=true) {
    const land = registerIsland(name,x,y,z,r)
    const step = land.step
    for(let i=-3;i<=3;i++) for(let j=-3;j<=3;j++) {
      const d = Math.hypot(i,j)*.32
      if(d>1.05) continue
      const a = x+i*step,b = z+j*step
      const length = r*(1.47-1.32*d+rand()*.47)
      block(a,y-length/2,b,step+.01,length,step+.01,pick(stone))
      const turf = .11*r+rand()*.06*r
      block(a,y+.02,b,step,turf,step,pick(foliage))
      const top = y+.02+turf/2
      land.tiles[(i+3)*7+j+3] = top
      if(!i && !j) land.y = top
      if(rand()<.16) block(a,y-length-.23*r,b,.14*r,.18*r,.14*r,pick(stone))
      if (j >= 2 && d>.86 && rand()<.5 && i !== -1) {
        const vine = r*(.17+rand()*.33)
        block(a,y-vine*.5,b+step*.55,.084*r,vine,.065*r,pick(foliage))
        block(a,y-vine,b+step*.55,.06*r,.057*r,.06*r,'#74ffff',true)
      }
      if(rand()<.16 && r<7) {
        block(a,y+.17*r,b,.076*r,.21*r,.076*r,pick([gold,'#ffe395','#aaffff']),true)
        if(y+.275*r-top>.4) skySolid(a,b,.076*r,.076*r,top,y+.275*r)
      }
    }
    if (falls) {
      const zz = z + r*1.27
      for (let i=-3;i<=3;i++) {
        const a = x + (i*.061-.28)*r
        streams.push([a,y+.075*r,zz,r*.068,r*(3.+rand()*2.75)])
      }
      glow(x-r*.28,y-r*.31,zz,r*2.7,'#00bfff',.55)
    }
    if(hasTree) {
      const clearance=y+.02+.085*r+1.25
      tree(x+.04*r,y,z,r*.72,clearance)
      if (z < -25 && x > -20 && x < 32) {
        tree(x-.62*r,y,z+.25*r,r*.38,clearance)
        tree(x+.68*r,y,z+.1*r,r*.46,clearance)
      }
    }
    return land
  }

  // A few islands are deliberately high enough to flank the portal at spawn.
  for (const p of [
    ['Embedding Isle',-12.5,14,-32,2.68,true],
    ['Query Orchard',23.2,9.7,-35,3.15,true],
    ['Attention Peak',31,20.6,-45,2.2,true],
    ['Hidden Grove',2,4,-39,2.05,true],
    ['Cache Keep',-4,10,-46,1.26],
    ['Key Meadow',27,2,-43,2.1,true],
    ['Blossom Basin',-25,6.7,-38,4,true],
    ['Latent Garden',-21,-3,-24,2.1,true],
    ['Logit Towers',-11,-6,-27,2.7],
    ['Tensor Copse',17,-4,-18,2.3,true],
    ['Vector Fort',9,-5,-13,1.3],
    ['Context Citadel',4.66,-7,-23.95,1.24],
    ['Beam Bay',29,5,-54,2.6],
    ['Decoder Ridge',36,6,-62,3.4,true],
  ]) island(...p)
  const outer = [
    'Recall Ridge','Value Point','Anchor Bay','Residual Rise','Classifier Crest','Gradient Garden',
    'Dropout Dell','Softmax Summit','Masking Wood','Backprop Bluff','Sample Bank','Filter Hill'
  ]
  for(let i=0;i<outer.length;i++){
    const a = 1.03 + (tau-2.06)*i/11, d = 28+rand()*35
    // Two stepping stones keep the eastern and rear approaches within jet range.
    const height = -8 + rand()*27
    const y = i===1 ? 1.65 : i===3 ? 10.5 : height
    island(outer[i],d*Math.sin(a),y,-d*Math.cos(a),1.8+rand()*2.5,i%3!==1)
  }

  // The terminus rises in tiers. Keep the front of the island clear for the rails.
  const castle = island('Crown Gardens',16,4.35,-59,7.52)
  function terrace(y,w,d,h,color){
    block(16,y,-61,w,h,d,color,true)
    const top = y+h/2
    castle.terraces.push({x:16,y:top,z:-61,w,d})
    skySolid(16,-61,w,d,4.35,top)
  }
  block(16,5.14,-61,12.9,1.72,8,'#7971bc')
  terrace(6,13.2,8.2,.29,gold)
  block(16,6.7,-61,10,1.35,7.2,'#a482b6')
  terrace(7.36,10.4,7.6,.26,gold)
  function spire(x,y,z,s) {
    const size = s*(.132+.089*rand())
    skySolid(x,z,size*1.22,size*1.22,y,y+s*1.075)
    const color = pick(['#edbb9a','#fbd6bc','#eba7b2','#deb3dd'])
    block(x,y+s*.33,z,size,s*.66,size,color)
    for (let i=0;i<3;i++) {
      const yy = y+s*(.17+i*.175)
      block(x,yy,z+size*.51,size*.4,s*.097,.05,'#fff7cc',true)
      block(x-size*.51,yy,z,.05,s*.097,size*.4,'#ffdda1',true)
    }
    block(x,y+s*.649,z,size*1.22,s*.042,size*1.22,gold,true)
    for(let i=0;i<5;i++) {
      const r = size*(1.23-i*.22)
      block(x,y+s*(.695+.052*i),z,r,s*.055,r,i===4?gold:'#bb667c',i===4)
    }
    block(x,y+s*.98,z,size*.085,s*.19,size*.085,'#fff0ba',true)
    glow(x,y+s*.98,z,s*.75,'#ffaf55',.53)
  }
  for(let i=0;i<26;i++){
    const a = i*tau/26
    const x = 16 + Math.cos(a)*8.2, z = -59+7.5*Math.sin(a)
    if(Math.abs(x-16)<4.45 && z>-57.3) continue
    spire(x,4.53,z,1.5+rand()*3.8)
  }
  for(let i=0;i<13;i++){
    const a = i*tau/13
    spire(16+Math.cos(a)*5.75,6.1,-61.5+3.7*Math.sin(a),3.7+rand()*3.35)
  }
  for(let i=0;i<6;i++){
    const a = i*tau/6
    spire(16+Math.cos(a)*2.8,7.4,-60+2.4*Math.sin(a),5.6+rand()*3.16)
  }
  spire(16,7.4,-60,12.45)
  for (let i=0;i<16;i++) {
    const x = 16 + Math.cos(i*tau/16)*9.64, z = -59+Math.sin(i*tau/16)*9.64
    const h = 1+rand()*2.45
    block(x,4.15-h*.5,z,.62,h,.62,'#8172be')
    block(x,4.25-h*.5,z,.26,h*.73,.72,gold,true)
    block(x,4.15-h*.5,z,.72,h*.73,.26,gold,true)
  }
  for (const [x,y,z,s] of [[-11,-6,-27,3.9],[9.3,-5,-13,1.4],[4.66,-7,-23.95,1.8],[-4,10,-46,2.2]]) {
    spire(x,y,z,s)
    spire(x-s*.35,y,z+.2,s*.61)
    spire(x+s*.3,y,z-.23,s*.7)
  }
  glow(16,13.5,-53,30,'#ff9d60',.29)
  glow(16,20,-59,10,'#fff0ae',.5)
  glow(16,6,-54,27,'#6fbafa',.21)
  const orbit = new THREE.Mesh(new THREE.TorusGeometry(7,.052,6,100),
    new THREE.MeshBasicMaterial({color:'#ffeca1', transparent:true, opacity:.87}))
  orbit.position.set(16,15.65,-60)
  orbit.rotation.x = 1.5
  scene.add(orbit)
  addHalos(scene,halos)
  addStreams(scene,streams,time)
  return t=>{ time.value=t }
}
