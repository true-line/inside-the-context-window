import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Motion} from '../src/movement.js';
import {islands} from '../src/islands.js';
import {circuit,exit,links} from '../src/circuit.js';
import {pipes} from '../src/neurons.js';
import {returnPath,signalRide} from '../src/return.js';
import {track,START} from '../src/route.js';

test('tapping jumps, holding lifts, releasing descends, re-engaging brakes a fall',()=>{
  const m=new Motion(islands);
  m.jump();
  m.move(0,0,.14,true);
  m.move(0,0,.8);
  assert.equal(m.air,false);
  assert.equal(m.charge,1);
  m.jump();
  m.move(0,0,.9,true);
  assert.ok(m.thrust&&m.y>3&&m.charge<1);
  const top=m.y,charge=m.charge;
  m.move(0,0,.8);
  assert.ok(!m.thrust&&m.y<top&&m.vy<0&&m.charge>charge);
  m.move(0,0,.5,true);
  assert.ok(m.vy>0&&m.thrust);
  m.move(0,0,2);
  assert.equal(m.y,0);
  assert.ok(!m.jet&&!m.air&&!m.thrust);
  m.move(0,0,6);
  assert.equal(m.charge,1);
});

test('a jump across a rail edge ignites once, steering back lands, and a missed landing falls',()=>{
  for(const back of [true,false]){
    const m=new Motion(islands);
    Object.assign(m,track(10));
    m.move(-1,0,.6);
    assert.equal(m.jet,false);
    m.jump();
    m.move(-1,0,.27);
    assert.ok(m.jet&&m.thrust&&m.base===null);
    if(back)m.move(1,0,.3);
    m.move(0,0,.54);
    assert.ok(!m.thrust&&m.vy<0);
    m.move(0,0,3);
    assert.equal(m.fallen,!back);
    if(back)assert.equal(m.y,track(10).y);
    else assert.ok(m.y<=-6);
    m.reset();
    assert.equal(m.x,START.x);
    assert.equal(m.z,START.z);
    assert.ok(!m.air&&!m.fallen&&m.charge===1);
  }
});

test('holding through depletion caps altitude and cools down without flickering thrust',()=>{
  const m=new Motion(islands);
  m.jump();
  for(let i=0;i<230;i++){
    m.move(0,0,1/60,true);
    assert.ok(m.y<=12);
  }
  assert.ok(m.empty&&m.charge===0);
  m.move(0,0,.8,true);
  assert.ok(!m.thrust&&m.empty&&m.y<12);
  m.move(0,0,1.5,true);
  assert.ok(!m.air&&!m.thrust&&m.y===0);
  m.move(0,0,6);
  assert.ok(!m.empty&&m.charge===1);
});

test('a jet can clear the keyboard and land beside either station railing without getting stuck',()=>{
  const m=new Motion(islands);
  m.jump();
  m.move(-1,0,2.7,true);
  assert.ok(m.x< -10);
  for(const [dx,dz,seconds] of [[1,0,1.48],[0,1,1.13]]){
    m.reset();m.move(dx,dz,3);m.jump();
    m.move(dx,dz,.28);
    assert.ok(m.thrust);
    m.move(dx,dz,.5);
    assert.equal(m.base,null);
    m.reset();m.jump();
    m.move(dx,dz,seconds,true);
    m.move(0,0,4);
    assert.ok(!m.air);
    const before=m.x+m.z;
    m.move(-dx,-dz,.25);
    assert.ok(m.x+m.z<before-1);
  }
});

test('holding takes over a guided hop, and a free landing can start a new hop',()=>{
  const m=new Motion(islands);
  Object.assign(m,circuit[0]);
  m.jump();
  m.move(0,0,.18,true);
  assert.equal(m.flight.to,1);
  m.move(0,-1,.33,true);
  assert.ok(!m.flight&&m.jet&&m.thrust);
  m.move(0,0,1.5);
  assert.equal(m.node,1);
  assert.equal(m.y,circuit[1].y);
  m.jump();
  assert.equal(m.flight.to,2);
});

test('return pulse traverses the displayed pipes in reverse on either branch',()=>{
  for(const side of [-1,1]){
    const origin=new T.Vector3(5*side,-5.5,-13);
    const {sample,network}=returnPath(origin);
    const indices=network.curves.map(curve=>pipes.indexOf(curve));
    const route=indices.map(i=>links[i][1]);
    assert.deepEqual(route,[1,2,side<0?3:4,side<0?5:6,7,8,9,10,11,exit-1]);
    assert.deepEqual(sample(0),origin);
    const last=sample(8);
    assert.equal(last.x,START.x);assert.equal(last.z,START.z);
    let prev=origin;
    for(let i=1;i<=800;i++){
      const p=sample(i/100);
      assert.ok(p.distanceTo(prev)<.5);
      prev=p;
    }
    for(const curve of network.curves){
      const midpoint=curve.getPoint(.5);
      let distance=Infinity;
      for(let i=0;i<=700;i++)distance=Math.min(distance,sample(i/100).distanceTo(midpoint));
      assert.ok(distance<.06);
    }
  }
});

test('return ride shrinks and drops the courier and releases transient geometry even on skip',()=>{
  const player=new T.Group(),scene=new T.Scene(),camera=new T.PerspectiveCamera();
  camera.position.set(3,2,-18);
  const ride=signalRide(scene,{glow:()=>new T.Sprite()},player,camera);
  ride.endCamera.position.set(0,1.58,6.8);
  const effects=scene.children[0],count=effects.children.length;
  for(const skip of [true,false]){
    player.position.set(3,-6,-21);
    ride.start();
    let disposed=false;
    effects.children.at(-1).geometry.addEventListener('dispose',()=>disposed=true);
    let finished=false;
    for(let i=0;i<480&&!finished;i++){
      finished=ride.update(1/60);
      assert.ok(camera.matrixWorld.elements.every(Number.isFinite));
      if(i===100){
        assert.equal(player.visible,false);
        if(skip)break;
      }
    }
    if(!skip){
      assert.ok(finished);
      assert.ok(player.position.distanceTo(new T.Vector3(START.x,0,START.z))<1e-6);
    }
    ride.stop();
    assert.ok(disposed&&!ride.active&&player.visible&&player.scale.x===1);
    assert.equal(effects.children.length,count);
  }
});
