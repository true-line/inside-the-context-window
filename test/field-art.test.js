import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createPeer} from '../src/characters.js';
import {createField} from '../src/field-art.js';
import {teams} from '../src/teams.js';

test('one team-colored shell follows the courier without changing picking or ownership',()=>{
  const peer=createPeer(), {player}=peer;
  const before=player.children.length;
  const field=createField(player);
  const shell=player.children.at(-1);
  assert.equal(player.children.length,before+1);
  assert.equal(shell.visible,false);
  assert.equal(shell.material.depthWrite,false);
  player.position.set(3,2,-4);
  player.updateMatrixWorld(true);
  field.update(2,true,false);
  assert.ok(shell.visible);
  assert.deepEqual(shell.getWorldPosition(new T.Vector3()),new T.Vector3(3,2.64,-4));
  const ray=new T.Raycaster(new T.Vector3(3,2.64,0),new T.Vector3(0,0,-1));
  const hits=ray.intersectObject(player,true);
  assert.ok(hits.length&&!hits.some(h=>h.object===shell));
  const {primary,glow}=shell.material.uniforms;
  const original=primary.value.clone();
  for(const team of Object.values(teams)){
    field.setTeam(team);
    assert.deepEqual(primary.value,new T.Color(team.primary));
    assert.deepEqual(glow.value,new T.Color(team.glow));
  }
  field.setTeam(null);
  assert.deepEqual(primary.value,original);
  let releases=0;
  shell.geometry.addEventListener('dispose',()=>releases++);
  shell.material.addEventListener('dispose',()=>releases++);
  field.dispose();field.dispose();
  assert.equal(player.children.length,before);
  peer.dispose();
  assert.equal(releases,2);
});

test('impacts fade and neither hiding nor reduced motion queues a later ripple',()=>{
  const player=new T.Group(),field=createField(player);
  const shell=player.children[0], {sweep,hit}=shell.material.uniforms;
  field.update(1,true,false);
  field.impact();field.update(1.01,true,false);
  assert.equal(hit.value,1);
  field.update(1.23,true,false);
  assert.ok(hit.value>0&&hit.value<1);
  field.update(1.55,true,false);
  assert.equal(hit.value,0);
  field.impact();field.update(1.6,false,false);
  assert.equal(shell.visible,false);
  field.update(1.7,true,false);
  assert.equal(hit.value,0);
  field.update(2,true,true);
  const frozen=sweep.value.clone();
  field.impact();field.update(2.1,true,true);
  assert.deepEqual(sweep.value,frozen);
  assert.equal(hit.value,0);
  field.update(2.2,true,false);
  assert.notDeepEqual(sweep.value,frozen);
  assert.equal(hit.value,0);
  field.dispose();
});
