import {zipSync,strToU8,type Zippable} from 'fflate';
import type {BookNode,BookSettings} from './types';
import {pictureAttrs,imageStyles} from './bookImage';
import {editionContents} from './bookContents';
const xml=(s:string)=>s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function bookEpub(book:BookSettings,title:string,author:string){
 const files:Zippable={mimetype:[strToU8('application/epub+zip'),{level:0}]};
 const add=(name:string,data:string)=>{files[name]=strToU8(data)};
 add('META-INF/container.xml','<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
 const items:string[]=[],toc:string[]=[];
 const page=(body:string)=>'<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en"><head><title>'+xml(title)+'</title><style>img{max-width:100%;height:auto}p{white-space:pre-wrap}</style></head><body>'+body+'</body></html>';
 function image(src:string,alt:string,cover=false,style=''){
  const match=/^data:image\/(png|jpeg|gif);base64,([a-z0-9+/=]+)$/i.exec(src);
  if(!match)throw Error('For EPUB use PNG, JPEG or GIF images.');
  const id='art'+items.length,file=id+'.'+match[1];
  files[file]=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));
  items.push('<item id="'+id+'" href="'+file+'" media-type="image/'+match[1]+'"'+(cover?' properties="cover-image"':'')+'/>');
  return '<img src="'+file+'" alt="'+xml(alt)+'"'+(style?' style="'+style+'"':'')+'/>';
 }
 function render(n:BookNode):string{
  if(n.type==='image'){
   const p=pictureAttrs(n.attrs),style=imageStyles(p);
   return '<figure style="margin:0;break-inside:avoid;'+style.figure+'">'+image(p.src,p.alt,false,style.image)+(p.caption?'<figcaption>'+xml(p.caption)+'</figcaption>':'')+'</figure>';
  }
  if(n.type==='hard_break')return '<br/>';
  if(n.type==='text'){
   let out=xml(n.text||'');
   for(const m of n.marks||[]){
    const tag=new Map([['bold','strong'],['italic','em'],['underline','u'],['strike','s']]).get(m.type);
    if(tag)out='<'+tag+'>'+out+'</'+tag+'>';
   }
   return out;
  }
  if(n.type==='doc'){
   const blocks=n.content||[];
   const kind=(b?:BookNode)=>b?.type==='paragraph'?(b.attrs?.list==='bullet'?'ul':b.attrs?.list==='number'?'ol':''):'';
   return blocks.map((block,i)=>{
    const list=kind(block),item=render(block);
    if(!list)return item;
    return (kind(blocks[i-1])===list?'':'<'+list+'>')+'<li>'+item+'</li>'+(kind(blocks[i+1])===list?'':'</'+list+'>');
   }).join('');
  }
  const body=n.content?.map(render).join('')||'';
  if(n.type==='heading'){
   const tag=n.attrs?.level===2?'h2':'h1',id='section'+toc.length;
   toc.push('<li><a href="body.xhtml#'+id+'">'+(body||'Untitled')+'</a></li>');
   const list=n.attrs?.section==='contents'?editionContents(book.content,xml):'';
   return '<'+tag+' id="'+id+'">'+body+'</'+tag+'>'+list;
  }
  if(n.type!=='paragraph')throw Error('Unsupported EPUB element '+n.type);
  return '<p>'+body+'</p>';
 }
 const cover=book.front?image(book.front,title,true):'';
 add('body.xhtml',page(cover+render(book.content)));
 add('nav.xhtml',page('<nav epub:type="toc"><h1>Contents</h1><ol>'+(toc.join('')||'<li><a href="body.xhtml">'+xml(title)+'</a></li>')+'</ol></nav>'));
 add('book.opf','<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:uuid:'+crypto.randomUUID()+'</dc:identifier><dc:title>'+xml(title)+'</dc:title><dc:language>en</dc:language><dc:creator>'+xml(author)+'</dc:creator><meta property="dcterms:modified">'+new Date().toISOString().slice(0,19)+'Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="body" href="body.xhtml" media-type="application/xhtml+xml"/>'+items.join('')+'</manifest><spine><itemref idref="body"/></spine></package>');
 return zipSync(files);
}
