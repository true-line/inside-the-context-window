import test from 'node:test';
import assert from 'node:assert/strict';
import {idleLimit,playClock} from '../src/presence.js';
import {createPeer} from '../src/characters.js';

test('only fresh play renews the idle deadline, even after a suspended tab wakes up',t=>{
  let now=0;
  t.mock.method(Date,'now',()=>now);
  const clock=playClock();
  assert.equal(idleLimit,300000);
  now=299999;
  assert.equal(clock.poll(),false);
  clock.input();
  assert.equal(clock.poll(),true);
  assert.equal(clock.poll(),false);
  now+=299999;
  assert.equal(clock.expired(),false);
  now++;
  clock.input();
  assert.equal(clock.expired(),true);
  assert.equal(clock.poll(),false);
  clock.reset();
  assert.equal(clock.expired(),false);
});

test('fading a departed courier leaves the other suit and its gear intact',()=>{
  const a=createPeer(),b=createPeer();
  a.setRole('healer');b.setRole('healer');
  const finishes=peer=>{
    const set=new Set();
    peer.player.traverse(node=>{if(node.isMesh)set.add(node.material);});
    return [...set];
  };
  const before=finishes(a).map(m=>m.opacity);
  assert.ok(before.length>1);
  for(const alpha of [.8,.5,0]){
    a.fade(alpha);
    assert.deepEqual(finishes(a).map(m=>m.opacity),before.map(x=>x*alpha));
    assert.deepEqual(finishes(b).map(m=>m.opacity),before);
  }
  a.dispose();b.dispose();
});
