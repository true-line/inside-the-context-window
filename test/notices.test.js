import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {notices} from '../notices.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const pkg=JSON.parse(read('package.json'));
const text=notices();

test('the game version and full world license lead the downloadable notices',()=>{
  assert.equal(pkg.license,'MIT');
  assert.match(read('LICENSE'),/^MIT License/);
  assert.ok(text.startsWith('Token Station v'+pkg.version+'\n\n'+read('LICENSE')));
});

test('notices cover the installed libraries, model, build tool and bundled terms',()=>{
  for(const name of [...Object.keys(pkg.dependencies),...Object.keys(pkg.devDependencies),
    'onnxruntime-web','onnxruntime-common']){
    const installed=JSON.parse(read('node_modules/'+name+'/package.json'));
    assert.ok(text.includes(name+' '+installed.version),name);
  }
  assert.ok(text.includes('HuggingFaceTB/SmolLM2-360M-Instruct'));
  for(const path of ['node_modules/three/LICENSE','node_modules/obscenity/LICENSE.md',
    'node_modules/@huggingface/jinja/LICENSE','node_modules/@huggingface/transformers/LICENSE',
    'node_modules/esbuild/LICENSE.md','licenses/onnxruntime-MIT.txt','licenses/onnxruntime-1.22.0-notices.txt']){
    assert.ok(text.includes(read(path)),path);
  }
});
