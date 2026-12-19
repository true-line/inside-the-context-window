import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chooseLocale,setLocale,spanish,t} from '../src/i18n.js';

test('use the first supported language, including regional variants, then English',()=>{
  assert.equal(chooseLocale('pt-BR','es-419','en'),'es');
  assert.equal(chooseLocale(null,'EN_us','es-MX'),'en');
  assert.equal(chooseLocale('ES-mx'),'es');
  assert.equal(chooseLocale('fr','de'),'en');
  assert.equal(chooseLocale(),'en');
});

test('switching languages preserves inserted values and unknown labels',context=>{
  context.after(()=>setLocale('en'));
  setLocale('es-MX');
  assert.equal(t('Message {name}',{name:'Stop'}),'Mensaje para Stop');
  assert.equal(t('Message {name}',{name:'$& {name}'}),'Mensaje para $& {name}');
  assert.equal(t('Loading SmolLM2 · 42%'),'Cargando SmolLM2 · 42%');
  assert.equal(t('constructor'),'constructor');
  assert.equal(t('Crown Terrace'),'Crown Terrace');
  setLocale('en');
  assert.equal(t('Message {name}',{name:'Stop'}),'Message Stop');
});

test('translations preserve all interpolation fields',()=>{
  const fields=line=>Array.from(line.matchAll(/\{(\w+)\}/g),m=>m[1]).sort();
  for(const [key,line] of Object.entries(spanish)){
    assert.ok(line.trim(),key);
    assert.deepEqual(fields(line),fields(key),key);
  }
});

test('static interface text and accessibility labels have Spanish translations',()=>{
  const html=readFileSync(new URL('../src/index.html',import.meta.url),'utf8');
  const labels=Array.from(html.matchAll(/(?:aria-label|title|placeholder|data-heading)="([^"]+)"/g),m=>m[1]);
  const texts=html.split(/<[^>]*>/).map(s=>s.trim()).filter(s=>/[a-z]{2}/i.test(s));
  const names=new Set(['Token Station','OpenAI','English','Español']);
  const missing=[...texts,...labels].filter(key=>!names.has(key)&&!Object.hasOwn(spanish,key));
  assert.deepEqual(missing,[]);
});
