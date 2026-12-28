// SPDX-License-Identifier: GPL-3.0-only
import type {NodeSpec} from 'prosemirror-model';

export type Picture = {
 src:string;
 alt:string;
 caption:string;
 width:number | null;
 align:'left'|'center'|'right';
};

export function pictureAttrs(attrs:Record<string,unknown> = {}):Picture {
 const {src,alt,caption,width,align}=attrs;
 return {
  src:typeof src==='string'&&/^data:image\/(png|jpeg|gif|webp);base64,/.test(src)?src:'',
  alt:typeof alt==='string'?alt:'',
  caption:typeof caption==='string'?caption:'',
  width:typeof width==='number'&&Number.isFinite(width)?Math.min(100,Math.max(10,Math.round(width))):null,
  align:align==='left'||align==='right'?align:'center'
 };
}

// Keep old images at their intrinsic size until the author chooses a width.
export function imageStyles(picture:Picture) {
 const alignSelf=picture.align==='center'?'center':picture.align==='left'?'flex-start':'flex-end';
 return {
  alignSelf,
  figure:'text-align:'+picture.align,
  image:'width:'+(picture.width===null?'auto':picture.width+'%')+';align-self:'+alignSelf+';object-position:'+picture.align+' center'
 };
}

function parseFigure(el:HTMLElement) {
 const img=el instanceof HTMLImageElement?el:el.querySelector('img');
 if(!img)return false;
 const picture=pictureAttrs({
  src:img.getAttribute('src'),alt:img.alt,caption:el.querySelector('figcaption')?.textContent,
  width:img.style.width.endsWith('%')?parseFloat(img.style.width):null,align:el.style.textAlign
 });
 return picture.src?picture:false;
}

export const bookImageNode:NodeSpec={
 group:'block',atom:true,draggable:true,
 attrs:{src:{},alt:{default:''},caption:{default:''},width:{default:null},align:{default:'center'}},
 parseDOM:[{tag:'figure',getAttrs:parseFigure},{tag:'img[src]',getAttrs:parseFigure}],
 toDOM:n=>{
  const picture=pictureAttrs(n.attrs);
  const style=imageStyles(picture);
  const caption=picture.caption?[['figcaption',picture.caption]]:[];
  return ['figure',{class:'book-illustration',style:style.figure,title:'Click to edit illustration'},
   ['img',{src:picture.src,alt:picture.alt,style:style.image,draggable:'false'}],...caption];
 }
};
