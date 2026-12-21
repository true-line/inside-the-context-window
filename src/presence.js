export const idleLimit=5*60*1000;
// Input just before the limit reaches the server on a later poll, possibly
// after a failed one. The server allows this much longer than the client,
// so it never drops a tab whose own clock still counts as active.
export const idleGrace=45000;
export const serverIdleLimit=idleLimit+idleGrace;

// A poll reports input since the last acknowledged poll, never the timer itself.
// Activity stays pending until a sync that carried it succeeds.
export function playClock(){
  let last,seq=0,acked=0;
  function reset(){
    last=Date.now();
    acked=seq;
  }
  function expired(){
    return Date.now()-last>=idleLimit;
  }
  function input(){
    if(expired())return;
    last=Date.now();
    seq++;
  }
  function poll(){
    return {active:seq>acked,seq};
  }
  function ack(report){
    if(report.seq>acked)acked=report.seq;
  }
  reset();
  return {reset,input,expired,poll,ack};
}
