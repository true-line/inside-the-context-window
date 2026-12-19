import {modelProgress} from './progress.js';
import {replyPrefixes} from './model.js';
import { env, pipeline, TextStreamer } from '@huggingface/transformers';

// Only model assets cross the network. Inference runs on this worker's CPU
// thread so the renderer keeps the GPU and the main thread remains free.
env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = new URL('./', self.location.href).href;
const model = 'HuggingFaceTB/SmolLM2-360M-Instruct';
const revision = 'a10cc1512eabd3dde888204e902eca88bddb4951';
let generate;

async function load() {
  self.postMessage({ status: 'Loading SmolLM2…' });
  return pipeline('text-generation', model, {
    revision, dtype: 'q8', device: 'wasm',
    progress_callback: modelProgress(message=>self.postMessage(message)),
  });
}

self.onmessage = async ({ data: { prompt, history } }) => {
  try {
    generate ??= await load();
    self.postMessage({ status: 'SmolLM2 · Writing an answer…' });
    let text = '';
    const ids = [];
    const streamer = new TextStreamer(generate.tokenizer, {
      skip_prompt: true,
      token_callback_function(chunk) { ids.push(...chunk); },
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
    self.postMessage({ answer, tokens: replyPrefixes(generate.tokenizer, ids, answer) });
  } catch (error) {
    console.warn('Local generation failed', error);
    self.postMessage({ error: generate
      ? 'SmolLM2 could not finish this answer. Try a shorter prompt.'
      : 'SmolLM2 could not load. Check your connection and available memory.' });
  }
};
