// SPDX-License-Identifier: GPL-3.0-only
import {nativeScriptParagraphs as scriptParagraphs,readNativeProduction,writeNativeProduction,captureNativeProduction} from './native-production';
import {DOMParser, XMLSerializer} from '@xmldom/xmldom';
import {createParagraph, newDocument, normalizeDocument} from './model';
import type {ScreenplayDocument, Paragraph, TextMark, ImportResult, TitleRow, ElementStyle} from './types';

const serializer = new XMLSerializer();
const children = (node:Element|undefined, name?:string): Element[] => Array.from(node?.childNodes||[]).filter((n):n is Element => n.nodeType===1 && (!name||n.nodeName===name));
const first = (node:Element|undefined,name:string) => children(node,name)[0];
function parse(xml:string) {
 if(xml.length>50*1024*1024||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Oversized XML or prohibited document types and entities.');
 let error='';
 const warn=(msg:string)=>{error=msg;};
 const d=new DOMParser({errorHandler:{warning:warn,error:warn,fatalError:warn}}).parseFromString(xml,'application/xml');
 if(error||d.documentElement?.tagName!=='FinalDraft'||!first(d.documentElement,'Content'))throw Error('Invalid Final Draft XML screenplay.');
 return d;
}
const yes=(v:boolean)=>v?'Yes':'No';
const number=(el:Element|undefined,key:string,fallback:number)=>{
 const value=el?.getAttribute(key);return value && Number.isFinite(Number(value))?Number(value):fallback;
};
const nativeColor=(color:string)=>/^#[0-9a-f]{6}$/i.test(color)?'#'+color.slice(1).match(/../g)!.map(pair=>pair+pair).join(''):color;
const cssColor=(color:string)=>/^#[0-9a-f]{12}$/i.test(color)?'#'+color.slice(1,3)+color.slice(5,7)+color.slice(9,11):color;
function readParagraph(el:Element) {
 const p=createParagraph(el.getAttribute('Type')||'Action');
 for(const run of children(el,'Text')) {
  const from=p.text.length; p.text+=run.textContent||'';
  const mark:TextMark={from,to:p.text.length};
  const styles=(run.getAttribute('Style')||'').toLowerCase().split('+');
  for(const style of ['bold','italic','underline','strike'] as const)if(styles.includes(style))mark[style]=true;
  if(run.hasAttribute('Color'))mark.color=cssColor(run.getAttribute('Color')!);
  if(run.hasAttribute('Font'))mark.font=run.getAttribute('Font')!;
  if(run.hasAttribute('Size'))mark.size=number(run,'Size',12);
  if(run.hasAttribute('RevisionID'))mark.revisionId=run.getAttribute('RevisionID')!;
  if(Object.keys(mark).length>2)p.marks.push(mark);
 }
 if(el.hasAttribute('Number'))p.sceneNumber=el.getAttribute('Number')!;
 if(el.getAttribute('Omitted')==='Yes')p.omitted=true;
 if(el.getAttribute('StartsNewPage')==='Yes')p.pageBreakBefore=true;
 if(el.parentNode?.nodeName==='DualDialogue')p.dualDialogue=true;
 return p;
}
function readTitle(root:Element):TitleRow[]{
 return children(first(first(root,'TitlePage'),'Content'),'Paragraph').map(p=>{
  const a=p.getAttribute('Alignment');
  return {align:a==='Left'||a==='Right'?a:'Center',runs:children(p,'Text').map(t=>{
   const style=(t.getAttribute('Style')||'').split('+');
   return {text:t.textContent||'',font:t.getAttribute('Font')||undefined,size:Number(t.getAttribute('Size'))||undefined,
    bold:style.includes('Bold'),italic:style.includes('Italic'),underline:style.includes('Underline')};
  })};
 });
}
function titleText(root:Element){return children(first(first(root,'TitlePage'),'Content'),'Paragraph').map(p=>children(p,'Text').map(t=>t.textContent).join('')).join('\n');}
function headerText(node:Element|undefined) {
 return children(node,'Paragraph').map(p=>children(p).map(n=>n.tagName==='Text'?n.textContent:n.tagName==='DynamicLabel'?({'Page #':'{page}','Date':'{date}','Document Title':'{title}'}[n.getAttribute('Type')||'']||''):'').join('')).join('\n');
}
function readSettings(root:Element,doc:ScreenplayDocument) {
 const s=doc.settings, page=first(root,'PageLayout'), size=first(page,'PageSize');
 s.marginTop=number(page,'TopMargin',72);s.marginBottom=number(page,'BottomMargin',72);
 const width=number(size,'Width',8.5)*72;
 if(width<605 && width>590)s.paper='A4';
 const elements=children(root,'ElementSettings').filter(el=>el.hasAttribute('Type'));
 const action=elements.find(el=>el.getAttribute('Type')==='Action');
 const basis=first(action,'ParagraphSpec');
 s.marginLeft=number(basis,'LeftIndent',1.5)*72;
 s.marginRight=width-number(basis,'RightIndent',width/72-1)*72;
 const baseFont=first(action,'FontSpec');
 s.font=baseFont?.getAttribute('Font')||s.font;s.fontSize=number(baseFont,'Size',12);
 for(const el of elements){
  const kind=el.getAttribute('Type')!;
  if(['__proto__','constructor','prototype'].includes(kind))continue;
  const para=first(el,'ParagraphSpec'),font=first(el,'FontSpec'),behavior=first(el,'Behavior');
  const previous=s.elements[kind]||s.elements.Action;
  const styles=(font?.getAttribute('Style')||'').split('+');
  s.elements[kind]={...previous,left:number(para,'LeftIndent',s.marginLeft/72)*72-s.marginLeft,
   right:width-s.marginRight-number(para,'RightIndent',(width-s.marginRight)/72)*72,
   before:number(para,'SpaceBefore',previous.before),firstIndent:number(para,'FirstIndent',0)*72,
   alignment:(para?.getAttribute('Alignment')||'Left') as ElementStyle['alignment'],
   next:behavior?.getAttribute('ReturnKey')||previous.next,tab:behavior?.getAttribute('TabKey')||previous.tab,
   uppercase:styles.includes('AllCaps'),bold:styles.includes('Bold'),italic:styles.includes('Italic'),underline:styles.includes('Underline'),
   startsNewPage:para?.getAttribute('StartsNewPage')==='Yes',font:font?.getAttribute('Font')||s.font,fontSize:number(font,'Size',s.fontSize)};
 }
 const header=first(root,'HeaderAndFooter');
 if(header){s.header=headerText(first(header,'Header'));s.footer=headerText(first(header,'Footer'));s.startPage=number(header,'StartingPage',1);
 s.headerFirstPage=header.getAttribute('HeaderFirstPage')==='Yes';s.footerFirstPage=header.getAttribute('FooterFirstPage')!=='No';}
}
function checkExtension(raw:Record<string,unknown>) {
 const fields:Record<string,string[]>={notes:['id','paragraphId','text','author'],edges:['id','from','to'],tags:['id','paragraphId','text','category'],beats:['id','title','body'],changes:['id','paragraphId','before','after'],revisionSets:['id','name','symbol','color'],paragraphs:['id','kind']};
 for(const [key,strings] of Object.entries(fields)){
  const list=raw[key];if(list===undefined)continue;
  if(!Array.isArray(list)||list.some(row=>!row||strings.some(k=>typeof row[k]!=='string')))throw Error('Invalid '+key);
 }
 const settings=raw.settings as Record<string,unknown>|undefined;
 if(settings){
  for(const k of ['font','header','footer','watermark','activeRevision'])if(settings[k]!==undefined&&typeof settings[k]!=='string')throw Error('Invalid '+k);
  for(const k of ['lineHeight','fontSize'])if(settings[k]!==undefined&&!(Number(settings[k])>=6&&Number(settings[k])<=96))throw Error('Invalid '+k);
  for(const k of ['marginTop','marginBottom','marginLeft','marginRight'])if(settings[k]!==undefined&&!(Number(settings[k])>=0&&Number(settings[k])<=250))throw Error('Invalid '+k);
  if(settings.elements&&Object.values(settings.elements).some(v=>!v||typeof v!=='object'||['left','right','before','after'].some(k=>!Number.isFinite(v[k]))))throw Error('Invalid elements');
 }
}
const nativeShape=(doc:ScreenplayDocument)=>JSON.stringify({
 title:doc.title,titlePage:doc.titlePage,titleRows:doc.titleRows,paragraphs:doc.paragraphs.map(({id,...p})=>p),
 settings:doc.settings,notes:doc.notes.map(({paragraphId,...n})=>({...n,paragraph:doc.paragraphs.findIndex(p=>p.id===paragraphId)})),beats:doc.beats,edges:doc.edges,revisionSets:doc.revisionSets.map(({date,...set})=>set),tags:doc.tags,changes:doc.changes
});
export function importFdx(content:string):ImportResult {
 const root=parse(content).documentElement,doc=newDocument(),nodes=scriptParagraphs(first(root,'Content')!);
 doc.paragraphs=nodes.map(readParagraph);if(!doc.paragraphs.length)doc.paragraphs=[createParagraph()];
 doc.titlePage=titleText(root);if(doc.titlePage)doc.titleRows=readTitle(root);doc.title=doc.titlePage.split('\n').find(s=>s.trim())||'Imported Screenplay';readSettings(root,doc);
 const issues:ImportResult['report']['issues']=[];
 const extension=first(root,'FinalCopyData');
 if(extension){
  try{
   const raw=JSON.parse(extension.textContent||'{}',(k,v)=>['__proto__','constructor','prototype'].includes(k)?undefined:v);
   if(!raw||typeof raw!=='object'||!Array.isArray(raw.paragraphs))throw Error();
   checkExtension(raw);
   const meta=normalizeDocument(raw);
   const validId=(id:string)=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id);
   if(validId(meta.id))doc.id=meta.id;
   const byId=new Map(meta.paragraphs.filter(p=>validId(p.id)).map(p=>[p.id,p]));
   const seen=new Set<string>();
   doc.paragraphs=doc.paragraphs.map((p,i)=>{
    const id=nodes[i]?.getAttribute('FinalCopyID');
    const custom=id?byId.get(id):extension.getAttribute('Version')==='1'?meta.paragraphs[i]:undefined;
    if(!custom||!validId(custom.id)||seen.has(custom.id))return p;
    seen.add(custom.id);
    return {...custom,...p,id:custom.id};
   });
   for(const k of ['beats','edges','tags','notes','changes','revisionSets'] as const)Object.assign(doc,{[k]:meta[k]});
   if(typeof meta.title==='string')doc.title=meta.title;
   for(const key of ['createdAt','updatedAt'] as const)if(typeof meta[key]==='string')doc[key]=meta[key];
   // Native geometry and key behavior take precedence when another editor modifies the file.
   if(extension.getAttribute('Version')==='1')doc.settings=meta.settings;
   else for(const key of ['book','watermark','watermarkEnabled','watermarkOpacity','watermarkFont','watermarkSize','watermarkTitle','includeTitle','showSceneNumbers','trackChanges','revisionMode','activeRevision','mores','continueds','lineHeight'] as const)Object.assign(doc.settings,{[key]:meta.settings[key]});
  }catch{issues.push({code:'EXTENSION_INVALID',severity:'warning',message:'Additional Final Copy data could not be read. Review the imported screenplay.'});}
 }
 readNativeProduction(root,doc,nodes);
 doc.sourceXml=content;doc.sourceParagraphIds=doc.paragraphs.map(p=>p.id);
 if(doc.settings.font!=='Courier Prime')issues.push({code:'FONT',severity:'warning',message:'Requested font: '+doc.settings.font+'. Unavailable fonts fall back to Courier Prime and may change line breaks.'});
 const advanced=children(root).some(child=>!['Content','TitlePage','PageLayout','ElementSettings','HeaderAndFooter','FinalCopyData','SmartType','SpellCheck'].includes(child.nodeName))
  ||nodes.some(p=>children(p).some(child=>!['Text','Tab','LineBreak'].includes(child.nodeName))||p.hasAttribute('Number')||p.hasAttribute('RevisionID')||children(p,'Text').some(t=>t.hasAttribute('RevisionID')||t.hasAttribute('TagNumber')));
 if(!extension&&advanced)issues.push({code:'FDX_METADATA',severity:'warning',message:'Advanced production and planning data is retained in the source XML. Check edited files in Final Draft before production use.'});
 return {document:doc,report:{preservedUnknown:true,issues}};
}
function child(parent:Element,name:string){const found=first(parent,name);if(found)return found;const el=parent.ownerDocument!.createElement(name);parent.appendChild(el);return el;}
function updateRuns(el:Element,p:Paragraph){
 const before=readParagraph(el);
 if(before.text===p.text&&JSON.stringify(before.marks)===JSON.stringify(p.marks))return;
 const source=children(el,'Text');let offset=0;
 const originals=source.map(run=>{const from=offset;offset+=run.textContent?.length||0;return {from,to:offset,run};});
 const anchor=source[0]||null;
 const points=[...new Set([0,p.text.length,...p.marks.flatMap(m=>[m.from,m.to]),...originals.map(r=>r.to)])].filter(n=>n>=0&&n<=p.text.length).sort((a,b)=>a-b);
 if(!p.text)points.push(0);
 for(let i=1;i<points.length;i++){
  const from=points[i-1],to=points[i],old=originals.find(r=>from>=r.from&&from<r.to)?.run;
  const run=old?old.cloneNode(false) as Element:el.ownerDocument!.createElement('Text');
  const marks=Object.assign({},...p.marks.filter(m=>m.from<=from&&m.to>=to));
  const other=(old?.getAttribute('Style')||'').split('+').filter(x=>x&&!['Bold','Italic','Underline','Strike'].includes(x));
  const styles=other.concat(['bold','italic','underline','strike'].filter(k=>marks[k]).map(k=>k[0].toUpperCase()+k.slice(1)));
  for(const [key,v] of Object.entries({Style:styles.join('+'),Color:marks.color&&nativeColor(marks.color),Font:marks.font,Size:marks.size,RevisionID:marks.revisionId||p.revisionId}))if(v)run.setAttribute(key,String(v));else run.removeAttribute(key);
  run.appendChild(el.ownerDocument!.createTextNode(p.text.slice(from,to)));el.insertBefore(run,anchor);
 }
 for(const old of source)el.removeChild(old);
}
export function exportFdx(doc:ScreenplayDocument,template=false) {
 const d=parse(doc.sourceXml||'<?xml version="1.0" encoding="UTF-8"?><FinalDraft DocumentType="Script" Template="No" Version="5"><Content/></FinalDraft>'),root=d.documentElement;
 // Preserve an untouched imported file byte-for-byte, including comments, whitespace,
 // run-level vendor attributes and paragraph containers unknown to Final Copy.
 if(doc.sourceXml && (root.getAttribute('Template')==='Yes')===template){
  const baseline=importFdx(doc.sourceXml).document;
  if((baseline.id===doc.id||!first(root,'FinalCopyData'))&&nativeShape(doc)===nativeShape(baseline))return doc.sourceXml;
 }
 root.setAttribute('Template',yes(template));
 const productionSource=captureNativeProduction(root,doc.sourceParagraphIds||[]);
 const emitted:Element[]=[];
 const body=first(root,'Content')!, originals=scriptParagraphs(body);
 const byId=new Map((doc.sourceParagraphIds||[]).map((id,i)=>[id,originals[i]]));
 const sameOrder=doc.paragraphs.length===originals.length&&doc.paragraphs.every((p,i)=>byId.get(p.id)===originals[i]&&!!p.dualDialogue===(originals[i].parentNode?.nodeName==='DualDialogue'));
 if(!sameOrder){
  for(const node of children(body))if(node.tagName==='Paragraph'||node.tagName==='DualDialogue')body.removeChild(node);
 }
 let dual:Element|undefined;
 for(const p of doc.paragraphs){
  const el=byId.get(p.id)||d.createElement('Paragraph');
  emitted.push(el);el.setAttribute('FinalCopyID',p.id);el.setAttribute('Type',p.kind);
  updateRuns(el,p);
  for(const [k,v] of Object.entries({Number:p.sceneNumber,StartsNewPage:p.pageBreakBefore?'Yes':null,Omitted:p.omitted?'Yes':null})){
   if(v)el.setAttribute(k,v);else if(el.hasAttribute(k)&&el.getAttribute(k)!=='No')el.removeAttribute(k);
  }
  if(!sameOrder){
   if(p.dualDialogue){if(!dual||(p.kind==='Character'&&children(dual,'Paragraph').filter(el=>el.getAttribute('Type')==='Character').length>=2)){const outer=d.createElement('Paragraph');body.appendChild(outer);dual=child(outer,'DualDialogue');}dual.appendChild(el);}
   else{dual=undefined;body.appendChild(el);}
  }
 }
 const rows=doc.titleRows?.map(r=>r.runs.map(t=>t.text).join('')).join('\n')===doc.titlePage?doc.titleRows:undefined;
 if(doc.titlePage!==titleText(root)||(rows&&JSON.stringify(rows)!==JSON.stringify(readTitle(root)))){
  const section=child(child(root,'TitlePage'),'Content'),old=children(section,'Paragraph');
  const lines:TitleRow[]=rows??(doc.titlePage?doc.titlePage.split('\n').map(text=>({align:'Center',runs:[{text}]})):[]);
  lines.forEach((row,i)=>{
   const p=old[i]||d.createElement('Paragraph');if(!old[i])section.appendChild(p);
   p.setAttribute('Alignment',row.align);
   const texts=children(p,'Text'),runs=row.runs.length?row.runs:[{text:''}];
   runs.forEach((run,j)=>{
    const t=texts[j]||d.createElement('Text');if(!texts[j])p.appendChild(t);
    t.textContent=run.text;
    const style=[run.bold&&'Bold',run.italic&&'Italic',run.underline&&'Underline'].filter(Boolean).join('+');
    for(const [k,v] of Object.entries({Style:style,Font:run.font,Size:run.size}))if(v)t.setAttribute(k,String(v));else t.removeAttribute(k);
   });
   texts.slice(runs.length).forEach(t=>p.removeChild(t));
  });
  old.slice(lines.length).forEach(p=>section.removeChild(p));
 }
 const originalSettings=newDocument();readSettings(root,originalSettings);
 const s=doc.settings, page=child(root,'PageLayout'),size=child(page,'PageSize');
 page.setAttribute('TopMargin',String(s.marginTop));page.setAttribute('BottomMargin',String(s.marginBottom));
 const width=s.paper==='Letter'?8.5:210/25.4;size.setAttribute('Width',width.toFixed(4));size.setAttribute('Height',(s.paper==='Letter'?11:297/25.4).toFixed(4));
 for(const [kind,st] of Object.entries(s.elements)){
  const sourceStyle=originalSettings.settings.elements[kind];
  if(doc.sourceXml&&sourceStyle&&JSON.stringify(st)===JSON.stringify(sourceStyle)&&s.font===originalSettings.settings.font&&s.fontSize===originalSettings.settings.fontSize&&s.marginLeft===originalSettings.settings.marginLeft&&s.marginRight===originalSettings.settings.marginRight&&s.paper===originalSettings.settings.paper)continue;
  let el=children(root,'ElementSettings').find(x=>x.getAttribute('Type')===kind);
  if(!el){el=d.createElement('ElementSettings');el.setAttribute('Type',kind);root.appendChild(el);}
  const para=child(el,'ParagraphSpec'),font=child(el,'FontSpec'),keys=child(el,'Behavior');
  for(const [key,v] of Object.entries({LeftIndent:(s.marginLeft+st.left)/72,RightIndent:width-(s.marginRight+st.right)/72,SpaceBefore:st.before,FirstIndent:(st.firstIndent||0)/72,Alignment:st.alignment||'Left',StartsNewPage:yes(!!st.startsNewPage)}))para.setAttribute(key,String(v));
  font.setAttribute('Font',st.font||s.font);font.setAttribute('Size',String(st.fontSize||s.fontSize));
  const decorations=(font.getAttribute('Style')||'').split('+').filter(k=>k&&!['Bold','Italic','Underline','AllCaps'].includes(k));
  font.setAttribute('Style',decorations.concat([st.bold&&'Bold',st.italic&&'Italic',st.underline&&'Underline',st.uppercase&&'AllCaps'].filter((v):v is string=>!!v)).join('+'));
  keys.setAttribute('ReturnKey',st.next);keys.setAttribute('TabKey',st.tab||st.next);
 }
 const hf=child(root,'HeaderAndFooter');hf.setAttribute('StartingPage',String(s.startPage));hf.setAttribute('HeaderFirstPage',yes(!!s.headerFirstPage));hf.setAttribute('FooterFirstPage',yes(s.footerFirstPage!==false));
 for(const [name,value] of [['Header',s.header],['Footer',s.footer]]){
  if(headerText(first(hf,name))===value)continue;
  const box=child(hf,name);for(const p of children(box,'Paragraph'))box.removeChild(p);
  for(const line of value.split('\n')){const p=d.createElement('Paragraph');box.appendChild(p);p.setAttribute('Alignment','Right');for(const token of line.split(/(\{(?:page|title|date)\})/).filter(Boolean)){
   const field:Record<string,string>={'{page}':'Page #','{title}':'Document Title','{date}':'Date'};
   const n=d.createElement(field[token]?'DynamicLabel':'Text');if(field[token])n.setAttribute('Type',field[token]);else n.appendChild(d.createTextNode(token));p.appendChild(n);
  }}
 }
 writeNativeProduction(root,doc,emitted,productionSource);
 for(const item of children(root,'FinalCopyData'))root.removeChild(item);
 const extension=child(root,'FinalCopyData');extension.setAttribute('Version','2');
 const {sourceXml,sourceParagraphIds,...state}=doc;
 extension.appendChild(d.createTextNode(JSON.stringify({...state,paragraphs:doc.paragraphs.map(({text,marks,...p})=>p)})));
 return serializer.serializeToString(d);
}
