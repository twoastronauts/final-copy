import type {BookSettings,BookNode,ScreenplayDocument} from './types';
import {pictureAttrs,imageStyles} from './bookImage';
import {editionContents} from './bookContents';
const esc=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export const bookFonts=['Georgia','Times New Roman','Garamond','Palatino Linotype','Arial','Calibri','Courier Prime'];
export const defaultBook=():BookSettings=>({enabled:true,width:8,height:8,margin:.65,gutter:0,font:'Georgia',fontSize:12,leading:1.5,indent:.25,spacing:6,facing:true,pageNumbers:true,header:'',content:{type:'doc',content:[{type:'paragraph'}]}});
export function bookSettings(raw?:BookSettings):BookSettings{const base=defaultBook(),s={...base,...raw};const clamp=(n:number,min:number,max:number,fallback:number)=>Number.isFinite(n)?Math.min(max,Math.max(min,n)):fallback;
 const width=clamp(s.width,3,16,8),height=clamp(s.height,3,20,8);
 // Keep the text column usable even on a narrow custom trim.
 const gutter=clamp(s.gutter,0,.5,0),margin=clamp(s.margin,.15,Math.min(1.25,(width-gutter-1)/2,(height-1)/2),.65);
 return {...s,content:s.content?.type==='doc'&&Array.isArray(s.content.content)?s.content:base.content,front:/^data:image\/(png|jpeg|webp|gif);base64,/.test(s.front||'')?s.front:undefined,back:/^data:image\/(png|jpeg|webp|gif);base64,/.test(s.back||'')?s.back:undefined,width,height,margin,gutter,font:bookFonts.includes(s.font)?s.font:'Georgia',fontSize:clamp(s.fontSize,8,36,12),leading:clamp(s.leading,1,2.5,1.5),indent:clamp(s.indent,0,1,.25),spacing:clamp(s.spacing,0,36,6)};}
export const bookText=(n:BookNode):string=>n?.type==='hard_break'?'\n':n?.text??(n?.content||[]).map(bookText).join(n?.type==='doc'?'\n':'');
export function bookNodeHtml(n:BookNode):string{
 if(n.type==='text'){let text=esc(n.text);for(const m of n.marks||[]){const tag=({bold:'strong',italic:'em',underline:'u',strike:'s'} as Record<string,string>)[m.type];if(tag)text=`<${tag}>${text}</${tag}>`;}return text;}
 if(n.type==='hard_break')return '<br>';
 if(n.type==='image'){
  const p=pictureAttrs(n.attrs),style=imageStyles(p);
  return p.src?`<figure style="${style.figure}"><img style="${style.image}" src="${esc(p.src)}" alt="${esc(p.alt)}">${p.caption?`<figcaption>${esc(p.caption)}</figcaption>`:''}</figure>`:'';
 }
 if(n.type==='doc'){
  let next=0;
  const blocks=n.content||[];
  const kind=(b?:BookNode)=>b?.type==='paragraph'?(b.attrs?.list==='bullet'?'ul':b.attrs?.list==='number'?'ol':''):'';
  return blocks.map((block,i)=>{
   const list=kind(block);
   if(list){
    const item=bookNodeHtml(block);
    return (kind(blocks[i-1])===list?'':'<'+list+'>')+'<li>'+item+'</li>'+(kind(blocks[i+1])===list?'':'</'+list+'>');
   }
   const html=bookNodeHtml(block);
   if(block.type!=='heading')return html;
   const anchor=html.replace(/^<(h[12]) /,'<$1 id="section'+next+++'" ');
   return anchor+(block.attrs?.section==='contents'?editionContents(n,esc):'');
  }).join('');
 }
 const text=(n.content||[]).map(bookNodeHtml).join('');
 const tag=n.type==='heading'?(n.attrs?.level===2?'h2':'h1'):'p';const align=['left','center','right','justify'].includes(n.attrs?.align)?n.attrs!.align:'left';
 return `<${tag} style="text-align:${align};${n.attrs?.pageBreak?'break-before:page;':''}">${text||'<br>'}</${tag}>`;
}
export function bookTypography(s:BookSettings){return `font-family:"${s.font}";font-size:${s.fontSize}pt;line-height:${s.leading};color:#171717;overflow-wrap:break-word;`;}
export function bookPrintHtml(doc:ScreenplayDocument,interior=false){const s=bookSettings(doc.settings.book),cover=(src?:string)=>!interior&&src&&/^data:image\/(png|jpeg|webp|gif);base64,/.test(src)?`<section class="book-cover"><img src="${esc(src)}"></section>`:'';
 return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(doc.title)}</title><style>
 @page manuscript{size:${s.width}in ${s.height}in;margin:${s.margin}in ${s.margin}in ${s.margin}in ${s.margin+s.gutter}in;@top-center{content:"${esc(s.header).replace(/\\/g,'\\\\')}";font:9pt Georgia;}@bottom-center{content:${s.pageNumbers?'counter(page)':'none'};font:9pt Georgia;}}
 ${interior?'@page manuscript:left{margin-left:'+s.margin+'in;margin-right:'+(s.margin+s.gutter)+'in}':''}
 @page cover{size:${s.width}in ${s.height}in;margin:0;@top-center{content:none}@bottom-center{content:none}}
 *{box-sizing:border-box}main{white-space:pre-wrap;page:manuscript}body{margin:0;${bookTypography(s)}}p{margin:0 0 ${s.spacing}pt;text-indent:${s.indent}in;widows:2;orphans:2}h1,h2{text-indent:0;break-after:avoid;line-height:1.2}h1{font-size:1.7em}h2{font-size:1.3em}figure{margin:0;break-inside:avoid;display:flex;flex-direction:column;max-height:${(s.height-2*s.margin)*.75}in}figcaption{flex:none;line-height:1.25;padding:.4em 0;font-size:.85em}figure img{min-height:0;flex-shrink:1;max-height:${(s.height-2*s.margin)*.75}in}img{max-width:100%;max-height:${s.height-2*s.margin}in;object-fit:contain;break-inside:avoid}.book-cover{overflow:hidden;page:cover;break-after:page;width:${s.width}in;height:${s.height}in}.book-cover:last-child{break-before:page;break-after:auto}.book-cover img{display:block;width:100%;height:100%;max-height:none;object-fit:cover}
 @media screen{body{width:${s.width}in;margin:20px auto;padding:${s.margin}in;background:white;box-shadow:0 2px 8px #0003}html{background:#ddd}.book-cover{margin-left:-${s.margin}in}}
 main>ol,main>ul{padding-left:2em;margin:0}li>p{text-indent:0}
 .book-contents ol{padding:0;list-style:none;line-height:1.7}.book-contents a{color:inherit;text-decoration:none}.book-contents .toc-sub{padding-left:1.4em;font-size:.9em}
 </style></head><body>${cover(s.front)}<main>${bookNodeHtml(s.content)}</main>${cover(s.back)}</body></html>`;
}
