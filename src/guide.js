import {locale, t} from './i18n.js';

// A small model can invent routes. Keep map directions and the station's
// glossary separate from generated answers and label them in the chat.
const routes = [
  [/^(?:memory grove|grove)$/, /^(?:bosque|arboleda) de (?:la )?memoria$/, 'Go through the gate and take the first bridge on the left to Memory Grove.'],
  [/^(?:neuron city|neurons?|synapses?)$/, /^(?:neuronas?|sinapsis|ciudad (?:neuronal|de (?:las )?neuronas))$/, 'Take the first bridge on the left. Jump from its glowing circle to enter Neuron City. Jump again to follow a connection, or aim as you jump to choose a branch.'],
  [/^(?:lens lookout|lookout)$/, /^mirador(?: de la lente)?$/, 'Pass the bridge to Memory Grove. Take the next bridge on the right to reach Lens Lookout.'],
  [/^(?:castle|crown terrace)$/, /^(?:castillo|terraza de la corona)$/, 'Stay on the main railway through both junctions. The tracks climb to Crown Terrace at the castle.'],
  [/^(?:princess(?: claude)?|claude)$/, /^princesa(?: claude)?$/, 'Princess Claude stands to the right of the gate at Token Station. Walk up to her and press E or tap Talk to Claude.'],
  [/^(?:(?:floating )?books?|my (?:books?|questions|prompts|answers))(?: in memory grove)?$/, /^(?:mis? )?(?:libros?(?: flotantes?)?|preguntas?|prompts?|respuestas?)(?: en memory grove)?$/, 'Collect every glowing word. Go to Memory Grove on the first left, stand on the shadow under a floating book and jump. You can also reopen your last six books there.'],
  [/^(?:token station|station|start|home)$/, /^(?:estacion(?: de tokens)?|inicio|principio|casa)$/, 'Press R or tap the home icon to return to Token Station. Your conversation and books stay with you.'],
];

function spanishDestination(q) {
  const route = q.match(/^(?:donde (?:estan?|quedan?|se encuentran?)|llevame|direcciones) (.+)$/)
    ?? q.match(/^(?:como|donde) (?:se |puedo )?(?:llegar?|llego|ir|voy|volver|vuelvo|regresar?|regreso|encontrar|encuentro|buscar?|busco|subir|subo|saltar?|salto|atrapar?|atrapo|recoger|recojo|leer|leo|abrir|abro) (.+)$/);
  return route?.[1].replace(/^(?:(?:a|al|en|hasta|hacia) )?(?:(?:el|la|los|las|un|una) )?/, '');
}

export function stationGuide(question, location) {
  const q = question.toLowerCase().trim().replace(/[?!.]+$/, '');
  const es = locale === 'es' ? q.normalize('NFD').replace(/\p{M}/gu, '').replace(/^[¿¡]+/, '').trim().replace(/\s+/g, ' ') : '';
  if (/^where am i(?: now| right now)?$/.test(q) || /^donde (?:estoy|me encuentro)(?: ahora(?: mismo)?)?$/.test(es)) {
    return t("You're at {name}.", {name:location});
  }
  if (/^(?:jetpack|how (?:do i|can i|to) (?:fly|use (?:my |the )?jetpack))$/.test(q)
      || /^(?:como (?:puedo |se )?(?:volar|vuelo|vuela)|(?:como (?:puedo |se )?(?:uso|usar?|utilizo|utilizar?|funciona) (?:el |mi |la )?)?(?:jetpack|mochila (?:propulsora|a reaccion)))$/.test(es)) {
    return t('Hold Space or the jump button to rise. Steer with the movement controls. Release to descend and recharge. Jumping off an edge fires a short burst. If you fall, the teal pipes carry you back to Token Station.');
  }
  if (/^(?:help|how (?:do i|to) (?:play|start)|what (?:do i do|can i do|is token station))(?: here| this game)?$/.test(q)
      || /^(?:ayuda|como (?:se juega|juego|empiezo|comienzo|(?:puedo )?(?:jugar|empezar))|que (?:hago|puedo hacer|debo hacer))(?: aqui| (?:a |en )?(?:este juego|token station))?$/.test(es)
      || /^(?:que es|como funciona|de que trata|de que va) (?:este juego|token station)$/.test(es)) {
    return t('Send a question and walk through the gate with WASD, the arrow keys or the left stick. Follow the words to make a book. Take the first left to visit Memory Grove or jump from the glowing circle to climb the neurons.');
  }
  if (/^que (?:aprendo|puedo aprender|voy a aprender)(?: aqui| en (?:este juego|token station))?$/.test(es)) {
    return t('A language model uses the context to predict one token at a time. Defend the signal in Neuron City to watch an answer appear token by token. The glowing pads illustrate the process.');
  }
  const route = q.match(/^(?:where (?:is|are)|where['’]s|take me to|directions to|(?:how|where) (?:do i|can i|to) (?:get|go|find|reach|climb|catch|collect|read|open|jump|return)) (.+)$/);
  const target = spanishDestination(es);
  const destination = target || route?.[1].replace(/^(?:back )?(?:(?:to|on|onto) )?(?:(?:a|the) )?/, '');
  if (destination) {
    for (const [pattern, alias, directions] of routes) {
      if (pattern.test(destination) || (target && alias.test(destination))) return t(directions);
    }
  }
  const topic = es.match(/^(?:que (?:es|son)|para que sirve|como funciona|explica(?:me)?|define) (?:(?:el|la|los|las|un|una) )?(.+)$/)?.[1] ?? '';
  if (/^(?:what (?:is|are)|what['’]s|explain|define) (?:a |the )?(?:kv[ -]?cache|key[ -]value cache)$/.test(q)
      || /^(?:kv[ -]?cache|cache (?:kv|(?:de )?clave-valor|de clave y valor|de claves y valores))$/.test(topic)) {
    return t('A transformer saves attention keys and values for earlier tokens in a KV cache. When it generates the next token, it can reuse those calculations instead of processing the whole prompt again.');
  }
  if (/^(?:what (?:is|are)|what['’]s|explain|define) (?:a |the )?tokens?(?: in (?:an? )?(?:llm|language model|ai))?$/.test(q)
      || /^tokens?(?: (?:en|de) (?:(?:un|una|la) )?(?:llm|modelo de lenguaje|ia|inteligencia artificial))?$/.test(topic)) {
    return t('A token is a piece of text, such as a word, part of a word or punctuation. The glowing tiles group your prompt into up to eight pieces so you can collect them. The model uses its own tokenizer.');
  }
  if (/^(?:how (?:does a language model|do you) remember (?:a|our|this) conversation|what is (?:a|the) context window)$/.test(q)
      || topic === 'ventana de contexto'
      || /^como (?:recuerdas?|(?:un|el) (?:modelo de lenguaje|llm) recuerda) (?:(?:un|el) (?:modelo de lenguaje|llm) )?(?:una|la|nuestra|esta) conversacion(?: (?:un|el) (?:modelo de lenguaje|llm))?$/.test(es)) {
    return t('A context window holds the text a model can read at once. Token Station sends the last three exchanges with your new question to the local model. Books keep up to six completed trails for you to revisit.');
  }
  return null;
}
