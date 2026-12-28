import {defaultBook} from './book';
import type {BookSettings,ScreenplayDocument} from './types';

export function defaultDocument():BookSettings {
 return {...defaultBook(),documentMode:true,width:8.5,height:11,margin:1,font:'Calibri',
  fontSize:11,leading:1.25,spacing:8,indent:0,facing:false,pageNumbers:false};
}

export function writingMode(doc?:ScreenplayDocument|null){
 const book=doc?.settings.book;
 return !book?.enabled?'script':book.documentMode?'document':'book';
}

export function switchWritingMode(doc:ScreenplayDocument,target:string){
 const original=doc.settings.book;
 const book=original|| (target==='document'?defaultDocument():defaultBook());
 // Books and documents use one manuscript. Switching views must keep all content,
 // including book-only information such as cover art and planning cards.
 doc.settings.book={...book,enabled:target!=='script',
  documentMode:target==='script'?book.documentMode:target==='document'};
}
