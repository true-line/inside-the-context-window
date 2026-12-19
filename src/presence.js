export const idleLimit=5*60*1000;

// A poll reports input since the previous poll, never the timer itself.
export function playClock(){
  let last,active=false;
  function reset(){
    last=Date.now();
    active=false;
  }
  function expired(){
    return Date.now()-last>=idleLimit;
  }
  function input(){
    if(expired())return;
    last=Date.now();
    active=true;
  }
  function poll(){
    const value=active;
    active=false;
    return value;
  }
  reset();
  return {reset,input,expired,poll};
}
