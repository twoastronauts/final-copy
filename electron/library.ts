// SPDX-License-Identifier: GPL-3.0-only
import {nativeImage} from 'electron';
import {lstat} from 'node:fs/promises';
import path from 'node:path';
import {Worker} from 'node:worker_threads';
import type {RecentPreview} from '../src/core/types';
import {checkedRecentPath,validCoverSize} from './recentPreview';

function thumbnail(source?:string){
 if(!source)return;
 const bytes=Buffer.from(source.slice(source.indexOf(',')+1),'base64');
 if(!validCoverSize(bytes))return;
 const image=nativeImage.createFromBuffer(bytes);
 if(image.isEmpty())return;
 const {width,height}=image.getSize();
 const scale=Math.min(1,344/width,400/height);
 return image.resize({width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))}).toDataURL();
}

function parsePreview(file:string){
 return new Promise<RecentPreview>((resolve,reject)=>{
  const worker=new Worker(path.join(__dirname,'recentPreviewWorker.cjs'),{workerData:file});
  const timer=setTimeout(()=>void worker.terminate(),12000);
  worker.once('message',resolve);
  worker.once('error',reject);
  worker.once('exit',()=>{clearTimeout(timer);resolve({kind:'file'})});
 });
}

const cache=new Map<string,{stamp:string;preview:RecentPreview}>();
async function readPreview(file:string):Promise<RecentPreview>{
 const stat=await lstat(file).catch(()=>null);
 if(!stat?.isFile())return {kind:'file',unavailable:true};
 const modified=stat.mtimeMs;
 if(/\.(docx|odt)$/i.test(file))return {kind:'document',modified};
 if(!/\.(fdx|fcx|fdxt)$/i.test(file)||stat.size>50*1024*1024)return {kind:'file',modified};
 const stamp=modified+'-'+stat.size;
 const hit=cache.get(file);
 if(hit?.stamp===stamp)return hit.preview;
 const info=await parsePreview(file);
 const preview={...info,modified,cover:thumbnail(info.cover)};
 if(cache.size>=20)cache.delete(cache.keys().next().value!);
 cache.set(file,{stamp,preview});
 return preview;
}

// Run one XML parse at a time, outside the Electron main thread. Reading
// a thumbnail must never reorder recents or grant access to save the file.
let queue=Promise.resolve();
export function recentPreview(value:unknown,recents:string[]){
 const file=checkedRecentPath(value,recents);
 const job=queue.then(()=>readPreview(file));
 queue=job.then(()=>{},()=>{});
 return job;
}
