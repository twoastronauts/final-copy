import { _electron, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
await fs.mkdir('.local',{recursive:true});
const dir=await fs.mkdtemp(path.resolve('.local/spelling-'));
const file=path.join(dir,'Example.fdx');
await fs.writeFile(file,'<FinalDraft><Content><Paragraph Type="Scene Heading"><Text>INT. HOUSE - DAY</Text></Paragraph><Paragraph Type="Action"><Text>The </Text><Text Style="Bold">win</Text><Text>dow opens over his head.</Text></Paragraph><Paragraph Type="Character" StartsNewPage="Yes"><Text>CATHEW (V.O.)</Text></Paragraph><Paragraph Type="Dialogue"><Text>I know!</Text></Paragraph><Paragraph Type="Scene Heading"><Text>EXT. CLUB - NIGHT</Text></Paragraph><Paragraph Type="Action"><Text>Cathew grabs a mic. A cel falls.</Text></Paragraph></Content></FinalDraft>');
const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
const app=await _electron.launch({executablePath:path.resolve(process.argv[2]||'node_modules/electron/dist/electron.exe'),args:[...(process.argv[2]?[]:['.']),'--user-data-dir='+dir,file],env});
try{const p=await app.firstWindow();const e=p.locator('.screenplay-text');await e.click();await p.keyboard.press('Control+End');await p.keyboard.type(' zzzzqxxz');await expect(p.locator('.script-misspelling')).toHaveText([/^zzzzqxxz$/i],{timeout:15000});await p.keyboard.press('Control+Backspace');await p.keyboard.type('correct');await p.waitForTimeout(600);await expect(p.locator('.script-misspelling')).toHaveCount(0);console.log('FDX spelling edit passed');}finally{await app.evaluate(({app})=>app.exit(0));}



