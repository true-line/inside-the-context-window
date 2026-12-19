// Filled by the same pass that draws the sky. Island tiles are not circular:
// a corner missing from the voxel outline must remain open to the clouds.
export const skylands=[];
const solids=[];

export function resetSkylands(){
  skylands.length=solids.length=0;
}

export function registerIsland(name,x,y,z,r){
  const island={name,x,y,z,r,step:r*.36,tiles:[],terraces:[]};
  skylands.push(island);
  return island;
}

export function skySolid(x,z,width,depth,base,top){
  solids.push({x,z,w:width/2+.18,d:depth/2+.18,base,top});
}

export function skyBlocked(x,z,y){
  for(const wall of solids){
    if(y<wall.top && y+1.16>wall.base &&
       Math.abs(x-wall.x)<wall.w && Math.abs(z-wall.z)<wall.d)return true;
  }
  return false;
}

export function skyFloor(x,z,maxY=Infinity){
  let island, y=-Infinity;
  for(const land of skylands){
    const i=Math.floor((x-land.x)/land.step+3.5);
    if(i<0||i>6)continue;
    const j=Math.floor((z-land.z)/land.step+3.5);
    if(j<0||j>6)continue;
    const h=land.tiles[7*i+j];
    if(h>y && h<=maxY){island=land;y=h;}
    for(const deck of land.terraces){
      if(deck.y>y && deck.y<=maxY &&
        Math.abs(x-deck.x)<=deck.w/2 && Math.abs(z-deck.z)<=deck.d/2){
        island=land;y=deck.y;
      }
    }
  }
  return island?{y,island}:null;
}
