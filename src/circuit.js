import {track} from './route.js';

// The two endpoints are existing surfaces, on the Grove bridge and the railway.
// Each other point is the top of a soma. The fork rejoins at layer five.
export const circuit=[
  {...track(14),x:.5,layer:0},
  {x:.5, z:-17, y:1.05,layer:1},
  {x:.2, z:-20, y:1.83,layer:2},
  {x:-1.5,z:-22.6,y:2.6,layer:3},
  {x:1.9,z:-22.6,y:2.6,layer:3},
  {x:-1.3,z:-25.6,y:3.38,layer:4},
  {x:2.1,z:-25.6,y:3.38,layer:4},
  {x:.45,z:-28.2,y:4.13,layer:5},
  {x:2.25,z:-30.7,y:4.95,layer:6},
  {x:4.6,z:-32.7,y:5.7,layer:7},
  {x:6.35,z:-35.35,y:4.75,layer:8},
  {x:7.5,z:-38.3,y:3.74,layer:9},
  {x:8.55,z:-41.1,y:2.93,layer:10},
  {...track(41.1),layer:11}
];
export const exit=circuit.length-1;
export const links=[[0,1],[1,2],[2,3],[2,4],[3,5],[4,6],[5,7],[6,7],
  [7,8],[8,9],[9,10],[10,11],[11,12],[12,exit]];
export const radius=1.17;
export function nodeAt(x,z){
  return circuit.findIndex((n,i)=>i>0&&i<exit&&Math.hypot(n.x-x,n.z-z)<=radius);
}
export function padAt(x,z){
  return [0,exit].find(i=>Math.hypot(circuit[i].x-x,circuit[i].z-z)<1.28);
}

// Select an adjacent synapse in the direction of input. A standing jump
// advances along the path, including when using just the touch jump button.
export function destination(index,dx,dz,step=1){
  if(index===undefined)return;
  const from=circuit[index],length=Math.hypot(dx,dz);
  let choice,best=.27;
  for(const [a,b] of links){
    if(index!==a&&index!==b)continue;
    const to=index===a?b:a;
    if(length<.18){
      if(Math.sign(to-index)===step)return to;
      continue;
    }
    const x=circuit[to].x-from.x,z=circuit[to].z-from.z;
    const score=(x*dx+z*dz)/(length*Math.hypot(x,z));
    if(score>best){best=score;choice=to}
  }
  return choice;
}
