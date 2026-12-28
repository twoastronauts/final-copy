// SPDX-License-Identifier: GPL-3.0-only
import path from 'node:path';
import type {RecentPreview,ScreenplayDocument} from '../src/core/types';

export function checkedRecentPath(value:unknown,recents:string[]){
 if(typeof value!=='string'||value.length>32768||!path.isAbsolute(value)||!recents.includes(value))throw Error('Select a recent file.');
 return value;
}

const clean=(value:unknown)=>typeof value==='string'?value.trim().replace(/\s+/g,' ').slice(0,160):'';
const specificTitle=(value:unknown)=>/^(?:Imported Screenplay|Untitled(?: Screenplay| Book| Episode| Stageplay)?)$/i.test(clean(value))?'':clean(value);

// Never expose script pages, source XML, contacts, manuscript text or planning notes.
// Cover bytes are intermediate data for the main process to shrink before IPC.
export function previewFields(doc:ScreenplayDocument):RecentPreview{
 const book=doc.settings.book;
 if(book?.enabled){
  const width=Number(book.width),height=Number(book.height);
  return {
   kind:book.documentMode?'document':'book',title:clean(book.bookTitle)||specificTitle(doc.title),byline:clean(book.byline),
   ratio:width>0&&height>0?Math.min(1.5,Math.max(.5,width/height)):2/3,
   cover:!book.documentMode&&typeof book.front==='string'&&book.front.length<=14*1024*1024&&/^data:image\/(?:png|jpeg);base64,/.test(book.front)?book.front:undefined
  };
 }
 const titleLines=doc.titlePage.split(/\r?\n/,16).map(clean).filter(Boolean);
 const credit=titleLines.findIndex(line=>/^(?:written by|by|screenplay by)(?:\s|$)/i.test(line));
 const author=credit<0?'':titleLines[credit].replace(/^(?:written by|by|screenplay by)\s*/i,'')||titleLines[credit+1];
 return {kind:'script',title:specificTitle(titleLines[0])||specificTitle(doc.title),byline:clean(author)};
}

// Bound decompressed pixels before asking Chromium to decode an embedded cover.
export function validCoverSize(data:Buffer){
 const fits=(x:number,y:number)=>x>0&&y>0&&x<=12000&&y<=12000&&x*y<=25_000_000;
 if(data.length<24)return false;
 if(data.readUInt32BE(0)===0x89504e47&&data.toString('ascii',12,16)==='IHDR')
  return fits(data.readUInt32BE(16),data.readUInt32BE(20));
 if(data.readUInt16BE(0)!==0xffd8)return false;
 let i=2;
 while(i+9<data.length&&data[i]===0xff){
  const marker=data[i+1],length=data.readUInt16BE(i+2);
  if([0xc0,0xc1,0xc2].includes(marker))return fits(data.readUInt16BE(i+7),data.readUInt16BE(i+5));
  if(length<2||marker===0xda)break;
  i+=2+length;
 }
 return false;
}
