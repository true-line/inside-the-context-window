// Seconds of remaining field time. This cell is independent of flight power.
const capacity=6;
export class FieldPower{
  charge=capacity;
  active=false;
  delay=0;
  get percent(){return this.charge===0?0:Math.max(1,Math.floor(this.charge*100/capacity));}
  get ready(){return this.percent>=34;}
  toggle(){
    if(this.active)this.stop();
    else if(this.ready)this.active=true;
  }
  stop(){
    if(this.active)this.delay=.5;
    this.active=false;
  }
  drain(amount){
    this.charge=Math.max(0,this.charge-amount);
    if(this.charge<1e-8){this.charge=0;this.stop();}
  }
  update(dt){
    if(this.active){this.drain(dt);return;}
    const charging=Math.max(0,dt-this.delay);
    this.delay=Math.max(0,this.delay-dt);
    this.charge=Math.min(capacity,this.charge+charging*capacity/9);
  }
}

// Animation frames can stop completely between the two visibility events.
export function fieldClock(power,doc,onChange){
  let last=performance.now();
  function advance(now){
    power.update((now-last)/1000);
    last=now;
  }
  doc.addEventListener('visibilitychange',()=>{
    advance(performance.now());
    if(doc.hidden)power.stop();
    onChange();
  });
  return advance;
}

// Samples are [x, y, z, facing, speed, airborne, thrust, returning, field].
// A short run can start and stop entirely between two polls. Keep its speed
// only at that same grounded endpoint, never through a jump or warp.
function movingPose(pose,run){
  if(run?.[4]&&run[8]&&!run[5]&&!run[7]&&pose[8]&&!pose[4]&&!pose[5]&&!pose[7]&&
      run[0]===pose[0]&&run[1]===pose[1]&&run[2]===pose[2])return run;
  return pose;
}

// A sync response may arrive after the courier has moved beyond the pose
// sent with its request. Preserve the actual contact for one publication.
export class FieldRelay{
  clear(){
    this.sent=this.run=this.pending=null;
  }
  moved(pose){
    this.run=pose;
  }
  sample(pose){
    return movingPose(pose,this.run??this.sent);
  }
  contact(pose,now){
    if(!this.sent?.every((v,i)=>v===pose[i]))this.pending={pose,now};
  }
  publish(pose,now){
    const pending=this.pending;
    this.pending=null;
    this.sent=pending&&now-pending.now<=1.25?pending.pose:movingPose(pose,this.run);
    this.run=null;
    return this.sent;
  }
}

// Sweep between room updates so two runners cannot pass through one another
// between polls. A player can publish only their own movement, never a shove.
export class FieldContact{
  sample(local,other,now){
    const prev=this.prev;
    this.prev=local&&other?{local,other,now}:null;
    if(!this.prev||!prev){this.touching=false;return;}
    const a=prev.local,b=prev.other;
    const dt=now-prev.now;
    const x=b[0]-a[0],z=b[2]-a[2];
    if(Math.hypot(x,z)>1.7)this.touching=false;
    if(this.touching||dt<=0||dt>1.25||(!local[8]&&!other[8]))return;
    if([local,other,a,b].some(p=>p[5]||p[7]))return;
    const ax=local[0]-a[0],az=local[2]-a[2],bx=other[0]-b[0],bz=other[2]-b[2];
    const da=Math.hypot(ax,az),db=Math.hypot(bx,bz);
    // Allow jitter from adjacent network polls, but never sweep across a warp.
    if(Math.max(da,db)>Math.min(4.5,dt*5+1.35))return;
    const dx=ax-bx,dz=az-bz,closing=x*dx+z*dz;
    if(closing<=0)return;
    const t=Math.min(1,closing/(dx*dx+dz*dz));
    const both=local[8]&&other[8];
    const y=(b[1]-a[1])*(1-t)+(other[1]-local[1])*t;
    if(Math.abs(y)>.8||Math.hypot(x-dx*t,z-dz*t)>(both?1.4:1.05))return;
    const outgoing=local[8]&&da>.04&&(local[4]||a[4])&&ax*x+az*z>0;
    const incoming=other[8]&&db>.04&&(other[4]||b[4])&&bx*x+bz*z<0;
    if(!incoming&&!outgoing)return;
    this.touching=true;
    if(both)return {kind:'block'};
    if(outgoing)return {kind:'push'};
    return {kind:'hit',dx:bx/db,dz:bz/db};
  }
}
