import React,{useRef,useState} from 'react';
import {importManuscript} from '../core/bookImport';
import {bookText} from '../core/book';
export function BookImport({open,documentMode=false}:{documentMode?:boolean;open:(title:string,doc:ReturnType<typeof importManuscript>)=>void}){
 const input=useRef<HTMLInputElement>(null);
 const [draft,setDraft]=useState<{title:string;doc:ReturnType<typeof importManuscript>}>();
 const [error,setError]=useState('');
 return <><button onClick={()=>input.current?.click()}>Import draft</button>
 <input hidden ref={input} type="file" accept=".docx,.odt" onChange={async e=>{
  const file=e.target.files?.[0];e.target.value='';if(!file)return;
  try{
   setError('');
   if(file.size>25*1024*1024)throw Error('Choose a draft under 25 MB.');
   const doc=importManuscript(new Uint8Array(await file.arrayBuffer()),/\.odt$/i.test(file.name));
   setDraft({title:file.name.replace(/\.[^.]+$/,''),doc});
  }catch(err){setError((err as Error).message)}
 }}/>
 {error&&<span role="alert">{error}</span>}
 {draft&&<dialog ref={d=>{if(d&&!d.open)d.showModal()}} onCancel={()=>setDraft(undefined)} style={{maxWidth:480}}>
 <h2>{draft.title}</h2>
 <p>Imports paragraphs and headings with basic DOCX emphasis. Images, tables, advanced formatting and revisions may be omitted. Your original stays unchanged.</p>
 <details><summary>{documentMode?'Detected headings':'Detected chapters'}</summary>{draft.doc.content.filter(n=>n.attrs?.level===1).map((n,i)=><p key={i}>{bookText(n)}</p>)}</details>
 <p>{bookText(draft.doc).slice(0,360)}</p>
 <button onClick={()=>setDraft(undefined)}>Cancel</button>
 <button onClick={()=>open(draft.title,draft.doc)}>{documentMode?'Open as new document':'Open as new book'}</button></dialog>}</>
}
