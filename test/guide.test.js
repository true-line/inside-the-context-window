import test from 'node:test';
import assert from 'node:assert/strict';
import {stationGuide} from '../src/guide.js';
import {setLocale} from '../src/i18n.js';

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

test('Spanish directions recognize place names and accentless questions without changing English mode', t => {
  assert.equal(stationGuide('¿Dónde está Memory Grove?'), null);
  setLocale('es');
  t.after(() => setLocale('en'));
  assert.equal(stationGuide('¿Dónde estoy ahora?', 'Lens Lookout'), 'Estás en Lens Lookout.');
  for (const [question, expected] of [
    ['¿Cómo se juega?', /Envía una pregunta/],
    ['¿Qué puedo hacer aquí?', /WASD/],
    ['¿Qué puedo aprender aquí?', /Defiende la señal en Neuron City/],
    ['¿Cómo puedo usar la mochila propulsora?', /barra espaciadora/],
    ['Como vuelo?', /barra espaciadora/],
    ['¿Cómo llego a Memory Grove?', /primer puente a la izquierda.*Memory Grove/],
    ['¿Cómo puedo llegar a Neuron City?', /Salta desde el círculo.*Neuron City/],
    ['Dónde está Lens Lookout?', /derecha.*Lens Lookout/],
    ['¿Cómo voy al castillo?', /sube hasta Crown Terrace/],
    ['¿Dónde encuentro a la princesa Claude?', /Princess Claude está/],
    ['¿Cómo atrapo un libro en Memory Grove?', /sombra de un libro/],
    ['¿Cómo vuelvo al inicio?', /volver a Token Station/],
    ['Where is Neuron City?', /Salta desde el círculo/],
  ]) assert.match(stationGuide(question), expected, question);
});

test('Spanish glossary answers only known topics', t => {
  setLocale('es');
  t.after(() => setLocale('en'));
  assert.match(stationGuide('¿Qué es la caché KV?'), /claves y los valores/);
  assert.match(stationGuide('Explicame la cache de claves y valores'), /caché KV/);
  assert.match(stationGuide('¿Qué son los tokens en un modelo de lenguaje?'), /fragmento de texto/);
  assert.match(stationGuide('¿Qué es un token?'), /ocho fichas/);
  for (const question of [
    '¿Qué es la ventana de contexto?',
    '¿Cómo recuerda un modelo de lenguaje una conversación?',
    '¿Cómo recuerda una conversación un modelo de lenguaje?',
    '¿Cómo recuerdas nuestra conversación?',
  ]) assert.match(stationGuide(question), /últimos tres intercambios/);
  for (const question of [
    '¿Por qué el cielo es azul?', '¿Dónde está la Estación Espacial Internacional?',
    '¿Dónde se encuentran las neuronas en el cuerpo?', 'Cuéntame una historia sobre Neuron City.',
    '¿Cómo llego al castillo de Windsor?', '¿Qué son los tokens en los videojuegos?',
  ]) assert.equal(stationGuide(question), null, question);
});
