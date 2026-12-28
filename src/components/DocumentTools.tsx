// SPDX-License-Identifier: GPL-3.0-only
import {List,ListOrdered} from 'lucide-react';
import type {Command} from 'prosemirror-state';
import type {EditorView} from 'prosemirror-view';
import {bookFonts} from '../core/book';
import {bookDocx,docxType} from '../core/bookDocx';
import type {BookSettings} from '../core/types';
import './DocumentTools.css';

export function downloadWord(book:BookSettings,fallback:string){
 const title=book.bookTitle?.trim()||fallback||'Untitled';
 const bytes=bookDocx(book,title);
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:docxType}));
 a.download=title.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,160)+'.docx';
 a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}

// Keep paragraphs flat so search, comments and the outline continue to share
// the same offsets. Empty list items terminate a list on the next Return.
const continueList:Command=(state,dispatch)=>{
 const {selection,tr}=state,{$from}=selection;
 if(!selection.empty||!$from.parent.attrs.list)return false;
 if(!$from.parent.content.size)tr.setNodeMarkup($from.before(),undefined,{...$from.parent.attrs,list:null});
 else tr.split($from.pos,1,[{type:$from.parent.type,attrs:{...$from.parent.attrs,pageBreak:false}}]);
 dispatch?.(tr.scrollIntoView());
 return true;
};
const softBreak:Command=(state,dispatch)=>{
 if(!state.selection.$from.parent.isTextblock)return false;
 dispatch?.(state.tr.replaceSelectionWith(state.schema.nodes.hard_break.create()).scrollIntoView());
 return true;
};
const nextPage:Command=(state,dispatch)=>{
 const {selection:{$from,empty},tr}=state;
 if(!empty||!$from.parent.isTextblock)return false;
 if(!$from.parentOffset)tr.setNodeMarkup($from.before(),undefined,{...$from.parent.attrs,pageBreak:true});
 else tr.split($from.pos,1,[{type:state.schema.nodes.paragraph,attrs:{pageBreak:true}}]);
 dispatch?.(tr.scrollIntoView());
 return true;
};
export const documentKeys={Enter:continueList,'Shift-Enter':softBreak,'Mod-Enter':nextPage};

export function DocumentTools({view,book,patch}:{view:EditorView|null;book:BookSettings;patch:(changes:Partial<BookSettings>)=>void}){
 const active=view?.state.selection.$from.parent.attrs.list;
 function toggle(list:string){
  if(!view?.editable)return;
  const {doc,selection,tr}=view.state;
  doc.nodesBetween(selection.from,selection.to,(node,pos)=>{
   if(node.type.name==='paragraph')tr.setNodeMarkup(pos,undefined,{...node.attrs,list:active===list?null:list});
  });
  if(tr.docChanged)view.dispatch(tr);
  view.focus();
 }
 return <>
  <select aria-label="Document font" title="Typeface for the entire document" value={book.font} onChange={e=>{patch({font:e.target.value});view?.focus()}}>
   {bookFonts.map(name=><option key={name}>{name}</option>)}
  </select>
  <div className="book-group">
   {([['bullet','Bulleted list',List],['number','Numbered list',ListOrdered]] as const).map(([id,label,Icon])=>
    <button key={id} disabled={view?.state.selection.$from.parent.type.name!=='paragraph'} title={label} aria-label={label}
     aria-pressed={active===id} onMouseDown={e=>e.preventDefault()} onClick={()=>toggle(id)}><Icon size={16}/></button>)}
  </div>
 </>;
}
