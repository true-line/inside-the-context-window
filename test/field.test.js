import test from 'node:test';
import assert from 'node:assert/strict';
import {FieldPower,FieldContact,FieldRelay,fieldClock} from '../src/field.js';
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

test('hidden time recharges the field without any animation frames',t=>{
  let now=0;
  t.mock.method(performance,'now',()=>now);
  const doc=new EventTarget(),power=new FieldPower();
  const advance=fieldClock(power,doc,()=>{});
  power.toggle();
  now=2500;advance(now);
  now=3000;doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(power.active,false);
  assert.equal(power.percent,50);
  now+=10000;doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(power.percent,100);
  power.toggle();
  advance(now+600);
  assert.equal(power.percent,90);
});

test('previously sent, stale and discarded field contacts cannot be replayed',()=>{
  const relay=new FieldRelay();
  const sent=pose(-1,0,true,1),hit=pose(-.7,0,true,1),idle=pose(-.7,0);
  relay.publish(sent,0);
  relay.contact(sent,.01);
  assert.deepEqual(relay.publish(idle,.2),idle);
  relay.contact(hit,.3);
  assert.deepEqual(relay.publish(idle,2),idle);
  relay.moved(hit);
  relay.contact(hit,2.1);
  relay.clear();
  assert.deepEqual(relay.publish(idle,2.2),idle);
  assert.deepEqual(relay.sample(pose(-.7,0,true)),pose(-.7,0,true));
});

test('a run between polls counts on both clients and its speed is sent only once',()=>{
  const relay=new FieldRelay(),sender=new FieldContact(),recipient=new FieldContact();
  const start=pose(-1.3,0,true),end=pose(-.9,0,true),target=pose(0,0);
  sender.sample(start,target,0);
  recipient.sample(target,relay.publish(start,0),0);
  relay.moved(pose(-.9,0,true,1));
  const sent=relay.publish(end,.15);
  assert.equal(recipient.sample(target,sent,.15)?.kind,'hit');
  const local=relay.sample(end);
  assert.equal(sender.sample(local,target,.2)?.kind,'push');
  relay.contact(local,.2);
  assert.deepEqual(relay.publish(end,.3),end);
});
