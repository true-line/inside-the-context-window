import {RegExpMatcher, englishDataset, englishRecommendedTransformers} from 'obscenity';

const language=new RegExpMatcher({...englishDataset.build(),...englishRecommendedTransformers});
const abuse=/\b(?:idiots?|morons?|losers?|stupid|dumbass|trash player|retard(?:ed)?|kys|shut up|go die|go to hell|kill (?:yourself|urself|you|u)|(?:i (?:will|ll)|im going to|i m going to) hurt (?:you|u)|nobody likes (?:you|u)|(?:you|u) (?:suck|(?:are |r |re )?(?:trash|dumb|ugly|worthless))|i hate (?:you|u)|nudes?|sext(?:ing)?|naked|porn|boobs?|send pics)\b/i;
const contact=/(?:https?:|www\.|@|\b\w+\.(?:com|org|net|gg|io|me|link|xyz)\b|(?:\d[ ()+.-]*){7}|\b(?:discord|snapchat|whatsapp|telegram|phone number|home address|how old are you)\b)/i;
export const roles=['scout','healer','tank','engineer'];

export function friendly(text){
  if(typeof text!=='string'||!text.trim()||text.length>208||/[\p{Cc}\p{Cf}]/u.test(text))return false;
  const value=text.normalize('NFKC');
  const spaced=value.normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ');
  // Catch split letters and punctuated variants as well as whole words.
  const joined=spaced.replace(/(?:\b\w ){2,}\w\b/g,match=>match.replaceAll(' ',''));
  const simple=joined.toLowerCase().replaceAll('0','o').replaceAll('1','i').replaceAll('3','e').replaceAll('5','s');
  return !contact.test(value)&&!contact.test(spaced)&&!abuse.test(simple)&&![value,spaced,joined,value.replace(/[._*~|/-]/g,'')].some(
    s=>language.hasMatch(s)||abuse.test(s));
}
export function validName(name){
  return typeof name==='string'&&name.length<=16&&/^[\p{L}\p{N}][\p{L}\p{N} _-]*$/u.test(name)
    &&!/^(?:system|admin|moderator|openai|princessclaude|stationguide|chatgpt)$/i.test(name.replace(/[ _-]/g,''))
    && friendly(name);
}
