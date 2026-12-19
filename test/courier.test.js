import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createCharacters,createPeer} from '../src/characters.js';

function meshes(root){
  const visible=[];
  root.traverseVisible(m=>{if(m.isMesh)visible.push(m)});
  return visible;
}

test('local and remote couriers wear matching removable gear without changing flight',()=>{
  const local=createCharacters(),peer=createPeer();
  assert.ok(!peer.princess);
  const original=meshes(local.player), princess=meshes(local.princess);
  const roles={scout:0x44fff4,healer:0x69f5a4,tank:0xffb444,engineer:0xbb97ff};
  for(const avatar of [local,peer]){
    const plain=meshes(avatar.player);
    assert.equal(plain.length,original.length);
    for(const [role,color] of Object.entries(roles)){
      avatar.setRole(role);
      const equipped=meshes(avatar.player);
      avatar.setRole(role);
      assert.deepEqual(meshes(avatar.player),equipped);
      const extra=equipped.filter(m=>!plain.includes(m));
      assert.ok(extra.length>0&&extra.length<=3);
      assert.ok(extra.some(m=>new T.Color().fromBufferAttribute(m.geometry.attributes.color,0).getHex()===color));
      avatar.animate(1,.016,1,true,false,true);
      assert.ok(meshes(avatar.player).some(m=>m.isInstancedMesh));
      avatar.animate(2,.016,0,true,false,true,true);
      assert.deepEqual(meshes(avatar.player),equipped);
      avatar.setRole(null);
      avatar.animate(3,.016,0,false,false);
      assert.deepEqual(meshes(avatar.player),plain);
    }
  }
  assert.deepEqual(meshes(local.princess),princess);
  peer.dispose();
});

test('switching roles and leaving release owned resources once and spare caller attachments',()=>{
  const peer=createPeer(),scene=new T.Scene(),tag=new T.Mesh();
  scene.add(peer.player);
  const disposal=new Map();
  function watch(item){
    if(disposal.has(item))return;
    disposal.set(item,0);
    item.addEventListener('dispose',()=>disposal.set(item,disposal.get(item)+1));
  }
  for(const role of ['scout','tank']){
    peer.setRole(role);
    peer.player.traverse(m=>{
      if(!m.isMesh)return;
      watch(m.geometry);watch(m.material);
      if(m.isInstancedMesh)watch(m);
    });
  }
  peer.player.add(tag);
  tag.geometry.addEventListener('dispose',()=>assert.fail('tag belongs to the caller'));
  peer.dispose();peer.dispose();
  assert.equal(peer.player.parent,null);
  for(const count of disposal.values())assert.equal(count,1);
});
