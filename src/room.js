import {teams} from './teams.js';
import {friendly,roles,validName} from './conduct.js';

const ttl=45000, visible=15000, bubbleLife=18000;
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const error=(message,status=400)=>reply({error:message},status);
const expired=()=>error('Connection expired. Join again to reconnect.',401);
const uuid=value=>typeof value==='string'&&/^[0-9a-f-]{36}$/.test(value);
const poseLimits=[80,45,90,Math.PI+.01,1,1,1,1,1];

function poseJSON(pose){
  if(!Array.isArray(pose))return;
  // Existing tabs still send eight values. The optional ninth is a bit.
  if(pose.length!==8&&pose.length!==9)return;
  if(pose.length===9&&pose[8]!==0&&pose[8]!==1)return;
  if(pose.some((n,i)=>!Number.isFinite(n)||Math.abs(n)>poseLimits[i]||(i>=4&&n<0)))return;
  return JSON.stringify(pose);
}
async function sessionHash(key){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}

const day=86400000;

// Everyone gets the same Sunday, including sessions spanning midnight.
// A first pick is always allowed. Keeping a team does not use a switch.
function teamWindow(now){
  const today=Math.floor(now/day)*day;
  const weekday=new Date(now).getUTCDay();
  const nextSunday=today+(7-weekday)*day;
  return {cutoff:weekday===0?today:0,nextSunday,refreshIn:(weekday===0?today+day:nextSunday)-now};
}

async function membership(request,guest){
  const user=request.headers.get('oai-authenticated-user-id');
  if(user)return sessionHash('account:'+user);
  if(uuid(guest))return sessionHash('browser:'+guest);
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
  if(op==='team'){
    const member=await membership(request,data.guest);
    if(!member)return error('Reload to check your team.');
    const saved=await sql('SELECT team,picked_at FROM team_memberships WHERE member=?',member).first();
    const {cutoff,nextSunday,refreshIn}=teamWindow(now);
    return reply({team:saved?.team??null,canPick:!saved||saved.picked_at<cutoff,nextSunday,refreshIn,
      account:!!request.headers.get('oai-authenticated-user-id')});
  }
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
    const message=data.robot;
    if (('text' in data) || !friendly(message)) return error('Only friendly robot messages without contact details can be sent.');
    const sent=await sql(`INSERT INTO transmissions(sender,recipient,body,sent)
      SELECT id,?,?,? FROM couriers WHERE ${player}
      AND EXISTS (SELECT 1 FROM couriers WHERE id=? AND seen>?)
      AND NOT EXISTS (SELECT 1 FROM transmissions WHERE sender=? AND sent>?)
      RETURNING id`,data.to,message,now,...auth,data.to,now-visible,id,now-2000).first();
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
    const {team}=data;
    if(typeof team!=='string'||!Object.hasOwn(teams,team))return error('Choose a team before joining.');
    const member=await membership(request,data.guest);
    if(!member)return error('Reload to choose your team.');
    const {cutoff}=teamWindow(now);
    const fields=[name,name.toLowerCase(),role,pose,now];
    // D1 runs this batch as one transaction. Check the lock at write time
    // so two tabs cannot both claim a first pick or a Sunday switch.
    const allowed=`NOT EXISTS (SELECT 1 FROM team_memberships
      WHERE member=? AND team<>? AND picked_at>=?)`;
    const lock=[member,team,cutoff];
    statements.push(sql('DELETE FROM couriers WHERE seen<=?',now-ttl));
    statements.push(joining?
      sql(`INSERT OR IGNORE INTO couriers(id,session_hash,name,name_key,role,pose,seen,member)
        SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM couriers)<12 AND ${allowed}
        RETURNING name,role`,id,hash,...fields,member,...lock):
      sql(`UPDATE OR IGNORE couriers SET name=?,name_key=?,role=?,pose=?,seen=?
        WHERE ${player} AND member=? AND ${allowed} RETURNING name,role`,...fields,...auth,member,...lock));
    // A rejected name, full room or invalid session must never spend a pick.
    statements.push(sql(`INSERT INTO team_memberships(member,team,picked_at)
      SELECT member,?,? FROM couriers WHERE id=? AND session_hash=? AND member=? AND name=? AND role=? AND seen=?
      ON CONFLICT(member) DO UPDATE SET team=excluded.team,picked_at=excluded.picked_at
      WHERE team<>excluded.team AND picked_at<?`,team,now,id,hash,member,name,role,now,cutoff));
  }else if(op==='sync'){
    statements.push(sql('UPDATE couriers SET pose=?,seen=? WHERE '+player+' RETURNING name,role',pose,now,...auth));
  }else return error('Unknown action.');

  const result=await db.batch([...statements,
    sql(`SELECT c.id,c.name,c.role,c.pose,c.seen,m.team FROM couriers c
      LEFT JOIN team_memberships m ON m.member=c.member
      WHERE c.seen>? AND EXISTS (SELECT 1 FROM couriers WHERE ${player}) ORDER BY c.id`,now-visible,...auth),
    sql(`SELECT id,sender,body,sent FROM transmissions WHERE recipient=? AND sent>?
      AND EXISTS (SELECT 1 FROM couriers WHERE ${player}) ORDER BY sent`,id,now-bubbleLife,...auth),
    sql('DELETE FROM transmissions WHERE sent<=?',now-bubbleLife)
  ]);
  const self=result[op==='sync'?0:1].results[0];
  if(!self){
    if(op==='sync')return expired();
    const member=await membership(request,data.guest);
    const saved=await sql('SELECT team,picked_at FROM team_memberships WHERE member=?',member).first();
    if(saved&&saved.team!==data.team&&saved.picked_at>=teamWindow(now).cutoff){
      return reply({error:'Your team is locked until next Sunday (UTC).',locked:true},409);
    }
    return error('Name taken or station full. Try another name or play solo.',409);
  }
  const present=result.at(-3).results;
  const team=present.find(p=>p.id===id)?.team;
  const peers=present.filter(p=>p.id!==id).map(({seen,...p})=>({
    ...p,pose:JSON.parse(p.pose),...(data.pose.length===9?{age:Math.max(0,now-seen)}:{})
  }));
  const messages=result.at(-2).results.map(m=>({...m,age:now-m.sent}));
  return reply({id,...(joining?{key}:{}),...self,team,peers,messages});
}
