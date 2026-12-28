// SPDX-License-Identifier: GPL-3.0-only
import {strToU8,zipSync,type Zippable} from 'fflate';
import {bookSettings,bookText} from './book';
import {asMatter} from './bookContents';
import {pictureAttrs} from './bookImage';
import type {BookNode,BookSettings} from './types';

export const docxType='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const ns='http://schemas.openxmlformats.org/';
const w=ns+'wordprocessingml/2006/main';
const rel=ns+'officeDocument/2006/relationships';
const drawing=ns+'drawingml/2006/';
const mime='application/vnd.openxmlformats-officedocument.wordprocessingml.';
const xml=(s:string)=>s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'')
 .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const twips=(inches:number)=>Math.round(inches*1440);
const emu=(inches:number)=>Math.round(inches*914400);
const relationships=(items:string[])=>'<Relationships xmlns="'+ns+'package/2006/relationships">'+items.join('')+'</Relationships>';
const relationship=(id:string,type:string,target:string)=>'<Relationship Id="'+id+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>';
const align=(value:unknown)=>value==='justify'?'both':value==='right'||value==='center'?value:'left';

function run(node:BookNode){
 if(node.type==='hard_break')return '<w:r><w:br/></w:r>';
 const props=(node.marks||[]).map(m=>{
  switch(m.type){
   case 'bold':return '<w:b/>';
   case 'italic':return '<w:i/>';
   case 'underline':return '<w:u w:val="single"/>';
   case 'strike':return '<w:strike/>';
   default:return '';
  }
 }).join('');
 const text=xml(node.text||'').replace(/\r\n?|\n|\t/g,c=>'</w:t>'+(c==='\t'?'<w:tab/>':'<w:br/>')+'<w:t xml:space="preserve">');
 return '<w:r>'+(props?'<w:rPr>'+props+'</w:rPr>':'')+'<w:t xml:space="preserve">'+text+'</w:t></w:r>';
}

function styles(s:BookSettings){
 const font=xml(s.font);
 const heading=(level:number,scale:number)=>
  '<w:style w:type="paragraph" w:styleId="Heading'+level+'"><w:name w:val="heading '+level+'"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>'+
  '<w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="240" w:after="120" w:line="288" w:lineRule="auto"/><w:outlineLvl w:val="'+(level-1)+'"/></w:pPr>'+
  '<w:rPr><w:b/><w:sz w:val="'+Math.round(s.fontSize*scale*2)+'"/></w:rPr></w:style>';
 return '<w:styles xmlns:w="'+w+'"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/>'+
  '<w:pPr><w:spacing w:after="'+Math.round(s.spacing*20)+'" w:line="'+Math.round(s.leading*240)+'" w:lineRule="auto"/></w:pPr>'+
  '<w:rPr><w:rFonts w:ascii="'+font+'" w:hAnsi="'+font+'" w:cs="'+font+'"/><w:sz w:val="'+Math.round(s.fontSize*2)+'"/></w:rPr></w:style>'+
  heading(1,1.7)+heading(2,1.3)+
  '<w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="Caption"/><w:basedOn w:val="Normal"/><w:rPr><w:sz w:val="'+Math.round(s.fontSize*1.7)+'"/></w:rPr></w:style></w:styles>';
}

// Word's inline pictures require explicit dimensions. Read just the frame header,
// preserving original bytes, transparency and aspect ratio without a canvas.
function imageSize(bytes:Uint8Array,type:string){
 const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(type==='png'&&bytes.length>=24&&data.getUint32(0)===0x89504e47)return [data.getUint32(16),data.getUint32(20)];
 if(type==='gif'&&bytes.length>=10&&data.getUint32(0)===0x47494638)return [data.getUint16(6,true),data.getUint16(8,true)];
 if(type==='jpeg'&&bytes.length>=4&&data.getUint16(0)===0xffd8){
  let pos=2;
  while(pos+8<bytes.length&&bytes[pos]===0xff){
   while(bytes[pos]===0xff)pos++;
   if(pos+7>=bytes.length)break;
   const marker=bytes[pos++],size=data.getUint16(pos);
   if(size<2||size>bytes.length-pos||marker===0xda)break;
   if(marker>=0xc0&&marker<=0xcf&&![0xc4,0xc8,0xcc].includes(marker))return [data.getUint16(pos+5),data.getUint16(pos+3)];
   pos+=size;
  }
 }
 return [0,0];
}

function numbering(ids:number[]){
 const template=(id:number,format:string,label:string)=>
  '<w:abstractNum w:abstractNumId="'+id+'"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0">'+
  '<w:start w:val="1"/><w:numFmt w:val="'+format+'"/><w:lvlText w:val="'+label+'"/><w:lvlJc w:val="left"/>'+
  '<w:pPr><w:tabs><w:tab w:val="num" w:pos="540"/></w:tabs><w:ind w:left="540" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum>';
 return '<w:numbering xmlns:w="'+w+'">'+template(0,'bullet','•')+template(1,'decimal','%1.')+
  ids.map((id,i)=>'<w:num w:numId="'+(i+1)+'"><w:abstractNumId w:val="'+id+'"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>').join('')+'</w:numbering>';
}

/** An editable manuscript copy. Private notes, suggestions, boards and separate cover art stay in Final Copy. */
export function bookDocx(raw:BookSettings,title=raw.bookTitle||'Untitled'){
 const s=bookSettings(raw),blocks=s.content.content||[];
 const files:Zippable={},links:string[]=[],parts:string[]=[];
 const add=(path:string,body:string)=>{files[path]=strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+body)};
 const part=(path:string,type:string)=>parts.push('<Override PartName="/'+path+'" ContentType="'+type+'"/>');
 function wordPart(id:string,type:string,body:string){
  const name=type+'.xml';
  links.push(relationship(id,type,name));
  part('word/'+name,mime+type+'+xml');
  add('word/'+name,body);
 }
 add('_rels/.rels',relationships([relationship('rDoc','officeDocument','word/document.xml'),
  '<Relationship Id="rCore" Type="'+ns+'package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>']));
 part('docProps/core.xml','application/vnd.openxmlformats-package.core-properties+xml');
 add('docProps/core.xml','<cp:coreProperties xmlns:cp="'+ns+'package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>'+
  xml(title)+'</dc:title><dc:creator>'+xml(s.byline||'')+'</dc:creator></cp:coreProperties>');
 part('word/document.xml',mime+'document.main+xml');
 wordPart('rStyles','styles',styles(s));
 let imageId=0;
 function picture(node:BookNode){
  const p=pictureAttrs(node.attrs);
  const match=/^data:image\/(png|jpeg|gif);base64,([a-z0-9+/=]+)$/i.exec(p.src);
  if(!match)throw Error('Replace unsupported illustrations with PNG, JPEG or GIF before exporting to Word.');
  const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));
  const [width,height]=imageSize(bytes,match[1]);
  if(!width||!height)throw Error('Cannot read illustration '+(imageId+1)+'. Replace the image and try again.');
  const available=s.width-2*s.margin-s.gutter;
  const inches=p.width?available*p.width/100:Math.min(width/96,available);
  const scale=Math.min(inches/width,.75*(s.height-2*s.margin)/height);
  const extent=' cx="'+Math.max(1,emu(width*scale))+'" cy="'+Math.max(1,emu(height*scale))+'"';
  const id=++imageId,file='media/image'+id+'.'+match[1],name=' name="Illustration '+id+'"';
  files['word/'+file]=[bytes,{level:0}];
  links.push(relationship('rPic'+id,'image',file));
  const jc='<w:jc w:val="'+p.align+'"/>';
  return '<w:p><w:pPr>'+(p.caption?'<w:keepNext/>':'')+jc+'</w:pPr><w:r><w:drawing><wp:inline>'+
   '<wp:extent'+extent+'/><wp:docPr id="'+id+'"'+name+' descr="'+xml(p.alt)+'"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>'+
   '<a:graphic><a:graphicData uri="'+drawing+'picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="'+id+'"'+name+'/><pic:cNvPicPr/></pic:nvPicPr>'+
   '<pic:blipFill><a:blip r:embed="rPic'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'+
   '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext'+extent+'/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>'+
   '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'+
   (p.caption?'<w:p><w:pPr><w:pStyle w:val="Caption"/>'+jc+'</w:pPr>'+run({type:'text',text:p.caption})+'</w:p>':'');
 }
 function contents(){
  let matter=false;
  return blocks.map((node,index)=>{
   if(node.type!=='heading')return '';
   const sub=node.attrs?.level===2;
   if(!sub)matter=!!asMatter(node.attrs?.section);
   if(matter)return '';
   return '<w:p>'+(sub?'<w:pPr><w:ind w:left="360"/></w:pPr>':'')+'<w:hyperlink w:anchor="section'+index+'">'+
    run({type:'text',text:bookText(node).trim()||'Untitled'})+'</w:hyperlink></w:p>';
  }).join('');
 }
 const ids:number[]=[];
 let previous='';
 const body=blocks.map((node,index)=>{
  const a=node.attrs||{},heading=node.type==='heading';
  const list=node.type==='paragraph'&&['bullet','number'].includes(a.list)?a.list:'';
  if(list&&previous!==list)ids.push(list==='number'?1:0);
  previous=list;
  if(node.type==='image')return picture(node);
  const style=heading?'<w:pStyle w:val="Heading'+(a.level===2?2:1)+'"/>':'';
  const indent=heading?'':list?'<w:numPr><w:ilvl w:val="0"/><w:numId w:val="'+ids.length+'"/></w:numPr>':
   '<w:ind w:firstLine="'+twips(s.indent)+'"/>';
  const content=(node.content||[]).map(run).join('');
  return '<w:p><w:pPr>'+style+(a.pageBreak?'<w:pageBreakBefore/>':'')+indent+'<w:jc w:val="'+align(a.align)+'"/></w:pPr>'+
   (heading?'<w:bookmarkStart w:id="'+index+'" w:name="section'+index+'"/>'+content+'<w:bookmarkEnd w:id="'+index+'"/>':content)+
   '</w:p>'+(heading&&a.section==='contents'?contents():'');
 }).join('');
 if(ids.length)wordPart('rLists','numbering',numbering(ids));
 const center='<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:sz w:val="18"/></w:rPr>';
 if(s.header)wordPart('rHeader','header','<w:hdr xmlns:w="'+w+'">'+center+'<w:t>'+xml(s.header)+'</w:t></w:r></w:p></w:hdr>');
 if(s.pageNumbers)wordPart('rFooter','footer','<w:ftr xmlns:w="'+w+'"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:fldSimple w:instr="PAGE"><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>');
 const m=twips(s.margin),distance=twips(Math.min(.25,s.margin/2));
 const section='<w:sectPr>'+(s.header?'<w:headerReference w:type="default" r:id="rHeader"/>':'')+
  (s.pageNumbers?'<w:footerReference w:type="default" r:id="rFooter"/>':'')+
  '<w:pgSz w:w="'+twips(s.width)+'" w:h="'+twips(s.height)+'"'+(s.width>s.height?' w:orient="landscape"':'')+'/>'+
  '<w:pgMar w:top="'+m+'" w:right="'+m+'" w:bottom="'+m+'" w:left="'+m+'" w:header="'+distance+'" w:footer="'+distance+'" w:gutter="'+twips(s.gutter)+'"/></w:sectPr>';
 add('word/document.xml','<w:document xmlns:w="'+w+'" xmlns:r="'+rel+'" xmlns:wp="'+drawing+'wordprocessingDrawing" xmlns:a="'+drawing+'main" xmlns:pic="'+drawing+'picture">'+
  '<w:body>'+body+section+'</w:body></w:document>');
 add('word/_rels/document.xml.rels',relationships(links));
 add('[Content_Types].xml','<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
  '<Default Extension="xml" ContentType="application/xml"/>'+['png','jpeg','gif'].map(type=>'<Default Extension="'+type+'" ContentType="image/'+type+'"/>').join('')+parts.join('')+'</Types>');
 return zipSync(files);
}
