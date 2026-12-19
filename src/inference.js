import { env, pipeline, TextStreamer } from '@huggingface/transformers';

// Only model assets cross the network. Inference runs on this worker's CPU
// thread so the renderer keeps the GPU and the main thread remains free.
env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = new URL('./', self.location.href).href;
const model = 'HuggingFaceTB/SmolLM2-360M-Instruct';
const revision = 'a10cc1512eabd3dde888204e902eca88bddb4951';
const modelBytes = 364_564_671; // Size of model_quantized.onnx at this revision
let generate;

async function load() {
  self.postMessage({ status: 'Loading SmolLM2…' });
  let last = -1;
  return pipeline('text-generation', model, {
    revision, dtype: 'q8', device: 'wasm',
    progress_callback({ status, file, loaded }) {
      if (!file?.endsWith('.onnx')) return;
      if (status === 'done') self.postMessage({ status: 'Starting SmolLM2…' });
      if (status !== 'progress') return;
      const percent = Math.floor(100 * loaded / modelBytes);
      if (percent === last) return;
      last = percent;
      self.postMessage({ status: 'Loading SmolLM2 · ' + percent + '%' });
    },
  });
}

self.onmessage = async ({ data: { prompt, history } }) => {
  try {
    generate ??= await load();
    self.postMessage({ status: 'Generating…' });
    let text = '';
    const streamer = new TextStreamer(generate.tokenizer, {
      skip_prompt: true,
      callback_function(chunk) {
        text += chunk;
        self.postMessage({ text });
      },
    });
    const [reply] = await generate([
      { role: 'system', content: 'You are a helpful guide at Token Station. Answer in two or three clear, concise sentences.' },
      ...history,
      { role: 'user', content: prompt },
    ], { streamer, max_new_tokens: 128, do_sample: false, repetition_penalty: 1.1 });
    const answer = reply.generated_text.at(-1).content.trim();
    if (!answer) throw new Error('Empty answer');
    self.postMessage({ answer });
  } catch (error) {
    console.warn('Local generation failed', error);
    self.postMessage({ error: generate
      ? 'SmolLM2 could not finish this answer. Try a shorter prompt.'
      : 'SmolLM2 could not load. Check your connection and available memory.' });
  }
};
