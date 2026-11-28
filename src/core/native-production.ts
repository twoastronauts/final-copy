// SPDX-License-Identifier: GPL-3.0-only
import type {ScreenplayDocument, ScriptNote} from './types';

const children=(parent:Element|undefined,tag?:string):Element[] =>
 Array.from(parent?.childNodes??[]).filter((n):n is Element=>n.nodeType===1&&(!tag||n.nodeName===tag));
const first=(p:Element|undefined,tag:string)=>children(p,tag)[0];
function ensure(p:Element,tag:string) {
 const existing=first(p,tag);
 if(existing)return existing;
 const child=p.ownerDocument!.createElement(tag);
 p.appendChild(child);
 return child;
}
function ancestor(el:Element,tag:string):Element|undefined {
 for(let node=el.parentNode;node&&node.nodeType===1;node=node.parentNode)if(node.nodeName===tag)return node as Element;
}
const inlineText=(p:Element)=>children(p,'Text').map(t=>t.textContent||'').join('');
const lines=(section:Element)=>children(section,'Paragraph').map(inlineText).join('\n');
function replaceLines(section:Element,text:string) {
 if(lines(section)===text)return;
 const original=children(section,'Paragraph'),doc=section.ownerDocument!;
 const content=text.split('\n');
 for(let i=0;i<content.length;i++){
  const p=original[i]||doc.createElement('Paragraph');
  if(!p.parentNode)section.appendChild(p);
  if(inlineText(p)===content[i])continue;
  // Keep paragraph metadata and run formatting on the parts of the old line that survive.
  const runs=children(p,'Text');
  if(!runs.length)runs.push(ensure(p,'Text'));
  const old=inlineText(p);
  let offset=0;
  for(const [index,run] of runs.entries()){
   const start=remapOffset(old,content[i],offset);
   offset+=(run.textContent||'').length;
   const end=index===runs.length-1?content[i].length:remapOffset(old,content[i],offset);
   run.textContent=content[i].slice(index===0?0:start,end);
  }
 }
 for(const extra of original.slice(content.length))section.removeChild(extra);
}
const safeColor=(s:string|null,fallback:string)=>s&&/^#[\da-f]{12}$/i.test(s)?'#'+s.slice(1,3)+s.slice(5,7)+s.slice(9,11):s&&/^#[\da-f]{6}$/i.test(s)?s:fallback;
const nativeColor=(s:string)=>/^#[\da-f]{6}$/i.test(s)?'#'+s.slice(1).match(/../g)!.map(x=>x+x).join(''):s;
const attribute=(el:Element,key:string,value:string)=>{if(el.getAttribute(key)!==value)el.setAttribute(key,value);};
const modelId=(el:Element,key:string)=>el.getAttribute('FinalCopyID')||el.getAttribute(key)||'';

export function nativeScriptParagraphs(container:Element):Element[] {
 return children(container).flatMap(p=>{
  if(p.tagName==='DualDialogue')return nativeScriptParagraphs(p);
  if(p.tagName!=='Paragraph')return [];
  const archived=first(p,'OmittedScene'),dual=first(p,'DualDialogue');
  if(archived&&children(archived,'Paragraph').length)return nativeScriptParagraphs(archived);
  return dual?nativeScriptParagraphs(dual):[p];
 });
}

interface Span {id:string;start:number;text:string}
interface Anchor {id:string;offset:number;text:string}
interface NoteRange {from:Anchor;to:Anchor}
function remapOffset(before:string,after:string,index:number) {
 if(before===after)return Math.min(index,after.length);
 let head=0,tail=0;
 while(head<before.length&&head<after.length&&before[head]===after[head])head++;
 while(tail<before.length-head&&tail<after.length-head&&before[before.length-tail-1]===after[after.length-tail-1])tail++;
 if(index<=head)return index;
 if(index>=before.length-tail)return Math.max(head,index+after.length-before.length);
 return Math.min(index,after.length-tail);
}
function scriptSpans(nodes:Element[],ids:string[]):Span[] {
 let start=0;const seen=new Set<Element>();
 const spans:Span[]=[];
 for(const [i,el] of nodes.entries()){
  const archive=ancestor(el,'OmittedScene');
  if(archive&&seen.has(archive))continue;
  if(archive)seen.add(archive);
  const text=inlineText(archive?archive.parentNode as Element:el);
  spans.push({id:ids[i],start,text});start+=text.length+1;
 }
 return spans;
}
function noteRange(el:Element,spans:Span[]):NoteRange|undefined {
 const values=/^(\d+),(\d+)$/.exec(el.getAttribute('Range')||'');
 if(!values||!spans.length)return;
 function anchor(position:number):Anchor|undefined {
  let left=0,right=spans.length;
  while(left<right){const m=(left+right)>>>1;if(spans[m].start<=position)left=m+1;else right=m;}
  const span=spans[Math.max(0,left-1)];
  const offset=position-span.start;
  if(offset<0||offset>span.text.length)return;
  return {id:span.id,offset,text:span.text};
 }
 const from=anchor(Number(values[1])),to=anchor(Number(values[2]));
 if(from&&to)return {from,to};
}
export function captureNativeProduction(root:Element,ids:string[]) {
 const body=first(root,'Content')!;
 const nodes=nativeScriptParagraphs(body);
 const spans=scriptSpans(nodes,ids);
 const notes=new Map<string,NoteRange>();
 for(const el of children(first(root,'ScriptNotes'),'ScriptNote')){
  const range=noteRange(el,spans);
  if(range)notes.set(modelId(el,'Id'),range);
 }
 const wrappers=new Map<string,Element>();
 for(const [i,el] of nodes.entries()){
  const archive=ancestor(el,'OmittedScene');
  if(archive&&archive.firstChild&&first(archive,'Paragraph')===el)wrappers.set(ids[i],archive.parentNode as Element);
 }
 return {notes,wrappers};
}

export function readNativeProduction(root:Element,doc:ScreenplayDocument,nodes:Element[]) {
 const revisions=first(root,'Revisions');
 const revisionIds=new Map<string,string>();
 if(revisions){
  const previous=new Map(doc.revisionSets.map(r=>[r.id,r]));
  doc.revisionSets=children(revisions,'Revision').filter(el=>el.hasAttribute('ID')).map(el=>{
   const id=modelId(el,'ID'),existing=previous.get(id);
   revisionIds.set(el.getAttribute('ID')!,id);
   const color=safeColor(el.getAttribute('PageColor'),'#ffffff');
   return {id,name:el.getAttribute('Name')||'',symbol:el.getAttribute('Mark')??'*',color:existing?.color.toLowerCase()===color.toLowerCase()?existing.color:color,date:existing?.date||''};
  });
  const active=revisions.getAttribute('ActiveSet');
  if(active)doc.settings.activeRevision=revisionIds.get(active)||active;
  doc.settings.revisionMode=revisions.getAttribute('RevisionMode')==='Yes';
 }
 for(const [i,el] of nodes.entries()){
  const p=doc.paragraphs[i];
  const summary=first(first(el,'SceneProperties'),'Summary');
  if(summary)p.summary=lines(summary);
  const archive=ancestor(el,'OmittedScene');
  if(archive){p.omitted=true;const number=(archive.parentNode as Element).getAttribute('Number');if(el===first(archive,'Paragraph')&&number)p.sceneNumber=number;}
  for(const mark of p.marks)if(mark.revisionId&&revisionIds.has(mark.revisionId))mark.revisionId=revisionIds.get(mark.revisionId);
  const marks=p.marks.filter(m=>m.to>m.from);
  const rev=marks[0]?.revisionId;
  if(rev&&rev!=='0'&&marks.every((m,j)=>m.revisionId===rev&&m.from===(j?marks[j-1].to:0))&&marks.at(-1)!.to===p.text.length)p.revisionId=rev;
 }
 const section=first(root,'ScriptNotes');
 if(section){
  const previous=new Map(doc.notes.map(n=>[n.id,n]));
  const spans=scriptSpans(nodes,doc.paragraphs.map(p=>p.id));
  doc.notes=children(section,'ScriptNote').flatMap(el=>{
   const range=noteRange(el,spans),id=modelId(el,'Id');
   if(!range||!id)return [];
   const previousNote=previous.get(id),color=safeColor(el.getAttribute('Color'),'#e3c462');
   return [{id,paragraphId:range.from.id,text:lines(el),color:previousNote?.color.toLowerCase()===color.toLowerCase()?previousNote.color:color,author:el.getAttribute('WriterName')||'',resolved:previousNote?.resolved||false}];
  });
 }
}

function numericIds(existing:Element[],key:string) {
 const used=new Set(existing.map(el=>el.getAttribute(key)));
 let next=1;
 return (id:string)=>{
  if(/^[1-9]\d*$/.test(id)&&!used.has(id)){used.add(id);return id;}
  while(used.has(String(next)))next++;
  const v=String(next++);used.add(v);return v;
 };
}
function writeRevisions(root:Element,doc:ScreenplayDocument,nodes:Element[]){
 const section=ensure(root,'Revisions'),existing=children(section,'Revision');
 const byId=new Map(existing.map(el=>[modelId(el,'ID'),el]));
 const allocate=numericIds(existing,'ID'),nativeIds=new Map<string,string>();
 for(const set of doc.revisionSets){
  let el=byId.get(set.id);
  if(!el){el=root.ownerDocument!.createElement('Revision');section.appendChild(el);el.setAttribute('ID',allocate(set.id));el.setAttribute('FullRevision','No');el.setAttribute('Style','');}
  byId.delete(set.id);
  const id=el.getAttribute('ID')!;nativeIds.set(set.id,id);
  if(id!==set.id)attribute(el,'FinalCopyID',set.id);
  attribute(el,'Name',set.name);attribute(el,'Mark',set.symbol);
  if(safeColor(el.getAttribute('PageColor'),'').toLowerCase()!==set.color.toLowerCase())attribute(el,'PageColor',nativeColor(set.color));
 }
 for(const old of byId.values())section.removeChild(old);
 attribute(section,'RevisionMode',doc.settings.revisionMode?'Yes':'No');
 if(nativeIds.has(doc.settings.activeRevision))attribute(section,'ActiveSet',nativeIds.get(doc.settings.activeRevision)!);
 for(const [i,p] of doc.paragraphs.entries()){
  let offset=0;
  for(const run of children(nodes[i],'Text')){
   const end=offset+(run.textContent||'').length;
   const mark=p.marks.find(m=>m.revisionId&&m.from<=offset&&m.to>=end);
   const id=mark?.revisionId||p.revisionId;
   if(id)attribute(run,'RevisionID',nativeIds.get(id)||id);
   else if(run.hasAttribute('RevisionID')&&run.getAttribute('RevisionID')!=='0')run.removeAttribute('RevisionID');
   offset=end;
  }
 }
}
function writeOmissions(root:Element,doc:ScreenplayDocument,nodes:Element[],original:Map<string,Element>) {
 const body=first(root,'Content')!;
 // Release attached wrappers so restore, reorder and omission all use the same live paragraph nodes.
 for(const wrapper of original.values()){
  if(wrapper.parentNode!==body)continue;
  const archive=first(wrapper,'OmittedScene')!;
  for(const el of children(archive))if(el.tagName==='Paragraph'||el.tagName==='DualDialogue')body.insertBefore(el,wrapper);
  body.removeChild(wrapper);
 }
 for(let i=0;i<nodes.length;i++){
  const p=doc.paragraphs[i],el=nodes[i];
  if(!p.omitted||p.kind!=='Scene Heading')continue;
  const wrapper=original.get(p.id)||root.ownerDocument!.createElement('Paragraph');
  attribute(wrapper,'Type','Scene Heading');
  if(p.sceneNumber)attribute(wrapper,'Number',p.sceneNumber);else wrapper.removeAttribute('Number');
  if(!first(wrapper,'Text'))ensure(wrapper,'Text').textContent='Omitted';
  const archive=ensure(wrapper,'OmittedScene');
  body.insertBefore(wrapper,el);
  let j=i;
  while(j<nodes.length&&doc.paragraphs[j].omitted&&(j===i||doc.paragraphs[j].kind!=='Scene Heading')){
   let item=nodes[j];
   const dual=ancestor(item,'DualDialogue');
   if(dual)item=dual.parentNode===body?dual:dual.parentNode as Element;
   if(item.parentNode===body)archive.appendChild(item);
   nodes[j].removeAttribute('Omitted');
   j++;
  }
  i=j-1;
 }
}
function writeNotes(root:Element,doc:ScreenplayDocument,nodes:Element[],original:Map<string,NoteRange>){
 let section=first(root,'ScriptNotes');
 if(!section&&!doc.notes.length)return;
 section=section||ensure(root,'ScriptNotes');
 const existing=children(section,'ScriptNote'),byId=new Map(existing.map(n=>[modelId(n,'Id'),n]));
 const allocate=numericIds(existing,'Id'),spans=scriptSpans(nodes,doc.paragraphs.map(p=>p.id));
 const byParagraph=new Map(spans.map(span=>[span.id,span]));
 function point(anchor:Anchor|undefined,defaultStart:number){
  const span=anchor&&byParagraph.get(anchor.id);
  return span&&anchor?span.start+remapOffset(anchor.text,span.text,anchor.offset):defaultStart;
 }
 for(const note of doc.notes){
  const span=byParagraph.get(note.paragraphId);
  if(!span)continue;
  let el=byId.get(note.id);
  if(!el){el=root.ownerDocument!.createElement('ScriptNote');section.appendChild(el);el.setAttribute('Id',allocate(note.id));}
  byId.delete(note.id);
  if(el.getAttribute('Id')!==note.id)attribute(el,'FinalCopyID',note.id);
  const old=original.get(note.id);
  const preserveRange=old?.from.id===note.paragraphId;
  const start=point(preserveRange?old?.from:undefined,span.start);
  const end=point(preserveRange?old?.to:undefined,start);
  attribute(el,'Range',start+','+Math.max(start,end));
  if(safeColor(el.getAttribute('Color'),'#e3c462').toLowerCase()!==note.color.toLowerCase()||!el.hasAttribute('Color'))attribute(el,'Color',nativeColor(note.color));
  attribute(el,'WriterName',note.author);
  replaceLines(el,note.text);
 }
 // Unpositioned notes and vendor records stay opaque across saves.
 for(const [id,old] of byId)if(original.has(id))section.removeChild(old);
}
export function writeNativeProduction(root:Element,doc:ScreenplayDocument,nodes:Element[],source:ReturnType<typeof captureNativeProduction>){
 for(const [i,p] of doc.paragraphs.entries()){
  const existing=first(first(nodes[i],'SceneProperties'),'Summary');
  if(existing||p.summary)replaceLines(existing||ensure(ensure(nodes[i],'SceneProperties'),'Summary'),p.summary||'');
 }
 writeRevisions(root,doc,nodes);
 writeOmissions(root,doc,nodes,source.wrappers);
 writeNotes(root,doc,nodes,source.notes);
}
