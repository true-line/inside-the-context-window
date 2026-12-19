// A small model can invent routes. Keep map directions and the station's
// glossary separate from generated answers and label them in the chat.
const routes = [
  [/^(?:memory grove|grove)$/, 'Go through the gate and take the first bridge on the left to Memory Grove.'],
  [/^(?:neuron city|neurons?|synapses?)$/, 'Take the first bridge on the left. Jump from its glowing circle to enter Neuron City. Jump again to follow a connection, or aim as you jump to choose a branch.'],
  [/^(?:lens lookout|lookout)$/, 'Pass the bridge to Memory Grove. Take the next bridge on the right to reach Lens Lookout.'],
  [/^(?:castle|crown terrace)$/, 'Stay on the main railway through both junctions. The tracks climb to Crown Terrace at the castle.'],
  [/^(?:princess(?: claude)?|claude)$/, 'Princess Claude stands to the right of the gate at Token Station. Walk up to her and press E or tap Talk to Claude.'],
  [/^(?:(?:floating )?books?|my (?:books?|questions|prompts|answers))(?: in memory grove)?$/, 'Collect every glowing word. Go to Memory Grove on the first left, stand on the shadow under a floating book and jump. You can also reopen your last six books there.'],
  [/^(?:token station|station|start|home)$/, 'Press R or tap the home icon to return to Token Station. Your conversation and books stay with you.'],
];

export function stationGuide(question, location) {
  const q = question.toLowerCase().trim().replace(/[?!.]+$/, '');
  if (/^where am i(?: now| right now)?$/.test(q)) return "You're at " + location + '.';
  if (/^(?:jetpack|how (?:do i|can i|to) (?:fly|use (?:my |the )?jetpack))$/.test(q)) {
    return 'Hold Space or the jump button to rise. Steer with the movement controls. Release to descend and recharge. Jumping off an edge fires a short burst. If you fall, the teal pipes carry you back to Token Station.';
  }
  if (/^(?:help|how (?:do i|to) (?:play|start)|what (?:do i do|can i do|is token station))(?: here| this game)?$/.test(q)) {
    return 'Send a question and walk through the gate with WASD, the arrow keys or the left stick. Follow the words to make a book. Take the first left to visit Memory Grove or jump from the glowing circle to climb the neurons.';
  }
  const route = q.match(/^(?:where (?:is|are)|where['’]s|take me to|directions to|(?:how|where) (?:do i|can i|to) (?:get|go|find|reach|climb|catch|collect|read|open|jump|return)) (.+)$/);
  if (route) {
    const destination = route[1].replace(/^(?:back )?(?:(?:to|on|onto) )?(?:(?:a|the) )?/, '');
    for (const [pattern, directions] of routes) if (pattern.test(destination)) return directions;
  }
  if (/^(?:what (?:is|are)|what['’]s|explain|define) (?:a |the )?(?:kv[ -]?cache|key[ -]value cache)$/.test(q)) {
    return 'A transformer saves attention keys and values for earlier tokens in a KV cache. When it generates the next token, it can reuse those calculations instead of processing the whole prompt again.';
  }
  if (/^(?:what (?:is|are)|what['’]s|explain|define) (?:a |the )?tokens?(?: in (?:an? )?(?:llm|language model|ai))?$/.test(q)) {
    return 'A token is a piece of text, such as a word, part of a word or punctuation. The glowing tiles group your prompt into up to eight pieces so you can collect them. The model uses its own tokenizer.';
  }
  if (/^(?:how (?:does a language model|do you) remember (?:a|our|this) conversation|what is (?:a|the) context window)$/.test(q)) {
    return 'A context window holds the text a model can read at once. Token Station sends the last three exchanges with your new question to the local model. Books keep up to six completed trails for you to revisit.';
  }
  return null;
}
