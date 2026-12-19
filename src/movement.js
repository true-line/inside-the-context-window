import {obstacles,princess,START,track} from './route.js';
import {circuit,destination,exit,nodeAt,padAt} from './circuit.js';
import {skyBlocked,skyFloor} from './skylands.js';

// The last railway step up to Crown Terrace is 0.262 units.
const gravity=17, holdDelay=.22, stepHeight=.3;
function routeFloor(x,z,islands){
  if(z>=-4.5&&z<8.5&&Math.abs(x)<9.5)return 0;
  if(z> -56.05&&z<-51.74&&Math.abs(x-16)<3.3)return 6;
  const p=track(-z);
  if(z< -4.45&&z>-55.2&&Math.abs(x-p.x)<1.56)return p.y;
  for(const a of islands){
    if(Math.hypot(x-a.x,z-a.z)<3.8)return a.y;
    const origin=track(-a.z).x;
    if(Math.abs(z-a.z)<1.1&&(x-origin)*(x-a.x)<=0)return a.y;
  }
  const i=nodeAt(x,z);
  return i<0?null:circuit[i].y;
}
export function floorAt(x,z,islands,maxY=Infinity){
  const route=routeFloor(x,z,islands),sky=skyFloor(x,z,maxY);
  if(route===null||route>maxY)return sky?.y??null;
  return sky?Math.max(route,sky.y):route;
}
function blocked(x,z,islands,y){
  if(skyBlocked(x,z,y))return true;
  if(y>4||y< -1)return false;
  return obstacles.some(([l,r,f,b])=>x>l-.27&&x<r+.27&&z>f-.27&&z<b+.27) ||
    Math.hypot(x-princess.x,z-princess.z)<1.19 ||
    islands.some(a=>Math.hypot(x-a.x,z-a.z+2.77)<1.05);
}
function pastRail(x,z){
  return z>7.53||x>6.33&&z> -2.3;
}
// Find clear paving beside a prop when descending from above its collider.
function landingSpot(x,z,islands,y){
  for(let r=.2;r<=6;r+=.2)for(let i=0;i<16;i++){
    const a=x+r*Math.cos(i*Math.PI/8),b=z+r*Math.sin(i*Math.PI/8);
    const floor=floorAt(a,b,islands,y+stepHeight);
    if(floor!==null&&Math.abs(floor-y)<=stepHeight&&!blocked(a,b,islands,floor))return {x:a,z:b};
  }
}
export class Motion{
  constructor(islands){this.islands=islands;this.reset()}
  reset(){
    this.x=START.x; this.z=START.z;this.y=this.base=this.vy=0;
    this.node=-1;this.flight=this.landing=null;this.step=1;
    this.air=false;this.speed=0;this.face=Math.PI-.28;
    this.charge=1;this.idle=0;this.burst=0;this.airTime=0;
    this.jet=this.thrust=this.empty=this.fallen=false;
    this.impulse=null;
  }
  shove(dx,dz){
    if(this.air||this.fallen||this.impulse)return;
    this.impulse={dx,dz,remaining:.36};
  }
  jump(dx=0,dz=0){
    if(this.air)return;
    this.impulse=null;
    this.vy=6.35;this.air=true;this.airTime=0;
    this.launchY=this.y;
    const from=this.node>=0?this.node:padAt(this.x,this.z);
    const to=destination(from,dx,dz,from===exit?-1:this.node<0?1:this.step);
    if(to!==undefined&&Math.abs(this.y-circuit[from].y)<.25){
      const target=circuit[to];
      // Solve the ballistic arc at the descending crossing of the new height.
      const duration=(this.vy+Math.sqrt(this.vy**2-2*gravity*(target.y-this.y)))/gravity;
      this.flight={from,to,x:this.x,z:this.z,y:this.y,elapsed:0,duration};
      this.face=Math.atan2(target.x-this.x,target.z-this.z);
    }
    return true;
  }
  cross(dt){
    const f=this.flight, target=circuit[f.to];
    f.elapsed=Math.min(f.duration,f.elapsed+dt);
    const t=f.elapsed/f.duration;
    this.x=f.x+(target.x-f.x)*t;
    this.z=f.z+(target.z-f.z)*t;
    this.base=f.y+(target.y-f.y)*t;
    this.y=f.y+this.vy*f.elapsed-gravity*f.elapsed*f.elapsed/2;
    if(t===1){
      this.y=this.base=target.y;
      this.node=(f.to===0||f.to===exit)?-1:f.to;
      this.step=Math.sign(f.to-f.from);
      this.air=false;this.vy=0;this.flight=null;
    }
  }
  power(dt,held){
    this.thrust=this.jet&&(held||this.burst>0)&&!this.empty;
    this.burst=Math.max(0,this.burst-dt);
    if(this.thrust){
      this.idle=0;
      this.charge=Math.max(0,this.charge-dt/3.6);
      if(!this.charge){this.empty=true;this.burst=0}
    }else{
      this.idle+=dt;
      if(this.idle>.32)this.charge=Math.min(1,this.charge+dt/(this.air?12:5));
      // An empty pack must cool down before it can fire again.
      if(this.charge>=.2)this.empty=false;
    }
  }
  move(dx,dz,dt,held=false){
    if(this.fallen)return;
    this.speed=Math.min(1,Math.hypot(dx,dz));
    const test=(x,z)=>{
      if(this.air){
        if(this.landing)return true;
        // A short jump clears the low railings, but keeps the solid props.
        if(this.y>.5&&pastRail(x,z)&&!skyBlocked(x,z,this.y))return true;
        return !blocked(x,z,this.islands,this.y);
      }
      if(this.node>=0)return nodeAt(x,z)===this.node;
      const floor=floorAt(x,z,this.islands,this.y+stepHeight),node=nodeAt(x,z);
      return floor!==null&&Math.abs(floor-this.y)<=stepHeight&&!blocked(x,z,this.islands,floor)
        &&(node<0||floor!==circuit[node].y);
    };
    for(let left=dt;left>0;left-=.012){
      const step=Math.min(left,.012);
      if(this.air)this.airTime+=step;
      if(this.air&&held&&this.airTime>=holdDelay&&!this.jet&&!this.empty){
        if(this.flight)this.vy-=gravity*this.flight.elapsed;
        this.flight=null;this.node=-1;this.jet=true;
      }
      if(this.flight){
        this.power(step,false);
        this.cross(step);
        if(!this.flight)return;
        continue;
      }
      if(this.speed>.03)this.face=Math.atan2(dx,dz);
      const scale=step*(this.jet?6.4:4.8);
      let x=this.x+dx*scale,z=this.z+dz*scale;
      // Integrate a short decelerating slide through the usual floor and
      // obstacle tests. Only steering input changes the player's facing.
      if(this.impulse){
        const push=this.impulse,before=push.remaining;
        push.remaining=Math.max(0,before-step);
        const distance=16*(before**2-push.remaining**2);
        x+=push.dx*distance;z+=push.dz*distance;
        if(!push.remaining)this.impulse=null;
      }
      if(this.air&&this.vy<0&&this.base!==null&&this.y-this.base<=4&&blocked(this.x,this.z,this.islands,this.base)){
        this.landing??=landingSpot(this.x,this.z,this.islands,this.base);
        if(this.landing){
          const gap=Math.hypot(this.landing.x-this.x,this.landing.z-this.z);
          const glide=Math.min(1,step*10/gap);
          x=this.x+(this.landing.x-this.x)*glide;
          z=this.z+(this.landing.z-this.z)*glide;
        }
      }else this.landing=null;
      if(test(x,this.z))this.x=x;
      if(test(this.x,z))this.z=z;
      else if(!this.air&&this.node<0&&z< -4.48&&z> -52&&Math.abs(this.x-track(-z).x)<2&&Math.abs(dx)<.5){
        const a=track(-z).x+Math.sign(this.x-track(-z).x)*1.46;
        if(test(a,z)){this.x=a;this.z=z;}
      }
      this.base=floorAt(this.x,this.z,this.islands,this.y+(this.air?.03:stepHeight));
      if(this.air&&!this.jet&&(this.base===null||this.base<this.launchY-.33||this.base===0&&pastRail(this.x,this.z))){
        this.jet=true;this.node=-1;this.burst=.48;
      }
      if(held&&this.airTime>=holdDelay)this.burst=0;
      this.power(step,held);
      if(!this.air){this.y=this.base;continue;}
      const prev=this.y;
      this.vy=this.thrust?Math.min(5.4,this.vy+26*step):Math.max(-7,this.vy-gravity*step);
      this.y+=this.vy*step;
      if(this.y>this.launchY+12){this.y=this.launchY+12;this.vy=0;}
      // Only land when crossing the top, never snap up through a shelf.
      if(this.base!==null&&this.vy<=0&&prev>=this.base-.03&&this.y<=this.base){
        this.air=this.jet=this.thrust=false;this.y=this.base;this.vy=this.burst=0;
        if(this.landing){
          this.x=this.landing.x;this.z=this.landing.z;this.landing=null;
          this.y=this.base=floorAt(this.x,this.z,this.islands,this.y+stepHeight);
        }
        this.node=nodeAt(this.x,this.z);
        if(circuit[this.node]?.y!==this.y)this.node=-1;
        this.step=1;
      }
      if(this.y< -9.5){this.fallen=true;return;}
    }
  }
}
