import {createHash} from 'node:crypto';
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {dirname,extname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const out=join(root,'dist');
const versionable=new Set(['.html','.js','.css']);
const reference=/(\.\/[^"'()\s]+?\.(?:js|css|png|webp|woff2))(\?v=[a-f0-9]{12})?(?=["')])/g;
const files=['index.html','willow.css','willow.js','README.md','WILLOWBANK_ART.md','ORION_BLUE_30FPS_STUDY.md','.nojekyll'];

async function walk(path) {
  const entries=await readdir(join(root,path),{withFileTypes:true});
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const name=join(path,entry.name);
    if (entry.isDirectory()) await walk(name);
    else if (entry.isFile()) files.push(name);
  }
}
await Promise.all([walk('src'),walk('assets')]);
files.sort();
const hash=createHash('sha256');
const inputs=new Map();
for (const name of files) {
  const raw=await readFile(join(root,name));
  const body=versionable.has(extname(name))?raw.toString('utf8').replace(reference,'$1'):raw;
  inputs.set(name,body);
  hash.update(name).update('\0').update(body).update('\0');
}
const release=hash.digest('hex').slice(0,12);
for (const [name,body] of inputs) {
  const target=join(out,name);
  await mkdir(dirname(target),{recursive:true});
  await writeFile(target,typeof body==='string'?body.replace(reference,'$1?v='+release):body);
}
await writeFile(join(out,'build-info.json'),JSON.stringify({title:'Willowbank Market',release},null,2)+'\n');
console.log('Built Willowbank Market '+release+' in dist/.');
