import {room} from './room.js';

// Check whether Sites authenticates outbound calls. Never pass through the
// visitor's request, credentials or prompt, even when a key is configured.
async function probe(path, method) {
  try {
    const response = await fetch('https://api.openai.com/v1/' + path, {
      method, redirect: 'manual', signal: AbortSignal.timeout(8000),
      ...(method === 'POST' ? { headers: { 'Content-Type': 'application/json' }, body: '{}' } : {}),
    });
    const { status } = response;
    const data = await response.json().catch(() => null);
    const message = data?.error?.message ?? '';
    let result = 'inconclusive';
    if (status === 401) {
      result = /missing (?:bearer|api key)|didn.t provide an api key|no api key provided/i.test(message)
        ? 'missing credential' : 'unauthorized';
    } else if (status === 200 && path === 'models' && Array.isArray(data?.data)) {
      result = 'model list available';
    } else if (status === 400 && data?.error?.type === 'invalid_request_error') {
      result = 'empty request rejected';
    }
    return { status, result };
  } catch {
    return { status: 0, result: 'connection failed' };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!['/api/access','/api/room'].includes(url.pathname)) return env.ASSETS.fetch(request);
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) return new Response(null, { status: 403 });
    if (url.pathname === '/api/room') {
      try { return await room(request, env.DB); }
      catch { return Response.json({ error:'Station connection interrupted.' }, { status:503 }); }
    }

    const [models, responses, chat] = await Promise.all([
      probe('models', 'GET'), probe('responses', 'POST'), probe('chat/completions', 'POST'),
    ]);
    return Response.json({
      signedIn: Boolean(request.headers.get('oai-authenticated-user-id')),
      keyConfigured: Boolean(env.OPENAI_API_KEY),
      models, responses, chat,
    }, { headers: { 'Cache-Control': 'no-store' } });
  },
};
