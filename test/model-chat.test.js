import test from 'node:test';
import assert from 'node:assert/strict';
import {ask, cancel, radioPhrases, rewrite} from '../src/model.js';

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

test('radio uses one message alone and preserves its words across all four voices', async t => {
  const worker = mockWorker(t);
  const statuses = [];
  for (const role of ['scout','healer','tank','engineer']) {
    for (const [i,label] of ['chat','question','command'].entries()) {
      const text = ['hi everyone 👋','¿Dónde está Ana?','Meet Zoë at gate 3, not 4.'][i];
      const result = rewrite(text, role, status => statuses.push(status));
      assert.deepEqual(worker().input, { kind:'rewrite', text });
      worker().send({ status:'Checking' });
      worker().send({ answer:label });
      assert.equal(await result, radioPhrases[role][i] + text);
    }
  }
  assert.deepEqual(statuses, Array(12).fill('Checking'));
});

test('radio rejects flagged, unknown and unavailable model results without a raw fallback', async t => {
  const worker = mockWorker(t);
  await assert.rejects(rewrite('hey','constructor'), /role/);
  await assert.rejects(rewrite(' ','tank'), /Enter/);
  assert.equal(worker(), undefined);
  const flagged = rewrite('line', 'tank');
  const initial = worker();
  initial.send({ answer:'toxic' });
  await assert.rejects(flagged, /rephrase/);
  const unknown = rewrite('other line', 'tank');
  assert.equal(worker(), initial);
  initial.send({ answer:'unexpected' });
  await assert.rejects(unknown, /Could not check/);
  const unavailable = rewrite('hey', 'scout');
  initial.send({ error:'Offline' });
  await assert.rejects(unavailable, /Offline/);
  assert.equal(initial.stopped, true);
});

test('a radio draft cannot interrupt a question or inherit its context', async t => {
  const worker = mockWorker(t);
  const question = ask('why?', [{role:'assistant', content:'private reply'}]);
  await assert.rejects(rewrite('hi','tank'), /Wait/);
  assert.equal(worker().input.prompt, 'why?');
  worker().send({ answer:'because' });
  assert.equal(await question, 'because');
  const draft = rewrite('hi','tank');
  assert.deepEqual(worker().input, {kind:'rewrite', text:'hi'});
  cancel();
  await assert.rejects(draft, { name:'AbortError' });
});
