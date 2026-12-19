import {build} from 'esbuild';
import {copyFileSync, cpSync, mkdirSync, writeFileSync} from 'node:fs';
import {notices} from './notices.js';
const site=process.argv.includes('--site');
const outdir=site?'dist/client':'dist';
mkdirSync(outdir,{recursive:true});
await build({entryPoints:['src/main.js','src/inference.js'],bundle:true,minify:true,format:'esm',platform:'browser',target:'es2022',outdir,legalComments:'eof',define:{'import.meta.sites':String(site)}});
for(const ext of ['mjs','wasm']){
  const name='ort-wasm-simd-threaded.jsep.'+ext;
  copyFileSync('node_modules/@huggingface/transformers/dist/'+name,outdir+'/'+name);
}
for(const file of ['index.html','style.css'])copyFileSync('src/'+file,outdir+'/'+file);
writeFileSync(outdir+'/licenses.txt',notices());
if(site){
  mkdirSync('dist/server',{recursive:true});
  await build({entryPoints:['src/server.js'],outfile:'dist/server/index.js',bundle:true,
    format:'esm',platform:'browser',target:'es2022',minify:true});
  cpSync('drizzle','dist/drizzle',{recursive:true});
}
if(process.argv.includes('--serve')){
  const {spawn}=await import('node:child_process');
  spawn('python3',['-m','http.server','3000','--bind','127.0.0.1','-d','dist'],{stdio:'inherit'});
}
