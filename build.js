import {build} from 'esbuild';
import {copyFileSync, mkdirSync} from 'node:fs';
mkdirSync('dist',{recursive:true});
await build({entryPoints:['src/main.js','src/inference.js'],bundle:true,minify:true,format:'esm',platform:'browser',target:'es2022',outdir:'dist',legalComments:'eof'});
for(const ext of ['mjs','wasm']){
  const name='ort-wasm-simd-threaded.jsep.'+ext;
  copyFileSync('node_modules/@huggingface/transformers/dist/'+name,'dist/'+name);
}
for(const file of ['index.html','style.css'])copyFileSync('src/'+file,'dist/'+file);
if(process.argv.includes('--serve')){
  const {spawn}=await import('node:child_process');
  spawn('python3',['-m','http.server','3000','--bind','127.0.0.1','-d','dist'],{stdio:'inherit'});
}
