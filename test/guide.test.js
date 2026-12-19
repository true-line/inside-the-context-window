import test from 'node:test';
import assert from 'node:assert/strict';
import {stationGuide} from '../src/guide.js';

test('the station guide gives directions and reports the current location', () => {
  assert.match(stationGuide('Where is Memory Grove?'), /first bridge on the left/);
  assert.match(stationGuide('How do I get to Neuron City?'), /Jump from its glowing circle/);
  assert.match(stationGuide('How do I catch a book in Memory Grove?'), /shadow/);
  assert.match(stationGuide('How do I fly?'), /Hold Space/);
  assert.match(stationGuide('Where am I?', 'Lens Lookout'), /Lens Lookout/);
  assert.match(stationGuide('What is the KV cache?'), /keys and values/);
  assert.match(stationGuide('What is a token?'), /piece of text/);
});

test('open questions still go to the model even when they mention a landmark', () => {
  for (const question of [
    'Why is the sky blue?', 'What is the capital of France?',
    'Write a story about Neuron City', 'Where are neurons found in the body?',
    'Where is the International Space Station?', 'How do I get to Windsor Castle?',
    'Explain the use of tokens in video games.',
  ]) assert.equal(stationGuide(question), null);
});
