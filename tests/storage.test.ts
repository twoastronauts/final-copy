import {describe,it,expect} from 'vitest';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {atomicWrite,fingerprint} from '../electron/storage';
describe('safe file storage',()=>{
 it('backs up the last good copy and detects an external edit',async()=>{const dir=await mkdtemp(path.join(os.tmpdir(),'final-copy-test-'));try{const p=path.join(dir,'script.fdx');await atomicWrite(p,'original');const saved=await atomicWrite(p,'revised',fingerprint('original'));expect(saved.conflict).toBe(false);expect(await readFile(p+'.bak','utf8')).toBe('original');await writeFile(p,'external');const conflict=await atomicWrite(p,'overwrite',fingerprint('revised'));expect(conflict.conflict).toBe(true);expect(await readFile(p,'utf8')).toBe('external');}finally{await rm(dir,{recursive:true});}});
 it('does not recreate a deleted original when its fingerprint is stale',async()=>{const dir=await mkdtemp(path.join(os.tmpdir(),'final-copy-test-'));try{const result=await atomicWrite(path.join(dir,'missing.fdx'),'new',fingerprint('old'));expect(result.conflict).toBe(true);}finally{await rm(dir,{recursive:true});}});
});
