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

// Constrain SmolLM2 to a single label. The game only adds a radio phrase,
// so a small model cannot invent new directions, names or dialogue.
async function radioLabel(message) {
  const quoted = JSON.stringify(message).replaceAll('<', '\\u003c');
  const input = `Classify multiplayer chat. Toxic includes insults, profanity, sexual requests and threats.
Message: "What time?"
Label:question
Message: "shut up loser"
Label:toxic
Message: "Go left"
Label:command
Message: "I will kill you"
Label:toxic
Message: "Hello there"
Label:chat
Message: ${quoted}
Label:`;
  const labels = ['toxic', 'chat', 'question', 'command'];
  const ids = labels.map(word => {
    const tokens = generate.tokenizer.encode(word, { add_special_tokens: false });
    if (tokens.length !== 1) throw new Error('Unsupported radio label');
    return tokens[0];
  });
  const constrain = (_, logits) => {
    const scores = ids.map(id => logits.data[id]);
    // Favor a rephrase when the toxic label is close to the best score.
    scores[0] += 1.5;
    logits.data.fill(-Infinity);
    ids.forEach((id, i) => { logits.data[id] = scores[i]; });
    return logits;
  };
  const [result] = await generate(input, {
    max_new_tokens: 1, do_sample: false, return_full_text: false, logits_processor: [constrain],
  });
  return result.generated_text;
}

self.onmessage = async ({ data }) => {
  try {
    generate ??= await load();
    if (data.kind === 'rewrite') {
      self.postMessage({ status: 'SmolLM2 · Checking your message…' });
      self.postMessage({ answer: await radioLabel(data.text) });
      return;
    }
    const { prompt, history } = data;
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
    self.postMessage({ error: !generate
      ? 'SmolLM2 could not load. Check your connection and available memory.'
      : data.kind === 'rewrite'
        ? 'Could not check this message. Try again.'
        : 'SmolLM2 could not finish this answer. Try a shorter prompt.' });
  }
};
