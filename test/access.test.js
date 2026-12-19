import test from 'node:test';
import assert from 'node:assert/strict';
import {checkAccess, localModelEnabled} from '../src/access.js';
import {setLocale} from '../src/i18n.js';
import worker from '../src/server.js';

const url = 'https://station.example/api/access';
const missing = {status: 401, result: 'missing credential'};

test('normal and diagnostics links offer replies unless explicitly disabled', () => {
  for (const query of ['', '?localModel=1', '?checkOpenAI=1']) {
    assert.equal(localModelEnabled(query), true);
  }
  assert.equal(localModelEnabled('?foo=1&localModel=0'), false);
});

test('visitor and service calls share the same fixed, credential-free probes', async t => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push([url, options]);
    return Response.json({error: {message: 'Missing bearer authentication in header. PRIVATE'}}, {status: 401});
  });
  for (const signedIn of [true, false]) {
    const headers = {cookie: 'PRIVATE', authorization: 'Bearer PRIVATE', origin: new URL(url).origin};
    if (signedIn) headers['oai-authenticated-user-id'] = 'PRIVATE';
    const request = new Request(url + '?prompt=PRIVATE', {method:'POST', headers, body:'PRIVATE'});
    const response = await worker.fetch(request, signedIn ? {OPENAI_API_KEY: 'PRIVATE'} : {});
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.deepEqual(await response.json(), {
      signedIn, keyConfigured: signedIn, models:missing, responses:missing, chat:missing,
    });
    assert.deepEqual(requests.map(([url]) => url), ['models','responses','chat/completions']
      .map(path => 'https://api.openai.com/v1/' + path));
    for (const [, options] of requests) {
      const {method, headers, body, redirect} = options;
      assert.equal(redirect, 'manual');
      assert.deepEqual(headers, method === 'GET' ? undefined : {'Content-Type':'application/json'});
      assert.equal(body, method === 'GET' ? undefined : '{}');
    }
    assert.deepEqual(requests.map(([, o]) => o.method), ['GET','POST','POST']);
    requests.length = 0;
  }
});

test('a model list or input validation cannot establish subscription coverage', async t => {
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    if (path === '/api/access') {
      assert.equal(options.method, 'POST');
      assert.equal(options.body, undefined);
      return worker.fetch(new Request(url, {method: 'POST'}), {});
    }
    if (path.endsWith('models')) return Response.json({data: [{id:'PRIVATE'}]});
    if (path.endsWith('responses')) return Response.json({error:{type:'invalid_request_error'}}, {status:400});
    throw Error('PRIVATE');
  });
  const message = await checkAccess();
  assert.match(message, /No signed-in visitor/);
  assert.match(message, /Widget messaging · not detected/);
  assert.match(message, /200 model list available/);
  assert.match(message, /400 empty request rejected/);
  assert.match(message, /connection failed/);
  assert.match(message, /coverage is unconfirmed/);
  assert.doesNotMatch(message, /PRIVATE/);
});

test('the access check detects widget messaging without sending a message', async t => {
  const sendFollowUpMessage = t.mock.fn();
  const before = globalThis.openai;
  globalThis.openai = {sendFollowUpMessage};
  t.after(() => {globalThis.openai = before});
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    signedIn:true, keyConfigured:false, models:missing, responses:missing, chat:missing,
  }));
  const report = await checkAccess();
  assert.match(report, /Signed-in visitor detected/);
  assert.match(report, /Widget messaging · detected/);
  assert.match(report, /received no credentials/);
  assert.equal(sendFollowUpMessage.mock.callCount(), 0);
});

test('other HTTP failures do not imply a missing credential', async t => {
  t.mock.method(globalThis, 'fetch', async path =>
    new Response('PRIVATE', {status: path.endsWith('models') ? 401 : 403}));
  const response = await worker.fetch(new Request(url, {method:'POST'}), {});
  const data = await response.json();
  assert.deepEqual(data.models, {status:401, result:'unauthorized'});
  assert.deepEqual(data.chat, {status:403, result:'inconclusive'});
});

test('the Spanish access report localizes probe results but preserves status codes', async t => {
  setLocale('es');
  t.after(() => setLocale('en'));
  let data = {
    signedIn:true, keyConfigured:true,
    models:{status:200,result:'model list available'},
    responses:{status:400,result:'empty request rejected'},
    chat:{status:0,result:'connection failed'},
  };
  t.mock.method(globalThis, 'fetch', async () => Response.json(data));
  const report = await checkAccess();
  assert.match(report, /sesión iniciada/);
  assert.match(report, /Mensajería del widget · no detectada/);
  assert.match(report, /Modelos · 200 lista de modelos disponible/);
  assert.match(report, /Respuestas · 400 solicitud vacía rechazada/);
  assert.match(report, /chat · — falló la conexión/);
  assert.match(report, /suscripción/);
  data = {signedIn:false, keyConfigured:false, models:missing, responses:missing, chat:missing};
  assert.match(await checkAccess(), /OpenAI no recibió credenciales/);
});

test('assets, GET requests and cross-origin posts never trigger API probes', async t => {
  const spy = t.mock.method(globalThis, 'fetch', () => {throw Error('unexpected fetch')});
  const env = {ASSETS: {fetch: req => new Response(new URL(req.url).pathname)}};
  assert.equal(await (await worker.fetch(new Request(new URL('/', url)), env)).text(), '/');
  assert.equal((await worker.fetch(new Request(url), env)).status, 405);
  const external = new Request(url, {method:'POST',headers:{origin:'https://other.example'}});
  assert.equal((await worker.fetch(external, env)).status, 403);
  assert.equal(spy.mock.callCount(), 0);
});
