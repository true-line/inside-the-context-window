import test from 'node:test';
import assert from 'node:assert/strict';
import {ask, cancel, rewrite} from '../src/model.js';

import {constrainRadio, robotLines, keepsDetails} from '../src/radio.js';
import {friendly, cleanDraft} from '../src/conduct.js';

function mockWorker(t) {
  const before = globalThis.Worker;
  let current;
  globalThis.Worker = class {
    constructor() { current = this; }
    postMessage(message) { this.input = message; }
    send(data) { this.onmessage({ data }); }
    terminate() { this.stopped = true; }
  };
  t.after(() => { cancel(); globalThis.Worker = before; });
  return () => current;
}

test('robot preview uses only the draft, with no role, prompt or conversation context', async t => {
  const worker=mockWorker(t), statuses=[];
  const text='where the fuck are you';
  const preview=rewrite(text, status=>statuses.push(status));
  assert.deepEqual(worker().input,{kind:'rewrite',text});
  worker().send({status:'Rewriting'});
  worker().send({answer:'What are your coordinates?'});
  assert.equal(await preview,'What are your coordinates?');
  assert.deepEqual(statuses,['Rewriting']);
});

test('radio refuses verbatim, unsafe and unavailable results without a raw fallback', async t => {
  const worker=mockWorker(t);
  await assert.rejects(rewrite(' '),/Enter/);
  assert.equal(worker(),undefined);
  for(const answer of ['Hello!','hello','I will shoot you','shit','!!!']){
    const draft=rewrite('Hello');
    worker().send({answer});
    await assert.rejects(draft,/safe rewrite/);
  }
  const unavailable=rewrite('hey');
  worker().send({error:'Offline'});
  await assert.rejects(unavailable,/Offline/);
  assert.equal(worker().stopped,true);
});

test('choice of robot wording preserves coordinates and turns abuse into neutral language',()=>{
  for(const [text,pattern] of [
    ['Meet Zoe at gate 3, not 4.', /Zoe at gate 3, not 4/],
    ['you idiot go left to the castle', /left to the castle/],
    ['Can Ana come here?', /Can Ana .+\?/],
    ['where the fuck are you', /coordinates|location/],
    ['nice fucking job!', /excellent|efficiency/],
    ['Can you help me find Memory Grove?', /Memory Grove\?/],
    ["don't jump", /Don't .*jump/],
    ['I will hurt you', /Cooling|reset/],
    ['you are stupid', /Cooling|reset/],
    ["you're stupid", /Cooling|reset/],
    ['send nudes', /Cooling|reset/]
  ]){
    const options=robotLines(text);
    assert.ok(options.length>=2,text);
    for(const line of options){
      assert.match(line,pattern);
      assert.ok(friendly(line));
      assert.ok(!line.includes(text));
    }
  }
  assert.equal(cleanDraft('shit go to the damn castle'),'go to the castle');
  assert.ok(!keepsDetails('Wait for Ana at gate 3, not 4','Wait for Ana at gate 3'));
  assert.ok(!keepsDetails('Turn left at the gate','Turn right at the gate'));
  assert.ok(!keepsDetails('Please call Ana','Please call Sue'));
  assert.ok(keepsDetails('The stars are bright','High brightness detected in the stars.'));
});

test('the decoder preserves model scores only for legal next tokens in this rewrite',()=>{
  const tokenizer={encode:s=>s==='ab'?[1,2]:[1,3],eos_token_id:4};
  const mask=constrainRadio(tokenizer,['ab','ac']);
  const step=ids=>[...mask([ids],{data:Float32Array.from([42,3,4,9,0])}).data];
  const off=-Infinity;
  assert.deepEqual(step([7n]),[off,3,off,off,off]);
  assert.deepEqual(step([7n,1n]),[off,off,4,9,off]);
  assert.deepEqual(step([7n,1n,3n]),[off,off,off,off,0]);
});

test('a radio draft cannot interrupt a question or inherit its context', async t => {
  const worker = mockWorker(t);
  const question = ask('why?', [{role:'assistant', content:'private reply'}]);
  await assert.rejects(rewrite('hi'), /Wait/);
  assert.equal(worker().input.prompt, 'why?');
  worker().send({ answer:'because' });
  assert.equal(await question, 'because');
  const draft = rewrite('hi');
  assert.deepEqual(worker().input, {kind:'rewrite', text:'hi'});
  cancel();
  await assert.rejects(draft, { name:'AbortError' });
});
