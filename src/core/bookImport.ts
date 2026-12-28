import {unzipSync,strFromU8} from 'fflate';
import type {BookNode} from './types';
export function importManuscript(bytes:Uint8Array,odt:boolean){
 const path=odt?'content.xml':'word/document.xml';
 if(bytes.length>25*1024*1024)throw Error('Choose a draft under 25 MB.');
 const seen=new Set<string>();
 const files=unzipSync(bytes,{filter:file=>{
  if(file.name!==path&&(odt||file.name!=='word/numbering.xml'))return false;
  if(seen.has(file.name)||file.originalSize>(file.name===path?12:2)*1024*1024)throw Error('Invalid or oversized manuscript.');
  seen.add(file.name);
  return true;
 }});
 const data=files[path];
 if(!data)throw Error('No manuscript found.');
 function parse(data:Uint8Array){
  const xml=strFromU8(data);
  if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Unsupported XML.');
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.querySelector('parsererror'))throw Error('Invalid manuscript XML.');
  return doc;
 }
 const doc=parse(data);
 const blocks:BookNode[]=[];
 const attr=(el:Element|undefined,key:string)=>el&&Array.from(el.attributes).find(a=>a.localName===key)?.value;
 const value=(el:Element,key:string)=>attr(el.getElementsByTagNameNS('*',key)[0],'val');
 const lists=new Map<string,string>();
 if(files['word/numbering.xml']){
  const numbers=parse(files['word/numbering.xml']),templates=new Map<string,string>();
  for(const def of Array.from(numbers.getElementsByTagNameNS('*','abstractNum'))){
   const format=value(def,'numFmt'),id=attr(def,'abstractNumId');
   if(id&&format&&format!=='none')templates.set(id,format==='bullet'?'bullet':'number');
  }
  for(const num of Array.from(numbers.getElementsByTagNameNS('*','num'))){
   const kind=templates.get(value(num,'abstractNumId')||''),id=attr(num,'numId');
   if(id&&kind)lists.set(id,kind);
  }
 }
 const body=doc.getElementsByTagNameNS('*',odt?'text':'body')[0];
 if(!body)throw Error('Missing manuscript body.');
 for(const p of Array.from(body.children)){
  if(!['p','h'].includes(p.localName))continue;
  const content:BookNode[]=[];
  if(odt){
   if(p.textContent)content.push({type:'text',text:p.textContent});
  }else for(const el of Array.from(p.getElementsByTagNameNS('*','*'))){
   if(el.localName==='br'){content.push({type:'hard_break'});continue;}
   if(el.localName==='tab'&&el.parentElement?.localName==='r'){content.push({type:'text',text:'\t'});continue;}
   if(el.localName!=='t'||!el.textContent)continue;
   const props=el.parentElement?.getElementsByTagNameNS('*','rPr')[0];
   const marks=Object.entries({b:'bold',i:'italic',u:'underline',strike:'strike'}).filter(([key])=>{
    const mark=props?.getElementsByTagNameNS('*',key)[0];
    return mark&&!['0','false','none'].includes(attr(mark,'val')||'');
   }).map(([,type])=>({type}));
   content.push({type:'text',text:el.textContent,marks});
  }
  const text=content.map(n=>n.text).join('');
  const style=attr(p.getElementsByTagNameNS('*','pStyle')[0],'val')||'';
  const level=odt&&p.localName==='h'?Number(attr(p,'outline-level')||1):Number(style.match(/^heading\s*(\d+)/i)?.[1])||(/^chapter\s+\d+\b/i.test(text)?1:0);
  const attrs:Record<string,unknown>={};
  if(!odt){
   const jc=value(p,'jc'),list=lists.get(value(p,'numId')||'');
   if(jc&&['center','right','both'].includes(jc))attrs.align=jc==='both'?'justify':jc;
   const br=p.getElementsByTagNameNS('*','pageBreakBefore')[0];
   if(br&&!['0','false','off'].includes(attr(br,'val')||''))attrs.pageBreak=true;
   if(list&&!level)attrs.list=list;
  }
  blocks.push(level?{type:'heading',attrs:{...attrs,level:Math.min(level,2)},content}:{type:'paragraph',attrs,content});
 }
 if(!blocks.some(b=>b.content?.length))throw Error('No readable paragraphs.');
 return {type:'doc',content:blocks};
}
