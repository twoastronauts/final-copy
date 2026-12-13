// SPDX-License-Identifier: GPL-3.0-only
import type {ScreenplayDocument,TitleRow,DocumentSettings} from './types';
import {escapeHtml} from './formats';

export const fonts=['Courier Prime','Courier New','Arial','Calibri','Cambria','Georgia','Times New Roman','Verdana','Trebuchet MS','Impact'];
export const family=(font?:string)=>typeof font==='string'&&/^[\p{L}\p{N} ._-]{1,80}$/u.test(font)?font:'Courier Prime';
export const points=(n?:number)=>Math.max(6,Math.min(144,Number(n)||12));
export function rowsFor(doc:ScreenplayDocument):TitleRow[]{
 if(doc.titleRows?.map(r=>r.runs.map(t=>t.text).join('')).join('\n')===doc.titlePage)return doc.titleRows;
 if(!doc.titlePage)return [];
 const lines=doc.titlePage.split('\n');
 return [...Array(8).fill(''),...lines.flatMap((x,i)=>i?['',x]:[x])].map(text=>({align:'Center',runs:[{text}]}));
}
export function titleHtml(doc:ScreenplayDocument){
 return rowsFor(doc).map(row=>{
  const align=row.align==='Left'?'left':row.align==='Right'?'right':'center';
  return '<p style="text-align:'+align+'">'+(row.runs.map(t=>{
   const css=[t.bold&&'font-weight:bold',t.italic&&'font-style:italic',t.underline&&'text-decoration:underline',t.font&&"font-family:'"+family(t.font)+"',monospace",t.size&&'font-size:'+points(t.size)+'pt'].filter(Boolean).join(';');
   return '<span style="'+css+'">'+escapeHtml(t.text)+'</span>';
  }).join('')||'<br>')+'</p>';
 }).join('');
}
export function watermarkHtml(s:DocumentSettings,width:number,height:number){
 if(s.watermarkEnabled===false||!s.watermark?.trim())return '';
 const opacity=Number.isFinite(s.watermarkOpacity)?Math.min(100,Math.max(0,s.watermarkOpacity!)):16;
 const size=points(s.watermarkSize||64);
 const angle=-Math.atan2(height,width)*180/Math.PI;
 const length=Math.hypot(width,height)-size*1.65;
 const text=s.watermark.trim();
 const fit=Array.from(text).length*size*.66>length?' textLength="'+length+'" lengthAdjust="spacingAndGlyphs"':'';
 return `<svg class="watermark" viewBox="0 0 ${width} ${height}" aria-hidden="true"><text transform="translate(${width/2} ${height/2}) rotate(${angle})" text-anchor="middle" dominant-baseline="central" fill="#333" opacity="${opacity/100}" font-family="${family(s.watermarkFont||'Arial')}" font-size="${size}"${fit}>${escapeHtml(text)}</text></svg>`;
}
