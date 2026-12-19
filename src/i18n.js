import ui from './es.js';
import crew from './crew-es.js';
import guide from './guide-es.js';

export const spanish={...ui,...crew,...guide};
export function chooseLocale(...preferences){
  for(const value of preferences){
    const lang=String(value).toLowerCase().split(/[-_]/)[0];
    if(lang==='es'||lang==='en')return lang;
  }
  return 'en';
}
export let locale='en';
export function setLocale(value){
  locale=chooseLocale(value);
}

export function t(key,values){
  if(!key)return key;
  if(locale==='es'&&key.startsWith('Loading SmolLM2 · ')){
    return key.replace('Loading SmolLM2','Cargando SmolLM2');
  }
  const line=locale==='es'&&Object.hasOwn(spanish,key)?spanish[key]:key;
  return values?line.replace(/\{(\w+)\}/g,(token,name)=>Object.hasOwn(values,name)?String(values[name]):token):line;
}
