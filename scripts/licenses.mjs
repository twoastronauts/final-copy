import fs from 'node:fs/promises';
import path from 'node:path';
const lock=JSON.parse(await fs.readFile('package-lock.json','utf8'));
const inventory=[];const texts=[];
await fs.mkdir('licenses/dependencies',{recursive:true});
for(const [folder,meta] of Object.entries(lock.packages)){
 if(!folder||meta.dev)continue;
 const pkg=await fs.readFile(path.join(folder,'package.json'),'utf8').then(JSON.parse).catch(()=>null);if(!pkg)continue;
 const files=await fs.readdir(folder);const legal=files.filter(f=>/^(LICENSE|LICENCE|COPYING|NOTICE|OFL)([.-]|$)/i.test(f));
 const entry={name:pkg.name,version:pkg.version,license:pkg.license||meta.license||'UNKNOWN',repository:pkg.repository?.url||pkg.repository||'',licenseFiles:[]};
 for(const name of legal){try{const content=await fs.readFile(path.join(folder,name),'utf8');const dest=`licenses/dependencies/${pkg.name.replace(/[@/]/g,'_')}-${pkg.version}-${name}`;await fs.writeFile(dest,content);entry.licenseFiles.push(dest);texts.push(`\n\n## ${pkg.name} ${pkg.version} — ${name}\n\n${content}`);}catch{}}
 if(pkg.name==='@napi-rs/canvas-win32-x64-msvc'){
  const dest='licenses/dependencies/napi-canvas-native-LICENSE';
  await fs.copyFile('node_modules/@napi-rs/canvas/LICENSE',dest);
  await fs.copyFile(path.join(folder,'sbom.cdx.json'),'licenses/canvas-native-sbom.cdx.json');
  entry.licenseFiles.push(dest);texts.push('\nNative canvas uses the @napi-rs/canvas MIT license above. See licenses/canvas-native-sbom.cdx.json for its upstream inventory.');
 }
 if(pkg.name==='pdfjs-dist'){
  for(const subdir of ['standard_fonts','wasm','iccs','cmaps'])for(const name of await fs.readdir(path.join(folder,subdir))){
   if(!/^LICENSE/i.test(name))continue;
   const dest='licenses/dependencies/pdfjs-'+subdir+'-'+name;
   const content=await fs.readFile(path.join(folder,subdir,name),'utf8');
   await fs.writeFile(dest,content);entry.licenseFiles.push(dest);texts.push('\n## PDF.js '+subdir+' '+name+'\n\n'+content);
  }
 }
 inventory.push(entry);
}
// Electron's runtime includes Chromium/Node notices, distributed next to the executable by electron-builder.
for(const [file,dest]of [['node_modules/electron/dist/LICENSE','licenses/Electron-LICENSE.txt'],['node_modules/electron/dist/LICENSES.chromium.html','licenses/Chromium-NOTICES.html']]){await fs.copyFile(file,dest).catch(()=>{});}
await fs.writeFile('licenses/dependency-inventory.json',JSON.stringify(inventory,null,2)+'\n');
const font=await fs.readFile('licenses/CourierPrime-OFL.txt','utf8');
const wordnet=await fs.readFile('licenses/WordNet-3.0-LICENSE.txt','utf8');
await fs.writeFile('THIRD_PARTY_NOTICES.md',`# Third-party notices\n\nFinal Copy application code is GPL-3.0-only. Dependencies retain the licenses below. The application license does not relicense these components.\n\nCourier Prime is an unmodified font from https://github.com/quoteunquoteapps/CourierPrime, under OFL-1.1. Electron's Chromium and Node runtime notices are included in licenses/ and alongside the installed executable. Build-tool dependencies are recorded in package-lock.json and are not application source.\n\n## English thesaurus\n\nThe offline English thesaurus contains synonym sets and glosses derived from WordNet 3.0 (https://wordnet.princeton.edu/). The original license follows and accompanies the compressed dictionary.\n\n${wordnet}\n\n## Courier Prime\n\n${font}\n\n## Dependency inventory\n\n| Package | Version | License |\n|---|---|---|\n${inventory.map(p=>`| ${p.name} | ${p.version} | ${typeof p.license==='string'?p.license:JSON.stringify(p.license)} |`).join('\n')}\n${texts.join('')}\n`);
const unknown=inventory.filter(p=>p.license==='UNKNOWN'||p.licenseFiles.length===0);console.log(`Inventoried ${inventory.length} runtime dependencies; ${unknown.length} require manual notice review.`);if(unknown.length)console.log(unknown.map(p=>p.name).join('\n'));
