import test from 'node:test';
import assert from 'node:assert/strict';
import {circuit,destination,exit,links,nodeAt,radius} from '../src/circuit.js';
import {Motion,floorAt} from '../src/movement.js';
import {islands} from '../src/islands.js';

function spawn(i){
  const m=new Motion(islands),p=circuit[i];
  Object.assign(m,{x:p.x,y:p.y,z:p.z,base:p.y,node:nodeAt(p.x,p.z)});
  return m;
}

test('every link is jumpable both ways, including both branches',()=>{
  for(const [a,b] of links)for(const [i,j] of [[a,b],[b,a]]){
    const m=spawn(i),p=circuit[j];
    assert.equal(floorAt(m.x,m.z,islands),m.y);
    assert.ok(m.jump(p.x-m.x,p.z-m.z));
    assert.equal(m.flight.to,j);
    assert.equal(m.jump(),undefined);
    m.move(0,0,.36);
    assert.ok(m.air&&m.y>Math.max(circuit[i].y,p.y));
    for(let k=0;k<90&&m.air;k++)m.move(0,0,1/60);
    assert.equal(m.air,false);
    assert.equal(m.flight,null);
    assert.ok(Math.hypot(m.x-p.x,m.y-p.y,m.z-p.z)<1e-6);
  }
});

test('jump alone completes the path from either end, never stranding the courier',()=>{
  for(const start of [0,exit]){
    const m=spawn(start);
    for(let i=1;i<=11;i++){
      assert.ok(m.jump());
      m.move(0,0,1.3);
      assert.equal(m.node<0,i===11);
    }
    assert.equal(m.z,circuit[exit-start].z);
  }
});

test('the fork follows the left or right input and grounded movement stops at the rim',()=>{
  assert.equal(destination(2,-1,0),3);
  assert.equal(destination(2,1,0),4);
  const m=spawn(3);
  m.move(-1,0,1);
  assert.ok(Math.abs(m.x-circuit[3].x)<=radius);
  m.jump();
  m.move(0,0,.2);
  m.reset();
  assert.equal(m.node,-1);
  assert.equal(m.flight,null);
  assert.equal(m.air,false);
});
