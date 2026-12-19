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

export async function ask(prompt, history = [], onStatus, onText) {
  if (active) cancel();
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
      }
    };
    watch();
    worker.postMessage({ prompt, history: history.slice(-6) });
  });
}
