import {chooseLocale,locale,setLocale,spanish,t} from './i18n.js';

function saved(key){
  try{return window.localStorage.getItem('token-station.'+key);}catch{return null;}
}
function remember(key,value){
  try{window.localStorage.setItem('token-station.'+key,value);}catch{/* Tab only. */}
}

// Capture just the initial interface, before players, prompts and model output
// exist. Relabeling text nodes preserves controls, handlers and focus.
function staticLabels(){
  const labels=[];
  const walker=document.createTreeWalker(document.body,window.NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    const original=node.data,key=original.trim();
    if(Object.hasOwn(spanish,key))labels.push(()=>{node.data=original.replace(key,()=>t(key));});
  }
  for(const element of document.querySelectorAll('[title],[aria-label],[placeholder],[data-heading]')){
    for(const attr of ['title','aria-label','placeholder','data-heading']){
      const key=element.getAttribute(attr);
      if(!key||!Object.hasOwn(spanish,key))continue;
      labels.push(()=>{
        if(document.body.classList.contains('directing')&&element.closest('#dock form'))return;
        element.setAttribute(attr,t(key));
      });
    }
  }
  return ()=>{
    document.documentElement.lang=locale;
    document.title=t('Token Station · Inside the Context Window');
    for(const render of labels)render();
  };
}

export function setupPreferences(){
  const render=staticLabels(),selectors=document.querySelectorAll('[data-language]');
  const query=new URLSearchParams(window.location.search);
  function apply(lang){
    setLocale(lang);
    render();
    for(const control of selectors)control.value=locale;
  }
  const {languages,language}=window.navigator;
  apply(chooseLocale(query.get('lang'),saved('locale'),...(languages??[language])));
  for(const control of selectors)control.onchange=()=>{
    apply(control.value);
    remember('locale',locale);
    if(query.has('lang')){
      const url=new URL(window.location.href);
      url.searchParams.set('lang',locale);
      window.history.replaceState(window.history.state,'',url);
    }
    window.dispatchEvent(new window.Event('languagechange'));
  };
  const motion=document.getElementById('reduceMotion');
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  function syncMotion(){
    const preference=saved('reduceMotion');
    motion.checked=preference===null?media.matches:preference==='true';
    document.body.classList.toggle('reduced',motion.checked);
  }
  syncMotion();
  media.addEventListener?.('change',syncMotion);
  motion.onchange=()=>{
    remember('reduceMotion',String(motion.checked));
    document.body.classList.toggle('reduced',motion.checked);
  };
  return motion;
}
