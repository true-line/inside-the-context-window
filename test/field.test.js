import test from 'node:test';
import assert from 'node:assert/strict';
import {FieldPower,FieldContact} from '../src/field.js';
import {Motion} from '../src/movement.js';
import {track} from '../src/route.js';

const pose=(x,z,active=false,speed=0)=>[x,0,z,Math.PI,speed,0,0,0,+active];
const observe=(actor,target,after,dt=.25)=>{
  const contact=new FieldContact();
  contact.sample(target,actor,0);
  return contact.sample(target,after,dt);
};

test('a full field lasts six seconds and must rest before it can restart',()=>{
  const cell=new FieldPower();
  cell.toggle();cell.update(5.9);
  assert.ok(cell.active);
  cell.update(.11);
  assert.equal(cell.active,false);
  assert.equal(cell.percent,0);
  cell.update(.5);
  assert.equal(cell.percent,0);
  cell.update(3);
  cell.toggle();
  assert.equal(cell.active,false);
  cell.update(.1);
  cell.toggle();
  assert.ok(cell.active);
  cell.stop();cell.update(10);
  assert.equal(cell.percent,100);
  cell.toggle();cell.drain(1.2);
  assert.equal(cell.percent,80);
  cell.toggle();cell.toggle();
  assert.equal(cell.percent,80);
});

test('glancing contact follows the runner, even between samples and facing another direction',()=>{
  const start=pose(-1.2,-1.6,true),end=pose(1.2,1.6,true,1),target=pose(.5,0);
  const hit=observe(start,target,end,.8);
  assert.equal(hit.kind,'hit');
  assert.ok(Math.abs(hit.dx-.6)<1e-6&&Math.abs(hit.dz-.8)<1e-6);
  const source=new FieldContact();
  source.sample(start,target,0);
  assert.deepEqual(source.sample(end,target,.8),{kind:'push'});
  assert.deepEqual(observe(start,pose(.5,0,true),end,.8),{kind:'block'});
});

test('no repeated push until separated, no stale, moving away, idle, warp or airborne hits',()=>{
  const a=pose(-2,0,true),b=pose(-.8,0,true,1),target=pose(0,0);
  const pair=new FieldContact();
  pair.sample(target,a,0);
  assert.equal(pair.sample(target,b,.25).kind,'hit');
  assert.equal(pair.sample(target,pose(-.4,0,true,1),.5),undefined);
  pair.sample(target,a,.75);
  assert.equal(pair.sample(target,b,1).kind,'hit');
  for(const other of [pose(-.8,0,false,1),pose(-.8,0,true),pose(5,0,true,1)]){
    assert.equal(observe(a,target,other),undefined);
  }
  assert.equal(observe(b,target,a),undefined);
  assert.equal(observe(a,target,b,4),undefined);
  for(const index of [1,5,7]){
    const away=target.slice();away[index]=1;
    assert.equal(observe(a,away,b),undefined);
  }
  assert.equal(observe(a,pose(0,1.1),b),undefined);
});

test('slide distance is frame independent, respects platform edges and cannot stack',()=>{
  for(const frames of [1,12,60]){
    const m=new Motion([]),x=m.x,face=m.face;
    m.shove(1,0);m.shove(0,-1);
    for(let i=0;i<frames;i++)m.move(0,0,.5/frames);
    assert.ok(Math.abs(m.x-x-2.0736)<1e-6);
    assert.equal(m.face,face);
    assert.equal(m.charge,1);
    assert.equal(m.impulse,null);
    Object.assign(m,track(10));
    m.shove(1,0);m.move(0,0,.5);
    assert.ok(m.x-track(10).x<1.56&&m.base!==null&&!m.air);
    m.shove(-1,0);m.reset();
    assert.equal(m.impulse,null);
    m.jump();m.shove(0,1);
    assert.equal(m.impulse,null);
  }
});
