import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {FieldContact,FieldPower,FieldRelay} from '../src/field.js';
import worker from '../src/server.js';
import {validName,friendly} from '../src/conduct.js';
import {idleGrace} from '../src/presence.js';

const origin='https://station.example',pose=[-.62,0,1.33,2.86,0,0,0,0];
const auth=({id,key})=>({id,key});
function setup(t){
  const database=new DatabaseSync(':memory:');
  t.after(()=>database.close());
  const folder=new URL('../drizzle/',import.meta.url);
  for(const file of readdirSync(folder).filter(f=>f.endsWith('.sql')).sort()){
    database.exec(readFileSync(new URL(file,folder),'utf8'));
  }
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
  const request=async (data,status=200,user)=>{
    const res=await worker.fetch(new Request(origin+'/api/room',{
      method:'POST',body:JSON.stringify({pose,...data}),
      headers:{origin,'content-type':'application/json',...(user?{'oai-authenticated-user-id':user}:{})}
    }),{DB});
    const value=await res.json();
    assert.equal(res.status,status,value.error);
    assert.equal(res.headers.get('cache-control'),'no-store');
    return value;
  };
  const join=(name,role='scout',status)=>request({op:'join',name,role,guest:crypto.randomUUID(),team:'grok'},status);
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
  assert.deepEqual({...state.peers.find(p=>p.id===a.id)},{name:'Ana',role:'tank',team:'grok',pose:move,id:a.id});
  assert.ok(!JSON.stringify(state).includes(a.key));
  assert.notEqual(database.prepare('SELECT session_hash FROM couriers WHERE id=?').get(a.id).session_hash,a.key);
  const msg={op:'say',...auth(a),to:b.id,robot:'Rendezvous at Memory Grove?'};
  await request(msg);
  await request(msg,409);
  const messages=(await sync(b)).messages;
  assert.equal(messages.length,1);
  assert.equal(messages[0].body,msg.robot);
  assert.equal(messages[0].sender,a.id);
  assert.deepEqual((await sync(c)).messages,[]);
  assert.deepEqual((await sync(a)).messages,[]);
  await sync({id:b.id,key:a.key},401);
  await request({op:'leave',...auth(a)});
  assert.equal((await sync(b)).peers.length,1);
  assert.deepEqual((await sync(b)).messages,[]);
});

test('the room relays only the sender’s field bit alongside movement and accepts older tabs',async t=>{
  let now=2e9;
  t.mock.method(Date,'now',()=>now);
  const {request,join}=setup(t);
  const a=await join('Nova'),b=await join('Star');
  const run=(who,extra,status)=>request({op:'sync',...auth(who),pose:[...pose,...extra]},status);
  for(const bad of [[true],[-1],[.5],[2],[1,0],['1']])await run(a,bad,400);
  const older=(await run(a,[1])).peers[0];
  assert.deepEqual(older.pose,pose);
  now+=200;
  const other=(await run(b,[0])).peers[0];
  assert.equal(other.age,200);
  assert.equal(other.team,'grok');
  assert.deepEqual(other.pose,[...pose,1]);
  await run(a,[0]);
  assert.equal((await run(b,[])).peers[0].pose[8],0);
});

test('sessions expire, names become available and stale messages cannot be replayed',async t=>{
  let now=2e9;
  t.mock.method(Date,'now',()=>now);
  const {join,sync,request}=setup(t);
  const a=await join('Ana'),b=await join('Bo');
  await join('ANA','tank',409);
  await request({op:'say',...auth(a),to:b.id,robot:'Greetings, unit!'});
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
  const msg={op:'say',...auth(a),to:b.id};
  await request({...msg,text:'hello'},400);
  await request({...msg,text:'hello',robot:'Greetings, unit!'},400);
  for(const robot of ['',null,4,'i hate you','f u c k','i will hurt you','I will shoot you','555 888 9999','x'.repeat(209)]){
    await request({...msg,robot},400);
  }
  await request({...msg,id:b.id,key:a.key,to:a.id,robot:'Greetings!'},409);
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
    assert.ok(friendly(text),text);
  }
  for(const name of ['Scout 2','Priya','José','맑은날','Cass','Tank_3'])assert.ok(validName(name),name);
});

test('first pick any day, one Sunday switch, and a missed Sunday keeps the original team',async t=>{
  let now=Date.parse('2026-01-03T23:59:59.999Z');
  t.mock.method(Date,'now',()=>now);
  const {request,sync}=setup(t);
  const guest=crypto.randomUUID();
  const submit=(team,status=200)=>request({op:'join',guest,name:'Nova',role:'tank',team},status);
  const check=()=>request({op:'team',guest});
  assert.equal((await check()).canPick,true);
  await submit(undefined,400);
  await submit('constructor',400);
  const first=await submit('claude');
  const change=(team,status=200)=>request({op:'profile',...auth(first),name:'River',guest,role:'scout',team},status);
  assert.equal(first.team,'claude');
  assert.equal((await check()).refreshIn,1);
  await change('cline',409);
  assert.equal((await change('claude')).name,'River');
  now++;
  assert.equal((await check()).canPick,true);
  assert.equal((await change('claude')).role,'scout');
  assert.equal((await check()).canPick,true);
  assert.equal((await change('qwen')).team,'qwen');
  assert.equal((await check()).canPick,false);
  await change('kilo',409);
  assert.equal((await sync(first)).team,'qwen');
  await request({op:'leave',...auth(first)});
  await submit('deepseek',409);
  now=Date.parse('2026-01-12T00:00:00Z');
  assert.equal((await check()).canPick,false);
  await submit('kilo',409);
  assert.equal((await submit('qwen')).team,'qwen');
  now=Date.parse('2026-01-18T03:00:00Z');
  assert.equal((await submit('hermes')).team,'hermes');
  assert.equal((await check()).nextSunday,Date.parse('2026-01-25T00:00:00Z'));
});

test('identity spans sessions, hides member keys, and updates connected couriers together',async t=>{
  let now=Date.parse('2026-01-03T23:59:59Z');
  t.mock.method(Date,'now',()=>now);
  const {request,sync,database}=setup(t);
  const guest=crypto.randomUUID(),other=crypto.randomUUID();
  const join={op:'join',guest,name:'Lou',team:'kilo',role:'engineer'};
  const a=await request(join,200,'account-A');
  await request({...join,guest:other,name:'Jo',team:'devin'},409,'account-A');
  const b=await request({...join,guest:other,name:'Bo'},200,'account-A');
  await request({...join,name:'Mo',team:'codex'},200,'account-B');
  const guestView=await request({op:'team',guest});
  assert.equal(guestView.team,null);
  assert.equal(guestView.account,false);
  assert.equal((await request({op:'team',guest},200,'account-A')).account,true);
  assert.equal((await request({op:'team',guest},200,'account-B')).team,'codex');
  now+=1000;
  const rename={...join,op:'profile',...auth(a),team:'mistral'};
  await request(rename,409,'account-B');
  assert.equal((await request(rename,200,'account-A')).team,'mistral');
  const state=await sync(b);
  assert.equal(state.team,'mistral');
  assert.equal(state.peers.find(p=>p.id===a.id).team,'mistral');
  assert.equal(state.peers.find(p=>p.name==='Mo').team,'codex');
  const key=database.prepare('SELECT member FROM couriers WHERE id=?').get(a.id).member;
  for(const secret of [key,guest,other,'account-A','account-B'])assert.ok(!JSON.stringify(state).includes(secret));
});

test('a failed join or name change does not spend a pick, even at the Sunday boundary',async t=>{
  let now=Date.parse('2026-01-03T23:59:58Z');
  t.mock.method(Date,'now',()=>now);
  const {request,join}=setup(t);
  await join('Taken');
  const guest=crypto.randomUUID();
  const value={op:'join',guest,team:'codex',name:'Taken',role:'healer'};
  await request(value,409);
  assert.equal((await request({op:'team',guest})).team,null);
  const player=await request({...value,name:'Pip',team:'freehand'});
  now+=2000;
  await request({...value,op:'profile',...auth(player)},409);
  assert.equal((await request({op:'team',guest})).team,'freehand');
  const second=await request({...value,name:'Luna',team:'copilot'});
  assert.equal(second.team,'copilot');
  await request({...value,name:'Sol',team:'minimax'},409);
  await request({...value,op:'profile',...auth(player),name:'Pip',team:'freehand'},409);
  assert.equal((await request({op:'team',guest})).team,'copilot');
});

for(const scenario of ['last charge','release after contact','release before response']){
  test('two couriers relay a push once on '+scenario,async t=>{
    const {request,join}=setup(t);
    const sender=await join('Nova'),recipient=await join('Pip');
    const send=(user,pose)=>request({op:'sync',...auth(user),pose});
    const power=new FieldPower(),relay=new FieldRelay();
    const outgoing=new FieldContact(),incoming=new FieldContact();
    const runner=(x,speed)=>[x,0,0,0,speed,0,0,0,+power.active];
    const target=[0,0,0,0,0,0,0,0,0];
    const receive=async()=> (await send(recipient,target)).peers[0].pose;
    power.toggle();
    if(scenario==='last charge')power.update(5.1);
    await send(recipient,target);
    const start=relay.publish(runner(-1.3,0),0);
    await send(sender,start);
    outgoing.sample(start,target,0);
    incoming.sample(target,await receive(),0);

    // Movement happens between sending the request and applying its response.
    const reply=await send(sender,relay.publish(start,.15));
    relay.moved(runner(-.9,1));
    const local=relay.sample(runner(-.9,scenario==='release before response'?0:1));
    assert.equal(outgoing.sample(local,reply.peers[0].pose,.23)?.kind,'push');
    relay.contact(local,.23);
    power.drain(1.2);
    assert.equal(power.active,scenario!=='last charge');

    const current=scenario==='last charge'?runner(-.3,1):runner(-.9,0);
    await send(sender,relay.publish(current,.38));
    const contact=await receive();
    assert.deepEqual(incoming.sample(target,contact,.38),{kind:'hit',dx:1,dz:0});
    assert.equal(contact[0],-.9);
    await send(sender,relay.publish(current,.53));
    const next=await receive();
    assert.deepEqual(next,current);
    assert.equal(incoming.sample(target,next,.53),undefined);
  });
}

test('a returning account restores its last saved courier without spending a Sunday switch',async t=>{
  let now=Date.parse('2026-01-03T23:59:59Z');
  t.mock.method(Date,'now',()=>now);
  const {request}=setup(t);
  const guest=crypto.randomUUID();
  const user='account-A';
  const setupData={guest,name:'Nova',team:'kilo',role:'engineer'};
  const a=await request({op:'join',...setupData},200,user);
  await request({op:'leave',...auth(a)});
  now+=1000;
  const check=(id=user)=>request({op:'team',guest:crypto.randomUUID()},200,id);
  assert.deepEqual((await check()).profile,{name:'Nova',role:'engineer'});
  assert.equal((await check()).team,'kilo');
  assert.equal((await check('account-B')).profile,null);
  assert.equal((await request({op:'team',guest})).profile,null);
  const b=await request({op:'join',...setupData,guest:crypto.randomUUID()},200,user);
  await request({...setupData,op:'profile',...auth(b),name:'Vega',role:'healer'},200,user);
  assert.deepEqual((await check()).profile,{name:'Vega',role:'healer'});
  assert.equal((await check()).canPick,true);
  await request({...setupData,op:'profile',...auth(b),team:'codex'},200,user);
  assert.equal((await check()).canPick,false);
});

test('same-name transfer rotates the session, protects messages and keeps the other tab',async t=>{
  const {request,sync}=setup(t);
  const join=(name,status=200,user='account-A',team='qwen')=>request({
    op:'join',guest:crypto.randomUUID(),name,role:'engineer',team},status,user);
  const a=await join('Nova'),other=await join('Vega');
  await join('NOVA',409,'account-B');
  await join('Nova',409,'account-A','grok');
  await join('Lyra',409);
  await request({op:'say',...auth(other),to:a.id,robot:'Greetings, unit!'});
  const moved=await join('nova');
  assert.notEqual(moved.id,a.id);
  assert.notEqual(moved.key,a.key);
  await sync(a,401);
  await request({op:'leave',...auth(a)});
  assert.deepEqual((await sync(moved)).messages,[]);
  assert.deepEqual((await sync(other)).peers.map(p=>p.id),[moved.id]);
  await request({op:'leave',...auth(moved)});
  await join('Nova',200,'account-B');
  await join('Nova',409);
});

test('guest tabs share one team, two seats and the last successful profile',async t=>{
  const {request,join,sync}=setup(t);
  const guest=crypto.randomUUID();
  const add=(name,status=200)=>request({op:'join',guest,name,team:'devin',role:'healer'},status);
  const first=await add('Nova');
  await add('Lyra');
  await add('Vega',409);
  assert.deepEqual((await request({op:'team',guest})).profile,{name:'Lyra',role:'healer'});
  await request({op:'join',guest,name:'Nova',team:'mistral',role:'tank'},409);
  await sync(first);
  for(let i=0;i<10;i++)await join('Guest '+i);
  await add('Nova');
  await sync(first,401);
  await join('Nova','tank',409);
});

test('heartbeats alone cannot keep a courier, name or seat after five minutes',async t=>{
  let now=Date.parse('2026-01-03T00:00:00Z');
  t.mock.method(Date,'now',()=>now);
  const {join,request,sync}=setup(t);
  const idle=await join('Nova'),active=await join('Vega');
  const pulse=(player,playing,status=200)=>request({op:'sync',...auth(player),active:playing},status);
  // The server allows a short grace past the client's five minutes for late polls.
  for(let i=0;i<29;i++){
    now+=10000;
    await pulse(idle,false);
    await pulse(active,true);
  }
  for(let i=0;i<idleGrace/5000;i++){
    now+=5000;
    await pulse(idle,false);
    await pulse(active,true);
  }
  now+=9999;
  assert.equal((await pulse(active,false)).peers[0].id,idle.id);
  now++;
  assert.deepEqual((await pulse(active,false)).peers,[]);
  await pulse(idle,true,401);
  const fresh=await join('Nova');
  assert.deepEqual((await sync(active)).peers.map(p=>p.id),[fresh.id]);
});

test('play reported on the poll after five minutes keeps the courier',async t=>{
  let now=Date.parse('2026-01-03T00:00:00Z');
  t.mock.method(Date,'now',()=>now);
  const {join,request}=setup(t);
  const late=await join('Nova'),other=await join('Vega');
  const pulse=(player,playing,status=200)=>request({op:'sync',...auth(player),active:playing},status);
  for(let i=0;i<30;i++){
    now+=10000;
    await pulse(late,false);
    await pulse(other,true);
  }
  // Input just before the client limit arrives a poll later, past five minutes.
  now+=2000;
  await pulse(late,true);
  assert.deepEqual((await pulse(other,true)).peers.map(p=>p.id),[late.id]);
});

test('couriers saved by an older worker without a play time can still sync',async t=>{
  const {join,sync,database}=setup(t);
  const a=await join('Nova'),b=await join('Vega');
  database.prepare('UPDATE couriers SET played=NULL WHERE id=?').run(a.id);
  assert.deepEqual((await sync(a)).peers.map(p=>p.id),[b.id]);
  assert.deepEqual((await sync(b)).peers.map(p=>p.id),[a.id]);
  assert.notEqual(database.prepare('SELECT played FROM couriers WHERE id=?').get(a.id).played,null);
});
