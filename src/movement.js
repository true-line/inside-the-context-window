import {obstacles,princess,START,track} from './route.js';
import {circuit,destination,exit,nodeAt,padAt} from './circuit.js';

const gravity=17;
export function floorAt(x,z,islands){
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
function blocked(x,z,islands){
  return obstacles.some(([l,r,f,b])=>x>l-.27&&x<r+.27&&z>f-.27&&z<b+.27) ||
    Math.hypot(x-princess.x,z-princess.z)<1.19 ||
    islands.some(a=>Math.hypot(x-a.x,z-a.z+2.77)<1.05);
}
export class Motion{
  constructor(islands){this.islands=islands;this.reset()}
  reset(){
    this.x=START.x; this.z=START.z;this.y=this.base=this.vy=0;
    this.node=-1;this.flight=null;this.step=1;
    this.air=false;this.speed=0;this.face=Math.PI-.28;
  }
  jump(dx=0,dz=0){
    if(this.air)return;
    this.vy=6.35;this.air=true;
    const from=this.node>=0?this.node:padAt(this.x,this.z);
    const to=destination(from,dx,dz,from===exit?-1:this.node<0?1:this.step);
    if(to!==undefined){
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
  move(dx,dz,dt){
    if(this.flight){this.cross(dt);return}
    this.speed=Math.min(1,Math.hypot(dx,dz));
    if(this.speed>.03)this.face=Math.atan2(dx,dz);
    const test=(x,z)=>this.node>=0
      ?nodeAt(x,z)===this.node
      :!blocked(x,z,this.islands)&&floorAt(x,z,this.islands)!==null&&nodeAt(x,z)<0;
    // Edge assist lets a player follow the curved railway with a single key.
    for(let left=dt;left>0;left-=.012){
      let scale=Math.min(left,.012)*4.8;
      const x=this.x+dx*scale,z=this.z+dz*scale;
      if(test(x,this.z))this.x=x;
      if(test(this.x,z))this.z=z;
      else if(this.node<0&&z< -4.48&&z> -52&&Math.abs(this.x-track(-z).x)<2&&Math.abs(dx)<.5){
        const a=track(-z).x+Math.sign(this.x-track(-z).x)*1.46;
        if(test(a,z)){this.x=a;this.z=z}
      }
      this.base=floorAt(this.x,this.z,this.islands);
      this.vy-=gravity*scale/4.8;this.y+=this.vy*scale/4.8;
      if(!this.air||this.y<=this.base){this.air=false;this.y=this.base;this.vy=0}
    }
  }
}
