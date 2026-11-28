import {test,expect} from 'vitest';
import {mkdtemp,rm,readFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {saveVersion,listVersions,readVersion} from '../electron/versions';
import {exportFdx,importFdx} from '../src/core/formats';
import {newDocument} from '../src/core/model';

test('overlapping autosaves keep distinct restorable FDX versions across rename and restart',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'fc-versions-'));
 try{
  const d=newDocument();d.paragraphs[0].text='EXT. HARBOR - DAY';const a=exportFdx(d);
  d.paragraphs[0].text='EXT. HARBOR - NIGHT';d.title='Night / watch';const b=exportFdx(d);
  const [first,second,same]=await Promise.all([saveVersion(dir,d.id,'First draft',a),saveVersion(dir,d.id,d.title,b),saveVersion(dir,d.id,d.title,b)]);
  expect(second.filename).toBe(same.filename);
  expect(await listVersions(dir)).toEqual([second,first]);
  expect(importFdx(await readVersion(dir,d.id,first.filename)).document.paragraphs[0].text).toBe('EXT. HARBOR - DAY');
  expect(await readFile(path.join(dir,d.id,second.filename),'utf8')).toBe(b);
  expect(await readdir(path.join(dir,d.id))).toHaveLength(2);
  await expect(readVersion(dir,'..',second.filename)).rejects.toThrow();
 }finally{await rm(dir,{recursive:true,force:true});}
});

