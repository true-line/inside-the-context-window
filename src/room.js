import {friendly,roles,validName} from './conduct.js';
import {radioPhrases} from './model.js';

const ttl=45000, visible=15000, bubbleLife=18000;
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const error=(message,status=400)=>reply({error:message},status);
const expired=()=>error('Connection expired. Join again to reconnect.',401);
const uuid=value=>typeof value==='string'&&/^[0-9a-f-]{36}$/.test(value);
const poseLimits=[80,45,90,Math.PI+.01,1,1,1,1];

function poseJSON(pose){
  if(!Array.isArray(pose)||pose.length!==poseLimits.length)return;
  if(pose.some((n,i)=>!Number.isFinite(n)||Math.abs(n)>poseLimits[i]||(i>=4&&n<0)))return;
  return JSON.stringify(pose);
}
async function sessionHash(key){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}

// Each tab gets a secret so players cannot poll another courier's inbox by public ID.
export async function room(request,db){
  if(!db)return error('Multiplayer is unavailable here.',503);
  if(!request.headers.get('Content-Type')?.startsWith('application/json'))return error('Expected JSON.',415);
  if(Number(request.headers.get('Content-Length'))>4096)return error('Request too large.',413);
  const body=await request.text();
  if(body.length>4096)return error('Request too large.',413);
  let data;
  try{data=JSON.parse(body);}catch{return error('Invalid request.');}
  if(!data||typeof data.op!=='string')return error('Invalid request.');
  const now=Date.now(),{op,role}=data;
  const sql=(query,...args)=>db.prepare(query).bind(...args);
  const joining=op==='join';
  const id=joining?crypto.randomUUID():data.id;
  const key=joining?crypto.randomUUID():data.key;
  if(!uuid(key)||!uuid(id))return expired();
  const hash=await sessionHash(key);
  const auth=[id,hash,now-ttl];
  const player='id=? AND session_hash=? AND seen>?';
  if(op==='leave'){
    await sql('DELETE FROM couriers WHERE '+player,...auth).run();
    return reply({left:true});
  }
  if(op==='say'){
    if(!uuid(data.to)||data.to===id)return error('Select another courier.');
    const prefix=radioPhrases[role];
    if(!roles.includes(role)||typeof data.text!=='string')return error('Select a robot voice.');
    const tag=prefix.find(s=>data.text.startsWith(s));
    if(!tag)return error('Check the message before sending.');
    const message=data.text.slice(tag.length);
    if(message.length>160||!friendly(message)||!friendly(data.text))return error('Keep chat friendly and leave out contact details.');
    const sent=await sql(`INSERT INTO transmissions(sender,recipient,body,sent)
      SELECT id,?,?,? FROM couriers WHERE ${player} AND role=?
      AND EXISTS (SELECT 1 FROM couriers WHERE id=? AND seen>?)
      AND NOT EXISTS (SELECT 1 FROM transmissions WHERE sender=? AND sent>?)
      RETURNING id`,data.to,data.text,now,...auth,role,data.to,now-visible,id,now-2000).first();
    if(!sent)return error('Wait a moment and check that your teammate is online.',409);
    return reply({sent:true});
  }
  const pose=poseJSON(data.pose);
  if(!pose)return error('Invalid position.');
  const statements=[];
  if(joining||op==='profile'){
    const name=typeof data.name==='string'?data.name.normalize('NFKC').trim().replace(/ +/g,' '):'';
    if(!validName(name))return error('Choose a friendly name with up to 16 letters or numbers.');
    if(!roles.includes(role))return error('Choose a role.');
    const fields=[name,name.toLowerCase(),role,pose,now];
    statements.push(sql('DELETE FROM couriers WHERE seen<=?',now-ttl));
    statements.push(joining?
      sql(`INSERT OR IGNORE INTO couriers(id,session_hash,name,name_key,role,pose,seen)
        SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM couriers)<12 RETURNING name,role`,id,hash,...fields):
      sql(`UPDATE OR IGNORE couriers SET name=?,name_key=?,role=?,pose=?,seen=?
        WHERE ${player} RETURNING name,role`,...fields,...auth));
  }else if(op==='sync'){
    statements.push(sql('UPDATE couriers SET pose=?,seen=? WHERE '+player+' RETURNING name,role',pose,now,...auth));
  }else return error('Unknown action.');

  const result=await db.batch([...statements,
    sql(`SELECT id,name,role,pose FROM couriers WHERE seen>? AND id<>?
      AND EXISTS (SELECT 1 FROM couriers WHERE ${player}) ORDER BY id`,now-visible,id,...auth),
    sql(`SELECT id,sender,body,sent FROM transmissions WHERE recipient=? AND sent>?
      AND EXISTS (SELECT 1 FROM couriers WHERE ${player}) ORDER BY sent`,id,now-bubbleLife,...auth),
    sql('DELETE FROM transmissions WHERE sent<=?',now-bubbleLife)
  ]);
  const self=result.at(-4).results[0];
  if(!self)return op==='sync'?expired():error('Name taken or station full. Try another name or play solo.',409);
  const peers=result.at(-3).results.map(p=>({...p,pose:JSON.parse(p.pose)}));
  const messages=result.at(-2).results.map(m=>({...m,age:now-m.sent}));
  return reply({id,...(joining?{key}:{}),...self,peers,messages});
}
