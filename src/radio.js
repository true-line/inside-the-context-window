import {cleanDraft, friendly} from './conduct.js';

// Give the decoder alternate robot expressions for movement and conversation.
// Only matched phrases can change. Names, coordinates and negations between
// them remain literal, even when the model would prefer to invent new ones.
const phrases=[
  [/\bwhere (?:are you|r u)\b/i,'What are your coordinates','What is your unit location'],
  [/\bwhat(?: is|'s) your name\b/i,'What is your unit designation','What is your callsign'],
  [/\bwhat are you doing\b/i,'What task is your unit executing','What is your current operation'],
  [/\bhow are you\b/i,'What is your system status','How are your circuits functioning'],
  [/\bwhere is\b/i,'What is the location of','Requesting coordinates for'],
  [/\bcan you help me find\b/i,'Can you assist in locating','Can your unit help locate'],
  [/\bcan you help me\b/i,'Can you assist this unit','Can your unit assist me'],
  [/\bcan you\b/i,'Can your unit','Could your unit'],
  [/\bcome here\b/i,'report to my coordinates','navigate to this location'],
  [/\bmeet (?:me|us) at\b/i,'rendezvous at','sync positions at'],
  [/\bmeet (?!(?:at|by|near|with|in|on)\b)/i,'rendezvous with ','link up with '],
  [/\blet'?s go\b/i,'activate movement protocol','engage locomotion'],
  [/\b(?:go|move|head) (?:to|towards?)\b/i,'navigate to','set course for'],
  [/\b(?:go|head|move|walk) (?=to|left|right|up|down|straight|forward|back|over|under|through|past)/i,'navigate ','proceed '],
  [/\bjump\b/i,'activate jump jets','engage jump thrusters'],
  [/\brepair\b/i,'restore','run repairs on'],
  [/\bstop\b/i,'halt','deactivate'],
  [/\b(?:i am|i'm|im) at\b/i,'unit position is','current coordinates are'],
  [/\b(?:i am|i'm|im)\b/i,'this unit is','this bot is'],
  [/\bi (?:like|love)\b/i,'this unit enjoys','my circuits light up for'],
  [/\bi need\b/i,'this unit requires','requesting'],
  [/\b(?:thanks|thank you|thx|ty)\b/i,'gratitude transmitted','appreciation signal sent'],
  [/\b(?:hi|hello|hey|hiya|yo)\b/i,'greetings','beep boop, greetings'],
  [/\b(?:gg|good game)\b/i,'excellent team synchronization','mission performance rated excellent'],
  [/\b(?:nice|great|good|awesome) (?:job|work)\b/i,'mission performance excellent','high efficiency detected'],
  [/\b(?:awesome|amazing|cool)\b/i,'spectacular by my calculations','off the efficiency scale'],
  [/\b(?:ok|okay|yes|yep|yeah)\b/i,'affirmative','signal acknowledged'],
  [/\b(?:sorry|my bad)\b/i,'error acknowledged, apologies','apology signal sent'],
  [/\b(?:i )?need help\b/i,'requesting assistance','assistance required'],
  [/\bhelp\b/i,'assist','aid'],
  [/\bwait\b/i,'hold position','enter standby'],
  [/\bfollow\b/i,'track','follow the signal of'],
  [/\byour\b/i,"your unit's","your bot's"],
  [/\bmy\b/i,"this unit's","this bot's"],
  [/\bme\b/i,'this unit','this bot']
];
const cooldown=['Frustration detected. Cooling my circuits.','Overload detected. Pausing for a reset.'];

export function robotLines(text){
  const draft=cleanDraft(text);
  if(!friendly(draft)||/^(?:you|u|off|an?|the|yourself|you are|you're|send|i will)[!.? ]*$/i.test(draft))return cooldown;
  // Apply up to two disjoint edits, never re-editing generated words.
  const edits=[];
  for(const [pattern,...options] of phrases){
    const match=draft.match(pattern);
    if(!match)continue;
    const start=match.index,end=start+match[0].length;
    if(edits.some(e=>start<e.end&&end>e.start))continue;
    edits.push({start,end,options});
    if(edits.length===2)break;
  }
  if(!edits.length)return friendly(text)?[]:cooldown;
  let lines=[draft];
  for(const {start,end,options} of edits.sort((a,b)=>b.start-a.start)){
    lines=lines.flatMap(line=>options.map(option=>line.slice(0,start)+option+line.slice(end)));
  }
  const ending=/[.!?]$/.test(draft)?'':/^(?:can|where|what|how)\b/i.test(draft)?'?':'.';
  const variants=lines.map(line=>line[0].toUpperCase()+line.slice(1)+ending);
  const allowed=variants.filter(friendly);
  return allowed.length?allowed:cooldown;
}

// Restrict the next token to continuations of the generated prefix. Do not
// change logits within that set. SmolLM2 supplies the actual token scores.
export function constrainRadio(tokenizer,lines){
  const paths=lines.map(line=>[...tokenizer.encode(line,{add_special_tokens:false}),tokenizer.eos_token_id]);
  let start;
  return ([ids],logits)=>{
    start??=ids.length;
    const prefix=ids.slice(start).map(Number);
    const choices=new Map();
    for(const path of paths){
      if(!prefix.every((id,i)=>path[i]===id))continue;
      const next=path[prefix.length];
      choices.set(next,logits.data[next]);
    }
    if(!choices.size)throw new Error('No radio continuation');
    logits.data.fill(-Infinity);
    for(const [id,score] of choices)logits.data[id]=score;
    return logits;
  };
}

// For open-ended chat, reject basic changes in direction, quantity or polarity.
export function keepsDetails(source,output){
  if(source.trim().endsWith('?')&&!output.endsWith('?'))return false;
  const anchors=line=>line.toLowerCase().match(/\d+|\b(?:left|right|up|down|north|south|east|west|no|never|not|without|before|after)\b|n['’]t\b/g)??[];
  if(JSON.stringify(anchors(source))!==JSON.stringify(anchors(output)))return false;
  const words=output.toLowerCase().match(/[\p{L}\p{N}]+/gu)??[];
  const names=source.match(/(?<!^)\b[A-Z][a-z]+\b/g)??[];
  return names.every(name=>words.includes(name.toLowerCase()))
    &&words.some(word=>word.length>2&&source.toLowerCase().includes(word));
}
