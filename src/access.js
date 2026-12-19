import {t} from './i18n.js';

export function localModelEnabled(search) {
  return new URLSearchParams(search).get('localModel') !== '0';
}

function describeAccess({ signedIn, keyConfigured, models, responses, chat }) {
  const line = (name, check) => t(name) + ' · ' + (check.status || '—') + ' ' + t(check.result);
  const missing = [models, responses, chat].every(check => check.result === 'missing credential');
  return [
    t(signedIn ? 'Signed-in visitor detected' : 'No signed-in visitor detected'),
    t(typeof globalThis.openai?.sendFollowUpMessage === 'function' ? 'Widget messaging · detected' : 'Widget messaging · not detected'),
    t(keyConfigured ? 'Server API key present' : 'No server API key configured'),
    line('Models', models), line('Responses', responses), line('Chat Completions', chat),
    t(missing ? 'OpenAI received no credentials on these calls.' : 'Subscription coverage is unconfirmed.'),
  ].join('\n');
}

export async function checkAccess() {
  const response = await fetch('/api/access', {
    method: 'POST', mode: 'same-origin', redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error(t('Access check failed'));
  return describeAccess(await response.json());
}
