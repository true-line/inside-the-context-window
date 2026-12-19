import {friendly} from './conduct.js';

// The page keeps one worker warm between questions. Unloading it also aborts
// a pending fetch or a generation stuck inside a WebAssembly call.
let worker;
let active;

export function cancel() {
  worker?.terminate();
  worker = undefined;
  if (active) {
    clearTimeout(active.timer);
    active.reject(new DOMException('Generation stopped', 'AbortError'));
    active = undefined;
  }
}

// A character can span several generated IDs. Decode each complete prefix
// and only show advances that agree with the finished, trimmed answer.
export function replyPrefixes(tokenizer, ids, answer) {
  const visible = ids.filter(id => !tokenizer.all_special_ids.includes(Number(id)));
  const prefix = [], tokens = [];
  for (const id of visible) {
    prefix.push(id);
    const text = prefix.length === visible.length ? answer : tokenizer.decode(prefix, { skip_special_tokens: true }).trim();
    if (text && text !== tokens.at(-1) && answer.startsWith(text)) tokens.push(text);
  }
  return tokens;
}

export async function ask(prompt, history = [], onStatus, onText, onTokens) {
  if (active) cancel();
  return run({ prompt, history: history.slice(-6) }, onStatus, onText, onTokens);
}

export async function rewrite(text, onStatus) {
  if (active) throw new Error('Wait for the current reply to finish.');
  if (!text.trim() || text.length > 160) throw new Error('Enter a message up to 160 characters.');
  const output = await run({ kind: 'rewrite', text }, onStatus);
  const words = line => line.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  if (!friendly(output) || !words(output) || words(output) === words(text)) {
    throw new Error('No safe rewrite. Try different wording.');
  }
  return output;
}

function run(input, onStatus, onText, onTokens) {
  worker ??= new Worker('./inference.js', { type: 'module' });
  return new Promise((resolve, reject) => {
    const job = active = { reject };
    function fail(message) {
      if (active !== job) return;
      clearTimeout(job.timer);
      active = undefined;
      cancel();
      reject(new Error(message));
    }
    function watch() {
      clearTimeout(job.timer);
      job.timer = setTimeout(() => fail('The local model stopped responding.'), 120_000);
    }
    worker.onerror = worker.onmessageerror = () => fail('Could not start the local model.');
    worker.onmessage = ({ data }) => {
      if (active !== job) return;
      watch();
      if (data.error) return fail(data.error);
      if (data.status) onStatus?.(data.status);
      if (data.text) onText?.(data.text);
      if (data.answer) {
        clearTimeout(job.timer);
        active = undefined;
        resolve(data.answer);
        onTokens?.(data.tokens);
      }
    };
    watch();
    worker.postMessage(input);
  });
}
