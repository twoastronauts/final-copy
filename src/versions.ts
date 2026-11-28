import type {SavedVersion,ScreenplayDocument} from './core/types';
import {exportFdx} from './core/formats';

const prefix='finalcopy.version.';
export async function checkpoint(doc:ScreenplayDocument):Promise<SavedVersion> {
 const xml=exportFdx(doc);
 const title=/^Untitled(?: |$)/i.test(doc.title)?[doc.title,doc.paragraphs.find(p=>p.text.trim())?.text.slice(0,40)].filter(Boolean).join(' - '):doc.title;
 if(window.desktop)return window.desktop.saveVersion(doc.id,title,xml);
 const versions=await historyFor(doc.id);
 if(versions.length&&await loadVersion(versions[0])===xml)return versions[0];
 const savedAt=new Date().toISOString(),filename=savedAt+'-'+crypto.randomUUID()+'.fdx';
 const version={documentId:doc.id,filename,title,savedAt};
 localStorage.setItem(prefix+filename,JSON.stringify({version,xml}));
 return version;
}
export async function historyFor(id?:string):Promise<SavedVersion[]> {
 if(window.desktop)return window.desktop.listVersions(id);
 const result:SavedVersion[]=[];
 for(let i=0;i<localStorage.length;i++) {
  const key=localStorage.key(i)!;
  if(!key.startsWith(prefix))continue;
  const item=JSON.parse(localStorage.getItem(key)!);
  if(!id||item.version.documentId===id)result.push(item.version);
 }
 return result.sort((a,b)=>b.savedAt.localeCompare(a.savedAt));
}
export async function loadVersion(v:SavedVersion):Promise<string> {
 if(window.desktop)return window.desktop.readVersion(v.documentId,v.filename);
 return JSON.parse(localStorage.getItem(prefix+v.filename)!).xml;
}
