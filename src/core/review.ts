import type {Paragraph,ScreenplayDocument,TrackedChange} from './types';
import {uid} from './model';

const same=(a?:Paragraph,b?:Paragraph)=>a===b||JSON.stringify(a)===JSON.stringify(b);
export function collectChanges(previous:ScreenplayDocument,paragraphs:Paragraph[]) {
 const before=new Map(previous.paragraphs.map((p,i)=>[p.id,{p,i}]));
 const after=new Map(paragraphs.map(p=>[p.id,p]));
 const recorded=new Map(previous.changes.map(c=>[c.paragraphId,c]));
 const stamp=new Date().toISOString();
 for(const id of new Set([...before.keys(),...after.keys()])){
  const old=before.get(id),now=after.get(id);
  if(same(old?.p,now))continue;
  const existing=recorded.get(id);
  const baseline=existing&&'original' in existing?existing.original:old?.p;
  if(same(baseline||undefined,now)){recorded.delete(id);continue;}
  const change:TrackedChange={id:existing?.id||uid(),paragraphId:id,
   before:existing?.before??old?.p.text??'',after:now?.text||'',author:existing?.author||'Writer',date:stamp,
   original:baseline||null,latest:now||null,index:existing?.index??old?.i??paragraphs.findIndex(p=>p.id===id),
   preceding:existing?.preceding??(old&&old.i>0?previous.paragraphs[old.i-1].id:undefined)};
  recorded.set(id,change);
 }
 return [...recorded.values()];
}
export function rejectChange(doc:ScreenplayDocument,change:TrackedChange){
 const index=doc.paragraphs.findIndex(p=>p.id===change.paragraphId);
 const current=doc.paragraphs[index];
 if((change.latest===null&&current)||(current&&change.latest&&current.text!==change.latest.text))return false;
 if(change.original===null){if(index>=0)doc.paragraphs.splice(index,1);}
 else if(change.original){
  if(index>=0)doc.paragraphs[index]=structuredClone(change.original);
  else {const anchor=doc.paragraphs.findIndex(p=>p.id===change.preceding);doc.paragraphs.splice(anchor>=0?anchor+1:Math.min(change.index||0,doc.paragraphs.length),0,structuredClone(change.original));}
 }else if(current){current.text=change.before;current.marks=[];}
 doc.changes=doc.changes.filter(c=>c.id!==change.id);
 return true;
}
export function replaceInParagraph(p:Paragraph,find:string,replacement:string){
 if(!find)return;
 let at=p.text.lastIndexOf(find);
 while(at>=0){
  const start=at,end=start+find.length,delta=replacement.length-find.length;
  const map=(pos:number,right:boolean)=>pos<=start?pos:pos>=end?pos+delta:start+(right?replacement.length:0);
  p.marks=p.marks.map(m=>({...m,from:map(m.from,false),to:map(m.to,true)})).filter(m=>m.to>m.from);
  p.text=p.text.slice(0,start)+replacement+p.text.slice(end);
  if(start===0)break;
  at=p.text.lastIndexOf(find,start-find.length);if(at+find.length>start)break;
 }
}
