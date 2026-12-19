import test from 'node:test';
import assert from 'node:assert/strict';
import {Defense,defenseAim,example} from '../src/defense.js';
import {Motion} from '../src/movement.js';
import {islands} from '../src/islands.js';
import {circuit,exit} from '../src/circuit.js';

test('a failed interception freezes the signal and answer until a repair',()=>{
  const round=new Defense();
  for(let i=0;i<40;i++)round.tick(.1,-1);
  const {text,onlineTime}=round;
  assert.equal(round.blocked,true);
  assert.ok(text.length>0&&text!==example.tokens.at(-1));
  for(const node of [-1,1,3,4,5,6])round.tick(30,node);
  assert.equal(round.onlineTime,onlineTime);
  assert.equal(round.text,text);
  assert.equal(round.tick(.01,2),'repair');
  assert.equal(round.state,'online');
  assert.equal(round.saved,1);
  assert.equal(round.tick(2,3),'intercept');
  assert.equal(round.saved,2);
  assert.ok(round.text.length>text.length);
});

test('a player can finish a round on actual guided hops and deliver the exact reply',()=>{
  const tokens=['Hel','Hello','Hello!'];
  const round=new Defense({prompt:'Hi',tokens});
  const m=new Motion(islands);
  Object.assign(m,circuit[1],{base:circuit[1].y,node:1});
  const seen=new Set();
  for(let i=0;i<800&&!round.done;i++){
    if(!m.air&&round.target!==m.node){
      const aim=defenseAim(m,round.target);
      assert.ok(m.jump(aim.dx,aim.dz));
      assert.ok(m.flight);
    }
    m.move(0,0,.05);
    round.tick(.05,m.air?-1:m.node);
    if(round.text)seen.add(round.text);
  }
  assert.equal(round.state,'complete');
  assert.deepEqual([...seen],tokens);
  round.tick(20,-1);
  assert.equal(round.text,'Hello!');
});

test('every pad has a guided route to each attack target in either direction',()=>{
  for(let start=0;start<=exit;start++)for(let target=1;target<exit;target++){
    const m=new Motion(islands);
    Object.assign(m,circuit[start],{base:circuit[start].y,node:start>0&&start<exit?start:-1});
    for(let step=0;step<exit&&m.node!==target;step++){
      const aim=defenseAim(m,target);
      m.jump(aim.dx,aim.dz);
      assert.ok(m.flight);
      m.move(0,0,1.1);
    }
    assert.equal(m.node,target);
  }
});
