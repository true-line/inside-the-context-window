export const START={x:-.62,z:1.33};
export const GATE=1.6;
export const princess={x:4.16,z:-1.05};
export const obstacles=[
  [-9.5,-4.1,-4.4,-2],[-5.1,-2.45,-.77,1.6],[-6.66,-5.1,.3,1.3],[-10,-6.65,-2,9],[-6.65,-4.35,6.7,9],
  [-4.65,-1.76,-4.6,-3.58],[4.96,10,-4.6,-3.58],
  [6.6,10,-3.6,9],[5.2,6.6,-1.7,-.68],[-4.6,6.7,7.8,9]
];
export function track(s){
  const p=Math.max(0,Math.min((s-5)/27,1));
  const q=Math.max(0,Math.min((s-32)/23,1));
  return {x:GATE+7.9*p*p*(3-2*p)+6.5*q*q*(3-2*q),y:1.2*p*p*(3-2*p)+4.8*q*q*(3-2*q),z:-s};
}
export function slope(s){ return -Math.atan((track(s+.01).x-track(s-.01).x)*50) }
export function parts(text){
  // Keep original runs (including whitespace) so joining the pieces is lossless.
  const words=text.match(/\s*[\p{L}\p{N}\p{M}]+|\s*[^\p{L}\p{N}\p{M}\s]+|\s+$/gu)||[];
  const count=Math.min(8,words.length);
  return Array.from({length:count},(_,i)=>words.slice(Math.floor(i*words.length/count),Math.floor((i+1)*words.length/count)).join(''));
}
export function lanes(n){
  return Array.from({length:n},(_,i)=>{
    const p=track(7.8+20.6*(i+.5)/n);
    p.x+=[0,-.8,.85,.3,-.85,.84,-.65,.6][i];return p;
  });
}
