import {_electron,expect} from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
await fs.mkdir('.local',{recursive:true});
const dir=await fs.mkdtemp(path.resolve('.local/dual-')),file=path.join(dir,'Example.fdx');
const speeches=['ADA','BEN','CARA','DAN'].map((n,i)=>'<Paragraph Type="Character"><Text>'+n+'</Text></Paragraph><Paragraph Type="Dialogue"><Text>Line '+i+'.</Text></Paragraph>').join('');
await fs.writeFile(file,'<FinalDraft><Content>'+speeches+'</Content></FinalDraft>');
const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
const launch=()=>_electron.launch({executablePath:path.resolve(process.argv[2]||'node_modules/electron/dist/electron.exe'),args:[...(process.argv[2]?[]:['.']),'--user-data-dir='+dir,file],env});
let app=await launch();
try{
 let page=await app.firstWindow();
 const cues=()=>page.locator('.screenplay-text p[data-kind="Character"]');
 const box=async i=>(await cues().nth(i).boundingBox());
 const paired=async i=>{const a=await box(i),b=await box(i+1);return !!a&&!!b&&b.x>a.x+50&&Math.abs(a.y-b.y)<2;};
 async function toggle(i){await cues().nth(i).click();await page.keyboard.press('Control+Alt+d');}
 await toggle(0);await expect.poll(()=>paired(0)).toBe(true);
 await toggle(2);await expect.poll(()=>paired(2)).toBe(true);
 const right=page.locator('.screenplay-text p[data-kind="Dialogue"]').nth(3);await right.click();await page.keyboard.press('End');await page.keyboard.type(' Changed.');
 await page.keyboard.press('Control+s');await expect.poll(async()=>(await fs.readFile(file,'utf8')).match(/<DualDialogue>/g)?.length).toBe(2);
 await app.evaluate(({app})=>app.exit(0));app=await launch();page=await app.firstWindow();
 await cues().first().waitFor();await expect.poll(()=>paired(2)).toBe(true);await expect(rightFor(page)).toContainText('Changed.');
 await toggle(2);await expect.poll(()=>paired(2)).toBe(false);await expect.poll(()=>paired(0)).toBe(true);
 console.log('Paired adjacent exchanges, edited right column, saved/reopened FDX and unpaired independently.');
}finally{await app.evaluate(({app})=>app.exit(0));}
function rightFor(page){return page.locator('.screenplay-text p[data-kind="Dialogue"]').nth(3);}
