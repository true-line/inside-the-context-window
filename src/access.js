export function localModelEnabled(search) {
  return new URLSearchParams(search).get('localModel') === '1';
}

function describeAccess({ signedIn, keyConfigured, models, responses, chat }) {
  const line = (name, check) => name + ' · ' + (check.status || '—') + ' ' + check.result;
  const missing = [models, responses, chat].every(check => check.result === 'missing credential');
  return [
    signedIn ? 'Signed-in visitor detected' : 'No signed-in visitor detected',
    'Widget messaging · ' + (typeof globalThis.openai?.sendFollowUpMessage === 'function' ? 'detected' : 'not detected'),
    keyConfigured ? 'Server API key present' : 'No server API key configured',
    line('Models', models), line('Responses', responses), line('Chat Completions', chat),
    missing ? 'OpenAI received no credentials on these calls.' : 'Subscription coverage is unconfirmed.',
  ].join('\n');
}

export async function checkAccess() {
  const response = await fetch('/api/access', {
    method: 'POST', mode: 'same-origin', redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error('Access check failed');
  return describeAccess(await response.json());
}
