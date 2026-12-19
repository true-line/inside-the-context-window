import {before,test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createSky} from '../src/sky.js';
import {skyBlocked, skyFloor, skylands} from '../src/skylands.js';
import {islands} from '../src/islands.js';
import {floorAt, Motion} from '../src/movement.js';

const turf=[],trunks=[],branches=[];
const samples=new Map();
before(()=>{
  // Only the background canvas is stubbed. Record the actual boxes submitted
  // to the renderer, including those placed by the seeded generator.
  const gradient=()=>({addColorStop(){}});
  const ctx={
    scale(){}, createLinearGradient:gradient, createRadialGradient:gradient,
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(){},drawImage(){},fillRect(){},beginPath(){},arc(){},fill(){}
  };
  const original=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  try{
    createSky(new T.Scene(),{block(x,y,z,w,h,d,color){
      if(['#59a59e','#71b4b4','#7fb5a0','#83caad'].includes(color) && h<w*.5)
        turf.push({x,y:y+h/2,z});
      if(color==='#513656')trunks.push({x,y,z});
      if(color==='#634166')branches.push({x,y:y-h/2,z});
    }});
  }finally{
    if(original===undefined)delete globalThis.document;
    else globalThis.document=original;
  }
  for(const island of skylands)samples.set(island,[]);
  for(const {x,z} of turf){
    const {y,island}=skyFloor(x,z);
    if(!skyBlocked(x,z,y)&&floorAt(x,z,islands)===y)samples.get(island).push({x,y,z});
  }
});

test('all rendered turf tiles have exact landings, including lower shelves',()=>{
  assert.equal(skylands.length,27);
  assert.equal(new Set(skylands.map(a=>a.name)).size,skylands.length);
  assert.equal(turf.length,37*skylands.length);
  for(const {x,y,z} of turf)assert.equal(skyFloor(x,z,y)?.y,y);
  const high=skyFloor(-11,-29.916);
  assert.equal(high.island.name,'Embedding Isle');
  assert.equal(skyFloor(-11,-29.916,high.y-.1).island.name,'Logit Towers');
  assert.equal(skyFloor(-11,-29.916,-8),null);
  assert.equal(skyFloor(31+2.2, -45+2.2),null);
  assert.equal(skyFloor(16,-61).y,7.49);
  assert.equal(skyFloor(16,-61,7).y,6.145);
  assert.equal(floorAt(16,-54,islands),6);
});

test('trunks and towers block walking, but low branches leave helmet clearance',()=>{
  assert.ok(trunks.length && branches.length);
  for(const {x,y,z} of trunks)assert.ok(skyBlocked(x,z,y));
  for(const {x,y,z} of branches){
    const surface=skyFloor(x,z,y);
    if(surface)assert.ok(y-surface.y>=1.24);
  }
  for(const [x,z] of [[-4,-46],[4.66,-23.95],[-11,-27],[9.3,-13],[16,-61]]){
    assert.ok(skyBlocked(x,z,skyFloor(x,z).y));
    assert.ok(!skyBlocked(x,z,32));
  }
});

test('each island has room to land, walk and jump again',()=>{
  for(const [island,spots] of samples){
    assert.ok(spots.length>15,island.name);
    const m=new Motion(islands), p=spots[Math.floor(spots.length/2)];
    Object.assign(m,p,{base:p.y,air:true,jet:true,y:p.y+1,vy:-1,launchY:p.y});
    m.move(0,0,1);
    assert.ok(!m.air && m.y===p.y,island.name);
    m.move(1,0,.03);
    assert.ok(m.x>p.x,island.name);
    const y=m.y;
    m.jump();m.move(0,0,1);
    assert.ok(!m.air && m.y===y,island.name);
  }
});

// Steer to an open tile on one full charge, then let gravity finish the trip.
function fly(from,to){
  const m=new Motion(islands);
  Object.assign(m,{x:from.x,y:from.y,z:from.z,base:from.y});
  m.jump();
  for(let t=0;t<550&&m.air&&!m.fallen;t++){
    const dx=to.x-m.x,dz=to.z-m.z,div=Math.max(.107,Math.hypot(dx,dz));
    m.move(dx/div,dz/div,1/60,t<219);
  }
  return !m.air&&!m.fallen&&Math.hypot(m.x-to.x,m.z-to.z)<.4&&Math.abs(m.y-to.y)<.22;
}

test('full-charge flights can reach and return from every island',()=>{
  const station=[{x:-6.2,y:0,z:6.2},{x:6.1,y:0,z:7.3},{x:0,y:0,z:7.3},...islands,{x:16,y:6,z:-54}];
  const stops=[station,...samples.values()];
  for(const reverse of [false,true]){
    const visited=new Set([station]);
    for(const current of visited){
      for(const next of stops){
        if(visited.has(next))continue;
        const from=reverse?next:current, to=reverse?current:next;
        let best=Infinity, pair;
        for(const a of from)for(const b of to){
          const d=(a.x-b.x)**2+(a.z-b.z)**2;
          if(d<best && d<=23**2 && b.y-a.y<11.6){best=d;pair=[a,b];}
        }
        if(pair && fly(...pair))visited.add(next);
      }
    }
    for(const [island,spots] of samples)assert.ok(visited.has(spots),island.name);
  }
});
