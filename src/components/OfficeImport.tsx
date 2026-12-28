import {BookOpen, FileText, X} from 'lucide-react';
import type {BookNode} from '../core/types';
import {bookText} from '../core/book';

export type OfficeDraft={title:string;content:BookNode};
export function OfficeImport({draft,open,close}:{draft:OfficeDraft;open:(documentMode:boolean)=>void;close:()=>void}){
 const text=bookText(draft.content),parts=draft.content.content||[];
 return <dialog ref={el=>{if(el&&!el.open)el.showModal()}} aria-label="Import manuscript" className="office-review" onCancel={close}>
  <header><b>Import a copy</b><button aria-label="Cancel import" onClick={close}><X size={17}/></button></header>
  <h2>{draft.title}</h2>
  <small>{(text.match(/\S+/g)?.length||0).toLocaleString()} words · {parts.filter(p=>p.type==='heading').length} headings</small>
  <blockquote>{text.slice(0,520)}{text.length>520?'…':''}</blockquote>
  <p>Your original file stays unchanged. This imports paragraphs, headings and basic Word formatting. Check images, tables, and tracked changes in the original.</p>
  <footer><button onClick={()=>open(false)}><BookOpen size={16}/>Open as book</button>
    <button className="primary" onClick={()=>open(true)}><FileText size={16}/>Open as document</button></footer>
 </dialog>
}
