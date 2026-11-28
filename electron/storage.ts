import {promises as fs} from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
export const fingerprint = (content:Buffer|string) => crypto.createHash('sha256').update(content).digest('hex');
const queues=new Map<string,Promise<unknown>>();
export function atomicWrite(filename:string,content:string|Buffer,expected?:string) {
 const absolute=path.resolve(filename);
 const key=process.platform==='win32'?absolute.toLowerCase():absolute;
 const operation=(queues.get(key)||Promise.resolve()).catch(()=>{}).then(()=>writeReplacement(absolute,content,expected));
 queues.set(key,operation);
 return operation.finally(()=>{if(queues.get(key)===operation)queues.delete(key);});
}
async function writeReplacement(filename:string, content:string|Buffer, expected?:string) {
 let previous:Buffer|undefined;
 try {previous=await fs.readFile(filename);} catch(e:any){if(e.code!=='ENOENT')throw e;}
 if(expected && (!previous || fingerprint(previous)!==expected)) return {conflict:true};
 await fs.mkdir(path.dirname(filename),{recursive:true});
 const temporary=filename+`.${crypto.randomUUID()}.tmp`;
 try {
  const fd=await fs.open(temporary,'wx',0o600);
  try {await fd.writeFile(content);await fd.sync();} finally {await fd.close();}
  // Recheck after writing so an external editor/OneDrive update is not silently lost.
  if(expected){let current:Buffer;try{current=await fs.readFile(filename);}catch{return {conflict:true};}if(fingerprint(current)!==expected)return {conflict:true};}
  if(previous)await fs.writeFile(filename+'.bak',previous,{mode:0o600});
  await fs.rename(temporary,filename);
  return {conflict:false,fingerprint:fingerprint(content)};
 } finally {await fs.unlink(temporary).catch(()=>{});}
}
