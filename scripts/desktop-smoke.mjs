import {_electron as electron,expect} from '@playwright/test';
import {mkdtemp,readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve('.local/desktop-checks');
await mkdir(root,{recursive:true});
const directory=await mkdtemp(path.join(root,'run-'));
const filename=path.join(directory,'Harbor.fdx'),pdf=path.join(directory,'proof.pdf');
const fixture='<FinalDraft DocumentType="Script" Template="No" Version="5"><Content><Paragraph Type="Scene Heading"><Text>EXT. HARBOR - NIGHT</Text></Paragraph><Paragraph Type="Action"><Text>A bell rings.</Text></Paragraph></Content><Vendor unknown="keep"/></FinalDraft>';
await writeFile(filename,fixture);
const exe=process.argv[2]||'release/win-unpacked/Final Copy.exe';
const profile=path.join(directory,'profile'),env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
const start=()=>electron.launch({executablePath:path.resolve(exe),args:[...(process.env.FC_SMOKE_DEV?['.']:[]),'--user-data-dir='+profile,filename],env,timeout:30000});
let app=await start();
async function loseProcess(){const pid=await app.evaluate(()=>process.pid);const closed=app.waitForEvent('close',{timeout:16000}).catch(()=>{});process.kill(pid,'SIGKILL');await closed;}
try{
 const page=await app.firstWindow();
 const editor=page.getByRole('textbox',{name:'Screenplay editor'});await expect(editor).toContainText('A bell rings.',{timeout:12000});
 await expect(editor).toBeFocused();await page.keyboard.press('Control+End');await page.keyboard.type(' Twice.');
 await expect.poll(async()=>await page.evaluate(async()=> (await window.desktop.listVersions()).length),{timeout:16000}).toBe(1);
 const versions=await page.evaluate(()=>window.desktop.listVersions());
 assert.match(await page.evaluate(v=>window.desktop.readVersion(v.documentId,v.filename),versions[0]),/Twice\./);
 await page.keyboard.press('Control+s');
 await expect.poll(()=>readFile(filename,'utf8')).toContain('Twice.');
 assert.equal(await readFile(filename+'.bak','utf8'),fixture);
 await app.evaluate(({dialog},output)=>{dialog.showSaveDialog=async()=>({filePath:output,canceled:false});},pdf);
 await page.getByRole('button',{name:'File',exact:true}).click();await page.getByRole('menuitem',{name:/^Save PDF/}).or(page.getByRole('button',{name:/^Save PDF/})).click();
 await expect.poll(async()=>await stat(pdf).then(s=>s.size).catch(()=>0)).toBeGreaterThan(4000);
 assert.equal((await readFile(pdf)).subarray(0,5).toString(),'%PDF-');
 const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');const loading=pdfjs.getDocument({data:new Uint8Array(await readFile(pdf))});
 const parsed=await loading.promise;const sheet=await parsed.getPage(1);
 assert.deepEqual(sheet.view,[0,0,612,792]);assert.match((await sheet.getTextContent()).items.map(x=>x.str||'').join(' '),/Twice\./);await loading.destroy();
 await writeFile(filename,fixture.replace('A bell rings.','Changed externally.'));
 await editor.focus();await page.keyboard.type(' Again.');await page.keyboard.press('Control+s');
 await expect(page.getByText('File changed outside Final Copy',{exact:true})).toBeVisible();assert.match(await readFile(filename,'utf8'),/Changed externally/);
 await page.getByRole('button',{name:'Close dialog'}).click();
 await page.screenshot({path:path.join(directory,'script.png')});
 await expect.poll(async()=>await page.evaluate(async()=> (await window.desktop.listVersions()).length),{timeout:16000}).toBeGreaterThan(1);
 // Simulate a process loss after the save indicator, then reopen from disk with the same profile.
 await loseProcess();
 app=await start();const restored=await app.firstWindow();await restored.getByRole('button',{name:'File',exact:true}).click();
 await restored.getByRole('menuitem',{name:/^Version history/}).or(restored.getByRole('button',{name:/^Version history/})).click();await restored.getByRole('button',{name:/^All (files|screenplays)$/}).click();
 await restored.getByRole('button',{name:/Open copy/}).first().click();await expect(restored.getByRole('textbox',{name:'Screenplay editor'})).toContainText('Again.');
 console.log('Verified executable, shell file argument, autosave, Save/backup, external conflict, Letter PDF geometry/text, restart and version restore.',directory);
}finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}

