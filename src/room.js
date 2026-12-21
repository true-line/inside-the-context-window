import {serverIdleLimit} from './presence.js';
import {teams} from './teams.js';
import {friendly,roles,validName} from './conduct.js';

const ttl=45000, visible=15000, bubbleLife=18000;
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const error=(message,status=400)=>reply({error:message},status);
const expired=()=>error('Connection expired. Join again to reconnect.',401);
// Rows written by a worker from before the played column count from their last sync.
const played='COALESCE(played,seen)';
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
    const saved=await sql('SELECT team,picked_at,name,role FROM team_memberships WHERE member=?',member).first();
    const {cutoff,nextSunday,refreshIn}=teamWindow(now);
    // Existing players may still have an active courier from before the migration.
    let profile=saved?.name?{name:saved.name,role:saved.role}:null;
    if(saved&&!profile)profile=await sql(
      `SELECT name,role FROM couriers WHERE member=? AND seen>? AND ${played}>? ORDER BY seen DESC LIMIT 1`,
      member,now-visible,now-serverIdleLimit).first();
    return reply({profile,team:saved?.team??null,canPick:!saved||saved.picked_at<cutoff,nextSunday,refreshIn,
      account:!!request.headers.get('oai-authenticated-user-id')});
  }
  const joining=op==='join';
  const id=joining?crypto.randomUUID():data.id;
  const key=joining?crypto.randomUUID():data.key;
  if(!uuid(key)||!uuid(id))return expired();
  const hash=await sessionHash(key);
  if(op==='leave'){
    await sql('DELETE FROM couriers WHERE id=? AND session_hash=?',id,hash).run();
    return reply({left:true});
  }
  const auth=[id,hash,now-ttl,now-serverIdleLimit];
  const player=`id=? AND session_hash=? AND seen>? AND ${played}>?`;
  if(op==='say'){
    if(!uuid(data.to)||data.to===id)return error('Select another courier.');
    const message=data.robot;
    if (('text' in data) || !friendly(message)) return error('Only friendly robot messages without contact details can be sent.');
    const sent=await sql(`INSERT INTO transmissions(sender,recipient,body,sent)
      SELECT id,?,?,? FROM couriers WHERE ${player}
      AND EXISTS (SELECT 1 FROM couriers WHERE id=? AND seen>? AND ${played}>?)
      AND NOT EXISTS (SELECT 1 FROM transmissions WHERE sender=? AND sent>?)
      RETURNING id`,data.to,message,now,...auth,data.to,now-visible,now-serverIdleLimit,id,now-2000).first();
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
    const nameKey=name.toLowerCase();
    const fields=[name,nameKey,role,pose,now,now];
    // D1 runs this batch as one transaction. Check the lock at write time
    // so two tabs cannot both claim a first pick or a Sunday switch.
    const allowed=`NOT EXISTS (SELECT 1 FROM team_memberships
      WHERE member=? AND team<>? AND picked_at>=?)`;
    const lock=[member,team,cutoff];
    statements.push(sql(`DELETE FROM couriers WHERE seen<=? OR ${played}<=?`,now-ttl,now-serverIdleLimit));
    // Only the same member can replace a live name, even in a full room.
    // A fresh ID and key isolate the new session from old messages and late leaves.
    statements.push(joining?
      sql(`INSERT OR REPLACE INTO couriers(id,session_hash,name,name_key,role,pose,seen,played,member)
        SELECT ?,?,?,?,?,?,?,?,? WHERE ${allowed} AND (
          EXISTS (SELECT 1 FROM couriers WHERE name_key=? AND member=?) OR (
            NOT EXISTS (SELECT 1 FROM couriers WHERE name_key=?)
            AND (SELECT COUNT(*) FROM couriers WHERE member=?)<2
            AND (SELECT COUNT(*) FROM couriers)<12))
        RETURNING name,role`,id,hash,...fields,member,...lock,nameKey,member,nameKey,member):
      sql(`UPDATE OR IGNORE couriers SET name=?,name_key=?,role=?,pose=?,seen=?,played=?
        WHERE ${player} AND member=? AND ${allowed} RETURNING name,role`,...fields,...auth,member,...lock));
    // A rejected name, full room or invalid session must never spend a pick.
    statements.push(sql(`INSERT INTO team_memberships(member,team,picked_at,name,role)
      SELECT member,?,?,name,role FROM couriers WHERE id=? AND session_hash=? AND member=? AND name=? AND role=? AND seen=?
      ON CONFLICT(member) DO UPDATE SET name=excluded.name,role=excluded.role,team=excluded.team,
        picked_at=CASE WHEN team=excluded.team THEN picked_at ELSE excluded.picked_at END
      WHERE team=excluded.team OR picked_at<?`,team,now,id,hash,member,name,role,now,cutoff));
  }else if(op==='sync'){
    // Older clients omit active. Count their movement, never an idle heartbeat.
    statements.push(sql(`UPDATE couriers SET pose=?,seen=?,
      played=CASE WHEN ? OR (? AND pose<>?) THEN ? ELSE ${played} END
      WHERE ${player} RETURNING name,role`,pose,now,Number(data.active===true),
      Number(data.active===undefined),pose,now,...auth));
  }else return error('Unknown action.');

  const result=await db.batch([...statements,
    sql(`SELECT c.id,c.name,c.role,c.pose,c.seen,m.team FROM couriers c
      LEFT JOIN team_memberships m ON m.member=c.member
      WHERE c.seen>? AND COALESCE(c.played,c.seen)>? AND EXISTS (SELECT 1 FROM couriers WHERE ${player}) ORDER BY c.id`,now-visible,now-serverIdleLimit,...auth),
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
    if(joining&&(await sql('SELECT COUNT(*) AS count FROM couriers WHERE member=?',member).first()).count>=2){
      return error('Two couriers are active. Rejoin by name or leave one first.',409);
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
