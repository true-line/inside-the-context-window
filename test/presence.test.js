import test from 'node:test';
import assert from 'node:assert/strict';
import {idleLimit,serverIdleLimit,playClock} from '../src/presence.js';
import {createPeer} from '../src/characters.js';

test('only fresh play renews the idle deadline, even after a suspended tab wakes up',t=>{
  let now=0;
  t.mock.method(Date,'now',()=>now);
  const clock=playClock();
  assert.equal(idleLimit,300000);
  now=299999;
  assert.equal(clock.poll().active,false);
  clock.input();
  const report=clock.poll();
  assert.equal(report.active,true);
  clock.ack(report);
  assert.equal(clock.poll().active,false);
  now+=299999;
  assert.equal(clock.expired(),false);
  now++;
  clock.input();
  assert.equal(clock.expired(),true);
  assert.equal(clock.poll().active,false);
  clock.reset();
  assert.equal(clock.expired(),false);
});

test('activity stays pending until a sync that carried it succeeds',t=>{
  let now=0;
  t.mock.method(Date,'now',()=>now);
  const clock=playClock();
  clock.input();
  const failed=clock.poll();
  assert.equal(failed.active,true);
  assert.equal(clock.poll().active,true);
  const sent=clock.poll();
  clock.input();
  clock.ack(sent);
  assert.equal(clock.poll().active,true,'input during the request is kept');
  clock.ack(clock.poll());
  clock.ack(failed);
  assert.equal(clock.poll().active,false,'a stale ack does not bring activity back');
  assert.ok(serverIdleLimit>idleLimit);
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
  const versions=finishes(a).map(m=>m.version+(m.transparent?0:1));
  assert.ok(before.length>1);
  for(const alpha of [.8,.5,0]){
    a.fade(alpha);
    assert.deepEqual(finishes(a).map(m=>m.opacity),before.map(x=>x*alpha));
    assert.deepEqual(finishes(b).map(m=>m.opacity),before);
    // Opaque parts get one new shader so the fade is visible, not one per frame.
    assert.deepEqual(finishes(a).map(m=>m.version),versions);
  }
  a.dispose();b.dispose();
});
