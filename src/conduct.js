import {RegExpMatcher, englishDataset, englishRecommendedTransformers} from 'obscenity';

const language=new RegExpMatcher({...englishDataset.build(),...englishRecommendedTransformers});
const abuse=/\b(?:idiots?|morons?|losers?|stupid|dumbass|trash player|retard(?:ed)?|kys|shut up|go die|go to hell|kill (?:yourself|urself|you|u)|(?:i (?:will|ll)|im going to|i m going to) hurt (?:you|u)|nobody likes (?:you|u)|(?:you|u) (?:suck|(?:are |r |re )?(?:trash|dumb|ugly|worthless))|i hate (?:you|u)|nudes?|sext(?:ing)?|naked|porn|boobs?|send pics)\b/i;
const threats=/\b(?:hurt|kill|destroy|shoot|stab|smash|beat|hit|murder|punch|kick|attack|burn|crush|ruin) (?:you|u|ur|your|him|her|them|everyone|yourself|myself)\b|\b(?:going to|gonna|will|ll|wanna|want to) (?:hurt|kill|shoot|stab|murder|punch|beat up)\b/i;
const contact=/(?:https?:|www\.|@|\b\w+\.(?:com|org|net|gg|io|me|link|xyz)\b|(?:\d[ ()+.-]*){7}|\b(?:discord|snapchat|whatsapp|telegram|phone number|home address|how old are you)\b)/i;
export const roles=['scout','healer','tank','engineer'];

export function friendly(text){
  if(typeof text!=='string'||!text.trim()||text.length>208||/[\p{Cc}\p{Cf}]/u.test(text))return false;
  const value=text.normalize('NFKC');
  const spaced=value.normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ');
  // Catch split letters and punctuated variants as well as whole words.
  const joined=spaced.replace(/(?:\b\w ){2,}\w\b/g,match=>match.replaceAll(' ',''));
  const simple=joined.toLowerCase().replaceAll('0','o').replaceAll('1','i').replaceAll('3','e').replaceAll('5','s');
  return !contact.test(value)&&!contact.test(spaced)&&!threats.test(simple)&&!abuse.test(simple)&&![value,spaced,joined,value.replace(/[._*~|/-]/g,'')].some(
    s=>language.hasMatch(s)||abuse.test(s));
}
export function validName(name){
  return typeof name==='string'&&name.length<=16&&/^[\p{L}\p{N}][\p{L}\p{N} _-]*$/u.test(name)
    &&!/^(?:system|admin|moderator|openai|princessclaude|stationguide|chatgpt)$/i.test(name.replace(/[ _-]/g,''))
    && friendly(name);
}

// Strip whole words, including suffixes that follow a profanity match.
export function cleanDraft(text){
  const draft=text.normalize('NFKC').replace(/’/g,"'");
  const masked=draft.split('');
  for(const {startIndex,endIndex} of language.getAllMatches(draft)){
    let start=startIndex,end=endIndex+1;
    while(start>0&&/\p{L}/u.test(draft[start-1]))start--;
    while(end<draft.length&&/\p{L}/u.test(draft[end]))end++;
    masked.fill(' ',start,end);
  }
  return masked.join('').replace(/\b(?:damn|hell|heck)\b/gi,' ')
    .replace(/\b(?:you(?:'re| are)? (?:an? )?)?(?:idiot|moron|loser|stupid)\b/gi,' ')
    .replace(/\b(where|what|why|who|when|how) the\s+(?=are|is|do|did|can|will)/gi,'$1 ')
    .replace(/\s+/g,' ').replace(/^[, .!?]+| +(?=[,?.!])/g,'').trim();
}
