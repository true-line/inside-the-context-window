import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {archive} from '../src/archive.js';
import {islands} from '../src/islands.js';
import {Motion} from '../src/movement.js';

function setup(t){
  // Stub only the terrace sign's canvas and scenery, keeping the real book groups.
  const context={clearRect(){},fillText(){}};
  globalThis.document={createElement:()=>({getContext:()=>context})};
  t.after(()=>{delete globalThis.document});
  const scene=new T.Scene();
  const shadows=[];
  const library=archive(scene,{shadow:(x,z,w,d,opacity,y)=>{
    const s=new T.Object3D();s.position.set(x,y,z);shadows.push(s);return s;
  },glow:()=>new T.Object3D(),soft(){},block(){}});
  const books=scene.children.filter(child=>child.isGroup);
  const m=new Motion(islands);
  const grove=islands[0];
  Object.assign(m,{x:grove.x,y:grove.y,base:grove.y,z:grove.z});
  return {library,books,m,shadows};
}

test('only airborne contact with the animated book catches its live exchange',t=>{
  const {library,books,m}=setup(t);
  const entry={prompt:'Why?'};
  library.add(entry);
  const time=4;
  assert.equal(library.update(time),undefined);
  assert.equal(books[0].visible,true);
  m.x=books[0].position.x;
  m.z=books[0].position.z;
  assert.equal(library.update(time,m),undefined);
  assert.equal(library.update(time,{...m,air:true,y:m.y+4}),undefined);
  m.jump();
  m.move(0,0,.25);
  assert.equal(library.update(time+.25,m),entry);
  assert.equal(books[0].visible,false);
  assert.equal(library.update(time+.26,m),undefined);
  entry.reply='Because.';
  assert.equal(library.memories[0].reply,'Because.');
  library.add({prompt:'Why?'});
  library.update(time+.27);
  assert.equal(books[0].visible,true);
  assert.equal(books[1].visible,false);
  assert.equal(library.memories[1],entry);
});

test('a jump away from books misses, and a jump through two catches only one',t=>{
  const {library,books,m}=setup(t);
  const first={prompt:'First'}, second={prompt:'Second'};
  library.add(first);
  library.add(second);
  m.jump();
  m.move(0,0,.25);
  assert.equal(library.update(.25,m),undefined);
  const approach=i=>{m.x=books[i].position.x;m.z=books[i].position.z};
  approach(1);
  assert.equal(library.update(.26,m),first);
  approach(0);
  library.update(.27);
  assert.equal(library.update(.28,m),undefined);
  assert.equal(books[0].visible,true);
  m.move(0,0,.5);
  assert.equal(m.air,false);
  library.update(.75,m);
  approach(0);
  m.jump();
  m.move(0,0,.25);
  assert.equal(library.update(1,m),second);
  assert.equal(books.some(b=>b.visible),false);
  assert.deepEqual(library.memories,[second,first]);
});

test('book shadows stay on the paving beneath the orbit and vanish on pickup',t=>{
  const {library,books,m,shadows}=setup(t);
  library.add({prompt:'Orbit'});
  for(const time of [0,1,3,9]){
    library.update(time,m);
    const {x,z}=books[0].position;
    assert.equal(shadows[0].visible,true);
    assert.deepEqual(shadows[0].position.toArray(),[x,m.base+.036,z]);
    assert.equal(shadows[1].visible,false);
  }
  m.x=books[0].position.x;m.z=books[0].position.z;m.jump();m.move(0,0,.27);
  library.update(9.27,m);
  assert.equal(shadows[0].visible,false);
});
