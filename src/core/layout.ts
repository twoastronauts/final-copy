import {bookPrintHtml} from './book';
// SPDX-License-Identifier: GPL-3.0-only
import type {ScreenplayDocument,LayoutMap,LayoutPage,LayoutLine,Paragraph} from './types';
import {titleHtml,watermarkHtml,family} from './printDesign';
import {escapeHtml} from './formats';
interface WrappedLine { text:string; from:number; to:number; }

/** Offsets stay in ProseMirror/JavaScript UTF-16 units, including explicit empty lines. */
function wrap(text:string, columns:number, start=0, limit=Infinity):WrappedLine[] {
 const lines:WrappedLine[]=[];
 const width=Math.max(1,columns);
 let from=start;
 while(lines.length<limit) {
  let end=from;
  let cells=0;
  let lastSpace=-1;
  while(end<text.length && text[end]!=='\n' && cells<width) {
   if(text[end]===' ')lastSpace=end;
   end+=(text.codePointAt(end)??0)>0xffff?2:1;
   cells++;
  }
  const needsWrap=end<text.length && text[end]!=='\n';
  if(needsWrap && text[end]!==' ' && lastSpace>from)end=lastSpace;
  lines.push({text:text.slice(from,end),from,to:end});
  if(end===text.length)break;
  from=end+(text[end]===' ' || text[end]==='\n'?1:0);
  if(from===text.length && text[end]!=='\n')break;
 }
 return lines;
}

// Pick the latest completed sentence on this page. An overlong sentence must
// still split at a line boundary so that pagination always makes progress.
function sentenceBreak(text:string, lines:WrappedLine[]) {
 for(let index=lines.length-1;index>=0;index--) {
  const line=lines[index];
  const endings=[...line.text.matchAll(/[.!?](?:["'”’)]*)(?=\s|$)/gu)];
  for(const ending of endings.reverse()) {
   const end=line.from+ending.index!+ending[0].length;
   if(end<text.length && !/\s/u.test(text[end]))continue;
   if(index===0 && lines.length>1)return;
   return {index,end};
  }
 }
}

export function paginate(doc:ScreenplayDocument, options:{editing?:boolean}={}):LayoutMap{
 const s=doc.settings,w=s.paper==='A4'?595.28:612,h=s.paper==='A4'?841.89:792,lh=Math.max(8,s.lineHeight),charWidth=Math.max(1,s.fontSize)*.6;const pages:LayoutPage[]=[];const paragraphPages:Record<string,string>={};let y=s.marginTop,page:LayoutPage;let nextNumber=s.startPage;let lastCharacter='';let lockedBase:string|undefined,overflow=0;
 const letters=(n:number)=>{let out='';do{out=String.fromCharCode(65+n%26)+out;n=Math.floor(n/26)-1;}while(n>=0);return out;};
 const newPage=(label?:string)=>{if(label){lockedBase=label;overflow=0;}const pageLabel=label||(lockedBase?lockedBase+letters(overflow++):String(nextNumber++));page={number:pages.length+1,label:pageLabel,lines:[]};pages.push(page);y=s.marginTop;};newPage();
 const bottom=Math.max(s.marginTop+4*lh,h-s.marginBottom);
 const styleFor=(p:Paragraph)=>s.elements[p.kind]||s.elements.Action;
 const textFor=(p:Paragraph)=>p.omitted&&!options.editing?'OMITTED':p.text;
 const widthFor=(p:Paragraph)=>w-s.marginLeft-s.marginRight-styleFor(p).left-styleFor(p).right;
 const columnsFor=(p:Paragraph)=>Math.max(1,Math.floor(widthFor(p)/charWidth+1e-8));
 const fullPageLines=Math.max(1,Math.floor((bottom-s.marginTop)/lh));
 function nextElementSpace(index:number) {
  const current=doc.paragraphs[index];
  if(!['Scene Heading','Character','Parenthetical'].includes(current.kind))return 0;
  let space=0;
  for(let i=index+1;i<doc.paragraphs.length;i++) {
   const next=doc.paragraphs[i];
   if(next.kind.startsWith('Outline')&&!options.editing)continue;
   if(next.pageBreakBefore||next.lockedPage)break;
   if(current.kind!=='Scene Heading'&&!['Parenthetical','Dialogue'].includes(next.kind))break;
   const limit=next.kind==='Parenthetical'?fullPageLines:2;
   const lines=wrap(textFor(next),columnsFor(next),0,limit+1);
   space+=styleFor(next).before+lh*Math.min(limit,lines.length);
   if(next.kind==='Dialogue'&&lines.length>limit&&s.mores)space+=lh;
   if(next.kind!=='Parenthetical')break;
   space+=styleFor(next).after;
  }
  return space;
 }
 for(let pi=0;pi<doc.paragraphs.length;pi++){
  const p=doc.paragraphs[pi];
  if(!options.editing&&(p.kind.startsWith('Outline')||(p.omitted&&p.kind!=='Scene Heading')))continue;
  const style=styleFor(p), x=s.marginLeft+style.left, width=widthFor(p);
  if(p.lockedPage){if(page!.lines.length)newPage(p.lockedPage);else {page!.label=p.lockedPage;lockedBase=p.lockedPage;overflow=0;}}else if((p.pageBreakBefore||style.startsNewPage)&&page!.lines.length)newPage();
  if(p.dualDialogue&&p.kind==='Character'){
   let end=pi,cues=0;while(end<doc.paragraphs.length&&doc.paragraphs[end].dualDialogue){if(doc.paragraphs[end].kind==="Character"&&++cues>2)break;end++;}
   const pair=doc.paragraphs.slice(pi,end);const second=pair.findIndex((paragraph,index)=>index>0&&paragraph.kind==='Character');
   if(second>0){
    const gutter=18,colWidth=(w-s.marginLeft-s.marginRight-gutter)/2;const columns=[pair.slice(0,second),pair.slice(second)];
    const measured=columns.map((column,ci)=>{let cy=0;const output:LayoutLine[]=[];for(const paragraph of column){const indent=paragraph.kind==='Character'?36:paragraph.kind==='Parenthetical'?18:0;const available=colWidth-indent-(paragraph.kind==='Parenthetical'?18:0);for(const line of wrap(paragraph.text,Math.floor(available/charWidth))){output.push({...line,paragraphId:paragraph.id,kind:paragraph.kind,x:s.marginLeft+ci*(colWidth+gutter)+indent,y:cy,width:available,revision:paragraph.revisionId});cy+=lh;}}return {lines:output,height:cy};});
    if(y+lh*3>bottom&&page!.lines.length)newPage();else if(page!.lines.length)y+=lh;
    let consumed=0;const height=Math.max(...measured.map(c=>c.height));
    while(consumed<height){const remaining=height-consumed;let available=Math.floor((bottom-y)/lh)*lh;const split=remaining>available;if(split&&s.mores)available-=lh;if(available<lh){newPage();continue;}const chunk=Math.min(available,remaining);for(const col of measured){for(const line of col.lines.filter(l=>l.y>=consumed&&l.y<consumed+chunk)){if(!paragraphPages[line.paragraphId])paragraphPages[line.paragraphId]=page!.label;page!.lines.push({...line,y:y+line.y-consumed});}}y+=chunk;consumed+=chunk;if(consumed<height){if(s.mores)columns.forEach((column,ci)=>page!.lines.push({paragraphId:column[0].id,kind:'Continuation',text:'(MORE)',from:0,to:0,x:s.marginLeft+ci*(colWidth+gutter)+36,y,width:colWidth-36,continued:true}));newPage();if(s.continueds){columns.forEach((column,ci)=>page!.lines.push({paragraphId:column[0].id,kind:'Continuation',text:column[0].text+" (CONT'D)",from:0,to:0,x:s.marginLeft+ci*(colWidth+gutter)+36,y,width:colWidth-36,continued:true}));y+=lh;}}}
    pi=end-1;continue;
   }
  }
  const text=textFor(p), columns=columnsFor(p);
  const before=page!.lines.length?style.before:0;
  const keepNext=nextElementSpace(pi);
  const firstLines=wrap(text,columns,0,keepNext?fullPageLines:2).length;
  const minHeight=lh*firstLines+(p.image?180:0)+(keepNext?style.after+keepNext:0);
  if(page!.lines.length && y+before+minHeight>bottom)newPage();
  else y+=before;
  paragraphPages[p.id]=page!.label;
  if(p.kind==='Character')lastCharacter=p.text;
  if(p.kind==='Scene Heading')lastCharacter='';
  if(p.image){page!.lines.push({paragraphId:p.id,kind:'Image',text:'',from:0,to:0,x,y,width});y+=180;}

  let from=0;
  while(true) {
   const slots=Math.max(1,Math.floor((bottom-y)/lh));
   const lines=wrap(text,columns,from,slots+1);
   const split=lines.length>slots;
   const more=split && p.kind==='Dialogue' && s.mores && slots>1;
   let count=split?slots-(more?1:0):lines.length;
   let nextOffset=split?lines[count].from:text.length;
   if(split && (p.kind==='Action'||p.kind==='Dialogue')) {
    const boundary=sentenceBreak(text,lines.slice(0,count));
    if(boundary) {
     count=boundary.index+1;
     const last=lines[boundary.index];
     last.to=boundary.end;
     last.text=text.slice(last.from,last.to);
     nextOffset=boundary.end;
     if(text[nextOffset]===' '||text[nextOffset]==='\n')nextOffset++;
    }
   }
   for(let i=0;i<count;i++) {
    page!.lines.push({...lines[i],paragraphId:p.id,kind:p.kind,x,y,width,revision:p.revisionId});
    y+=lh;
   }
   if(!split)break;
   const cueX=s.marginLeft+(s.elements.Character?.left??144);
   const cueWidth=w-s.marginRight-cueX;
   if(more)page!.lines.push({paragraphId:p.id,kind:'Continuation',text:'(MORE)',from:0,to:0,x:cueX,y,width:cueWidth,continued:true});
   newPage();
   if(p.kind==='Dialogue' && s.continueds && lastCharacter && fullPageLines>1) {
    page!.lines.push({paragraphId:p.id,kind:'Continuation',text:lastCharacter+" (CONT'D)",from:0,to:0,x:cueX,y,width:cueWidth,continued:true});
    y+=lh;
   }
   from=nextOffset;
  }
  y+=style.after;
 }
 return {pages,width:w,height:h,lineHeight:lh,paragraphPages};
}
export function printHtml(doc:ScreenplayDocument,options:{revisedOnly?:boolean;includeTitle?:boolean}={}){
 if(doc.settings.book?.enabled)return bookPrintHtml(doc);
 const layout=paginate(doc),s=doc.settings;const paragraphs=new Map(doc.paragraphs.map(p=>[p.id,p]));
 function rich(line:LayoutLine){if(line.kind==='Image'){const image=paragraphs.get(line.paragraphId)?.image;return image&&/^data:image\/(png|jpeg|gif|webp);base64,/.test(image)?`<img alt="" src="${image}" style="height:180pt;width:100%;object-fit:contain">`:'';}if(line.continued)return escapeHtml(line.text);const p=paragraphs.get(line.paragraphId);if(!p||p.omitted)return escapeHtml(line.text);const bounds=[...new Set([line.from,line.to,...p.marks.flatMap(m=>[Math.max(line.from,Math.min(line.to,m.from)),Math.max(line.from,Math.min(line.to,m.to))])])].sort((a,b)=>a-b);return bounds.slice(0,-1).map((start,i)=>{const end=bounds[i+1];const marks=Object.assign({},...p.marks.filter(m=>m.from<=start&&m.to>=end));const css=`${marks.bold?'font-weight:bold;':''}${marks.italic?'font-style:italic;':''}${marks.underline||marks.strike?'text-decoration:'+ [marks.underline?'underline':'',marks.strike?'line-through':''].filter(Boolean).join(' ')+';':''}${marks.color?'color:'+escapeHtml(marks.color)+';':''}`;return `<span style="${css}">${escapeHtml(p.text.slice(start,end))}</span>`;}).join('');}
 const fields=(text:string,label:string)=>escapeHtml(text.replace(/\{page\}/g,label).replace(/\{title\}/g,doc.title).replace(/\{date\}/g,new Date().toLocaleDateString()));
 const mark=watermarkHtml(s,layout.width,layout.height);
 const title=(options.includeTitle??s.includeTitle)!==false&&doc.titlePage.trim()?`<section class="page title">${s.watermarkTitle?mark:''}<div class="title-body">${titleHtml(doc)}</div></section>`:'';
 return `<!doctype html><html><head><meta charset="UTF-8"><title>${escapeHtml(doc.title)}</title><style>@font-face{font-family:'Courier Prime';src:url('./fonts/CourierPrime-Regular.ttf')}@font-face{font-family:'Courier Prime';font-weight:700;src:url('./fonts/CourierPrime-Bold.ttf')}@font-face{font-family:'Courier Prime';font-style:italic;src:url('./fonts/CourierPrime-Italic.ttf')}@font-face{font-family:'Courier Prime';font-style:italic;font-weight:700;src:url('./fonts/CourierPrime-BoldItalic.ttf')}@page{size:${layout.width}pt ${layout.height}pt;margin:0}*{box-sizing:border-box}body{margin:0;background:#dfe2e4;font-family:'${family(s.font)}','Courier Prime',monospace;font-size:${s.fontSize}pt;line-height:${layout.lineHeight}pt}.page{position:relative;width:${layout.width}pt;height:${layout.height}pt;background:white;color:black;margin:16px auto;page-break-after:always;overflow:hidden}.page:last-child{page-break-after:auto}.line{position:absolute;white-space:pre}.line[data-kind=Transition]{text-align:right}.header,.footer{position:absolute;left:${s.marginLeft}pt;right:${s.marginRight}pt;text-align:right}.header{top:36pt}.footer{bottom:36pt}.title-body{position:relative;padding:72pt;font:12pt/1 'Courier Prime',monospace;white-space:pre-wrap;overflow-wrap:anywhere}.title-body p{margin:0;min-height:12pt}.watermark{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;print-color-adjust:exact}.revision{position:absolute;right:36pt}.scene-number{position:absolute;left:60pt}@media print{body{background:white}.page{margin:0}}</style></head><body>${title}${layout.pages.filter(p=>!options.revisedOnly||p.lines.some(l=>l.revision)).map(page=>`<section class="page">${mark}<div class="header">${page.number>1||s.headerFirstPage?fields(s.header,page.label):''}</div>${page.lines.map((line,i)=>`<div class="line" data-kind="${escapeHtml(line.kind)}" style="left:${line.x}pt;top:${line.y}pt;width:${line.width}pt">${rich(line)}</div>${line.revision?`<span class="revision" style="top:${line.y}pt">${escapeHtml(doc.revisionSets.find(r=>r.id===line.revision)?.symbol||'*')}</span>`:''}${s.showSceneNumbers&&line.kind==='Scene Heading'&&line.from===0?`<span class="scene-number" style="top:${line.y}pt">${escapeHtml(paragraphs.get(line.paragraphId)?.sceneNumber||'')}</span>`:''}`).join('')}<div class="footer">${fields(s.footer,page.label)}</div></section>`).join('')}</body></html>`;
}
