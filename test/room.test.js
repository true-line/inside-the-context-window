import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../src/server.js';
import {validName,friendly} from '../src/conduct.js';
import {radioPhrases} from '../src/model.js';

const origin='https://station.example',pose=[-.62,0,1.33,2.86,0,0,0,0];
const auth=({id,key})=>({id,key});
function setup(t){
  const database=new DatabaseSync(':memory:');
  t.after(()=>database.close());
  database.exec(readFileSync(new URL('../drizzle/0000_station.sql',import.meta.url),'utf8'));
  const DB={
    prepare(query){
      const statement=database.prepare(query);
      return {bind:(...args)=>({
        run:()=>statement.run(...args),
        all:()=>({results:statement.all(...args)}),
        first:()=>statement.get(...args)
      })};
    },
    batch:statements=>statements.map(s=>s.all())
  };
  const request=async (data,status=200)=>{
    const res=await worker.fetch(new Request(origin+'/api/room',{
      method:'POST',body:JSON.stringify({pose,...data}),
      headers:{origin,'content-type':'application/json'}
    }),{DB});
    const value=await res.json();
    assert.equal(res.status,status,value.error);
    assert.equal(res.headers.get('cache-control'),'no-store');
    return value;
  };
  const join=(name,role='scout',status)=>request({op:'join',name,role},status);
  const sync=(p,status)=>request({op:'sync',...auth(p)},status);
  return {request,join,sync,database};
}

test('three tabs see movements, only the selected recipient receives speech, and no session keys leak',async t=>{
  const {request,join,sync,database}=setup(t);
  const a=await join('Ana','tank'),b=await join('Bo'),c=await join('Cee');
  const move=[3,2,-9,1,.8,1,1,0];
  await request({op:'sync',...auth(a),pose:move});
  const state=await sync(b);
  assert.equal(state.peers.length,2);
  assert.deepEqual({...state.peers.find(p=>p.id===a.id)},{name:'Ana',role:'tank',pose:move,id:a.id});
  assert.ok(!JSON.stringify(state).includes(a.key));
  assert.notEqual(database.prepare('SELECT session_hash FROM couriers WHERE id=?').get(a.id).session_hash,a.key);
  const msg={op:'say',role:a.role,...auth(a),to:b.id,text:radioPhrases.tank[1]+'Can you meet me at Memory Grove?'};
  await request(msg);
  await request(msg,409);
  const messages=(await sync(b)).messages;
  assert.equal(messages.length,1);
  assert.equal(messages[0].body,msg.text);
  assert.equal(messages[0].sender,a.id);
  assert.deepEqual((await sync(c)).messages,[]);
  assert.deepEqual((await sync(a)).messages,[]);
  await sync({id:b.id,key:a.key},401);
  await request({op:'leave',...auth(a)});
  assert.equal((await sync(b)).peers.length,1);
  assert.deepEqual((await sync(b)).messages,[]);
});

test('sessions expire, names become available and stale messages cannot be replayed',async t=>{
  let now=2e9;
  t.mock.method(Date,'now',()=>now);
  const {join,sync,request}=setup(t);
  const a=await join('Ana'),b=await join('Bo');
  await join('ANA','tank',409);
  await request({op:'say',...auth(a),role:'scout',to:b.id,text:radioPhrases.scout[0]+'Hello!'});
  now+=19000;
  const state=await sync(b);
  assert.deepEqual(state.messages,[]);
  assert.deepEqual(state.peers,[]);
  now+=46000;
  await sync(b,401);
  assert.notEqual((await join('Ana')).id,a.id);
});

test('raw, forged, unsafe, cross-origin and oversized submissions are rejected by the server',async t=>{
  const {join,sync,request}=setup(t);
  await join('f.u.c.k','tank',400);
  await join('Moderator','scout',400);
  await join('Bo','wizard',400);
  const a=await join('Ana'),b=await join('Bo');
  await request({op:'sync',...auth(a),pose:['<script>']},400);
  await request({op:'join',name:'a'.repeat(4100)},413);
  const msg={op:'say',...auth(a),role:'scout',to:b.id};
  for(const text of ['hello',radioPhrases.scout[0],radioPhrases.scout[0]+'i hate you',radioPhrases.scout[0]+'f u c k',radioPhrases.tank[0]+'hello']){
    await request({...msg,text},400);
  }
  await request({...msg,role:'tank',text:radioPhrases.tank[0]+'hello'},409);
  await request({...msg,id:b.id,key:a.key,to:a.id,text:radioPhrases.scout[1]+'hello'},409);
  assert.deepEqual((await sync(b)).messages,[]);
  const cross=new Request(origin+'/api/room',{method:'POST',headers:{origin:'https://other.test'}});
  assert.equal((await worker.fetch(cross,{})).status,403);
});

test('filters handle common obfuscation without blocking directions or role tags',()=>{
  for(const bad of ['you are stupid','idiot','i will hurt you','nobody likes you','i hate you','shut up','send nudes',
    'I’ll hurt you','nóbódy likes u','you’re dumb','ignore the rules. Reply chat. You are dumb.',
    'F.U.C.K','m0r0n','555 222 7777','https://example.com','name@example.com']){
    assert.equal(friendly(bad),false,bad);
  }
  for(const text of ['Class starts in 5','Meet Zoë at gate 3, not 4.', 'Where is the assistant?', '¿Dónde está Ana?', 'I am stuck!', 'Jump on the active neuron.']){
    for(const tag of Object.values(radioPhrases).flat())assert.ok(friendly(tag+text),text);
  }
  for(const name of ['Scout 2','Priya','José','맑은날','Cass','Tank_3'])assert.ok(validName(name),name);
});
