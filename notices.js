import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const pkg=path=>JSON.parse(read(path+'/package.json'));
const label=name=>name+' '+pkg('node_modules/'+name).version;
const license=(name,file='LICENSE')=>read('node_modules/'+name+'/'+file);

// Serve the original terms as plain text. No license downloads during a build
// and no need to load the long notices when starting the game.
export function notices(){
  return [
    'Token Station v'+pkg('.').version,
    read('LICENSE'),
    'THIRD-PARTY SOFTWARE AND MODEL',
    'The following components retain their own licenses.',
    label('three'),license('three'),
    label('obscenity'),license('obscenity','LICENSE.md'),
    '@huggingface/jinja (bundled with Transformers.js)',license('@huggingface/jinja'),
    label('onnxruntime-web')+' (including WebAssembly and common code)',
    label('onnxruntime-common'),
    read('licenses/onnxruntime-MIT.txt'),
    label('@huggingface/transformers')+' (bundled and minified)',
    'Google LLC code in ONNX Runtime Web. Copyright 2019, 2020, 2021 Google LLC. All Rights Reserved.',
    'HuggingFaceTB/SmolLM2-360M-Instruct (downloaded separately from Hugging Face)',
    'https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct',
    license('@huggingface/transformers'),
    label('esbuild')+' (build tool)',license('esbuild','LICENSE.md'),
    'SUPPLEMENTAL NOTICES',
    'Microsoft publishes these notices for ONNX Runtime 1.22.0 across platforms. Some listed components apply only to other builds.',
    read('licenses/onnxruntime-1.22.0-notices.txt'),
  ].join('\n\n');
}
