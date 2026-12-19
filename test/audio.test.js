import test from 'node:test';
import assert from 'node:assert/strict';
import {createAudio} from '../src/audio.js';

// Keep wall-clock scheduling independent of the simulated audio clock.
function setup(t){
  const intervals=new Set(),sources=[],outputs=[];
  t.mock.method(globalThis,'setInterval',fn=>{intervals.add(fn);return fn;});
  t.mock.method(globalThis,'clearInterval',fn=>intervals.delete(fn));
  const doc=globalThis.document=new EventTarget();
  t.after(()=>{delete globalThis.document;delete globalThis.AudioContext;});
  const param=()=>({
    value:1,setValueAtTime(v){this.value=v},setTargetAtTime(v){this.value=v},
    linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}
  });
  const context={state:'running',currentTime:0,destination:{},sampleRate:8000,
    createBuffer:(_,size)=>({getChannelData:()=>new Float32Array(size)})};
  function node(){
    return {
      gain:param(),delayTime:param(),frequency:param(),
      connect(to){if(to===context.destination)outputs.push(this.gain)},
      start(at){this.at=at;sources.push(this)},stop(at){this.stopAt=at}
    };
  }
  for(const kind of ['Gain','Delay','Oscillator','BiquadFilter','BufferSource'])context['create'+kind]=node;
  globalThis.AudioContext=class{constructor(){context.opened=true;return context}};
  function hidden(value){
    doc.hidden=value;doc.dispatchEvent(new Event('visibilitychange'));
  }
  return {audio:createAudio(),context,intervals,outputs,sources,hidden};
}

test('one music clock starts on a gesture, stops in hidden tabs and respects both switches',t=>{
  const {audio,context,intervals,outputs,sources,hidden}=setup(t);
  audio.setSound(true);audio.note();audio.effect('jump');
  assert.ok(!context.opened);
  audio.unlock();audio.unlock();
  assert.equal(intervals.size,1);
  assert.ok(sources.length);
  context.currentTime=100;
  sources.length=0;
  for(const tick of intervals)tick();
  assert.ok(sources.length>0&&sources.every(s=>s.at>=100&&s.stopAt>s.at));
  audio.setMusic(false);
  assert.equal(intervals.size,0);
  sources.length=0;audio.note(4,.1);
  assert.equal(sources[0].at,100.1);
  audio.setSound(false);
  assert.ok(outputs.every(g=>g.value===0));
  sources.length=0;audio.effect('hit');audio.note();
  assert.equal(sources.length,0);
  audio.setSound(true);
  assert.equal(intervals.size,0);
  audio.setMusic(true);
  assert.equal(intervals.size,1);
  hidden(true);
  assert.ok(outputs.every(g=>g.value===0));
  assert.equal(intervals.size,0);
  hidden(false);
  assert.equal(intervals.size,1);
});

test('a blocked resume can be retried and all effects finish with music off',async t=>{
  const {audio,context,sources,intervals}=setup(t);
  context.state='suspended';
  context.resume=async()=>{throw new Error('Blocked')};
  audio.setMusic(false);audio.unlock();
  await Promise.resolve();
  assert.equal(sources.length,0);
  context.resume=async()=>{context.state='running'};
  audio.unlock();
  await Promise.resolve();
  assert.equal(intervals.size,0);
  for(const effect of ['fieldOn','fieldOff','push','hit','block','jump','land','jet','message','book','return','step']){
    sources.length=0;
    audio.effect(effect);
    assert.ok(sources.length&&sources.every(s=>s.stopAt>s.at&&s.stopAt<2),effect);
  }
});

test('game events still run without Web Audio',()=>{
  const audio=createAudio();
  audio.unlock();audio.effect('jump');audio.note();audio.setMusic(false);audio.setSound(false);
});
