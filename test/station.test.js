import {modelProgress} from '../src/progress.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {parts,track,lanes,START} from '../src/route.js';
import {Motion,floorAt} from '../src/movement.js';
import {islands} from '../src/islands.js';
import {ask,cancel,replyPrefixes} from '../src/model.js';

test('prompt pieces preserve text and punctuation without unbounded geometry',()=>{
  assert.deepEqual(parts('Why is the sky blue?'),['Why',' is',' the',' sky',' blue','?']);
  for (const prompt of ['','🍂 🌕!','中文 محادثة','one two three '.repeat(20),'  a\t🐦 b?  ']) {
    const tiles=parts(prompt);
    assert.equal(tiles.join(''),prompt);
    assert.ok(tiles.length<=8);
  }
});
test('rails, pickups, side bridges and terrace all have a walkable floor',()=>{
  for(let s=4.5;s<=55.9;s+=.025){
    const p=track(s);
    assert.ok(Math.abs(floorAt(p.x,p.z,islands)-p.y)<.3);
  }
  for(let i=1;i<=8;i++)for(const p of lanes(i))assert.equal(floorAt(p.x,p.z,islands),p.y);
  for(const a of islands){
    const start=track(-a.z);
    for(let i=0;i<=100;i++)assert.ok(floorAt(start.x+(a.x-start.x)*i/100,a.z,islands)!==null);
  }
});
test('the last railway step onto Crown Terrace works in both directions',()=>{
  const m=new Motion(islands);
  Object.assign(m,track(51.5));
  m.move(0,-1,.3);
  assert.ok(m.z< -52&&m.y===6);
  m.move(0,1,.3);
  assert.ok(m.z> -51.74&&m.y<6);
});

test('no double jumps, tunneling through keyboard or walking off a bridge',()=>{
  const m=new Motion(islands);
  assert.equal(m.jump(),true);
  assert.equal(m.jump(),undefined);
  m.move(-1,0,1);
  assert.ok(m.x>-2.45);
  assert.equal(m.y,0);
  Object.assign(m,track(10));
  m.move(-1,0,1);
  assert.ok(Math.abs(m.x-track(10).x)<=1.56);
  m.reset();
  assert.equal(m.z,START.z);
});
test('reply prefixes retain subwords and punctuation, hiding split UTF-8, padding and EOS',()=>{
  const bytes=new TextDecoder();
  const tokenizer={
    all_special_ids:[0,2],
    decode:ids=>bytes.decode(Uint8Array.from(ids,Number)),
  };
  const answer='Hi 🌎!';
  const ids=[0n,...Array.from(new TextEncoder().encode(' '+answer+' '),BigInt),2n];
  assert.deepEqual(replyPrefixes(tokenizer,ids,answer),['H','Hi','Hi 🌎',answer]);
});
test('a local worker streams, keeps three turns, cancels and restarts',async t=>{
  let instance;
  class FakeWorker{
    constructor(){instance=this}
    postMessage(msg){this.input=msg}
    terminate(){this.ended=true}
    send(data){this.onmessage({data})}
  }
  const before=globalThis.Worker;
  globalThis.Worker=FakeWorker;
  t.after(()=>{cancel();globalThis.Worker=before});
  const updates=[],batches=[];
  const result=ask('question',Array.from({length:10},(_,i)=>i),x=>updates.push(x),x=>updates.push(x),tokens=>batches.push(tokens));
  assert.deepEqual(instance.input.history,[4,5,6,7,8,9]);
  instance.send({status:'Loading'});instance.send({text:'Hi'});
  assert.deepEqual(batches,[]);
  instance.send({answer:'Hi!',tokens:['Hi','Hi!']});
  assert.equal(await result,'Hi!');assert.deepEqual(updates,['Loading','Hi']);
  assert.deepEqual(batches,[['Hi','Hi!']]);
  const old=instance;
  const pending=ask('next');
  cancel();assert.equal(old.ended,true);
  await assert.rejects(pending,{name:'AbortError'});
  const retry=ask('new');assert.notEqual(old,instance);
  instance.send({error:'No connection'});
  await assert.rejects(retry,/No connection/);
});


test('a 20 KB/s download stays alive while duplicate byte counts do not reset the watchdog',()=>{
  let now=0;
  const messages=[];
  const progress=modelProgress(msg=>messages.push({now,...msg}),()=>now);
  for(now=0;now<=200000;now+=1000){
    progress({file:'model.onnx',status:'progress',loaded:now*20});
    assert.ok(now-messages.at(-1).now<120000);
  }
  assert.deepEqual(messages.filter(m=>m.status).map(m=>m.status),['Loading SmolLM2 · 0%','Loading SmolLM2 · 1%']);
  const n=messages.length;
  now+=180000;
  progress({file:'model.onnx',status:'progress',loaded:4000000});
  assert.equal(messages.length,n);
});
