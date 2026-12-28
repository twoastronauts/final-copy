import type {EditorView} from 'prosemirror-view';
import {TextSelection} from 'prosemirror-state';
import React from 'react';
import type {BookSettings} from '../core/types';
import {bookEpub} from '../core/bookEpub';
export function BookDesk({section,view,book,words,patch,close,children}:{section:string;view:EditorView;book:BookSettings;words:number;patch:(s:Partial<BookSettings>)=>void;close:()=>void;children?:React.ReactNode}){
 const [error,setError]=React.useState('');
 const [board,setBoard]=React.useState('Characters');
 const [message,setMessage]=React.useState('');
 const threads=Array.isArray(book.comments)?book.comments.filter(c=>c&&typeof c.quote==='string'&&Array.isArray(c.messages)&&c.messages.every(m=>typeof m==='string')):[];
 const anchors=new Map<string,{from:number;to:number}>();
 if(threads.length)view.state.doc.descendants((n,pos)=>{
  if(n.isText)for(const mark of n.marks)if(mark.type.name==='comment'){
   const id=mark.attrs.id;
   anchors.set(id,{from:anchors.get(id)?.from??pos,to:pos+n.nodeSize});
  }
 });
 function comment(suggest:boolean){
  if(suggest&&!view.state.selection.$from.sameParent(view.state.selection.$to)){
   setError('Suggest changes inside one paragraph at a time.');return;
  }
  const {selection:{from,to},doc,schema,tr}=view.state;
  if(from===to||!message.trim())return;
  const id=crypto.randomUUID(),quote=doc.textBetween(from,to,' ');
  if(!quote)return;
  view.dispatch(tr.addMark(from,to,schema.marks.comment.create({id})));
  patch({content:view.state.doc.toJSON(),comments:[...threads,{id,quote,suggestion:suggest?message:undefined,messages:[message],resolved:false}]});
  setMessage('');
 }
 const cards=Array.isArray(book.cards)?book.cards.filter(c=>c&&typeof c.id==='string'):[];
 const target=Number(book.target)||0,remaining=Math.max(0,target-words);
 const now=new Date();
 const calendarDays=1+Math.round((Date.parse(book.deadline||'')-Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()))/86400000);
 const schedule=Array.isArray(book.writingDays)?book.writingDays:[0,1,2,3,4,5,6];
 const days=Math.floor(calendarDays/7)*schedule.length+Array.from({length:Math.max(0,calendarDays%7)},(_,i)=>(now.getDay()+i)%7).filter(day=>schedule.includes(day)).length;
 function epub(){
  try{
   const title=book.bookTitle?.trim(),author=book.byline?.trim();
   if(!title||!author)throw Error('Enter a book title and author.');
   const bytes=bookEpub(book,title,author);
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/epub+zip'}));
   a.download=title.replace(/[^a-z0-9 _-]/gi,'_')+'.epub';
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);setError('');
  }catch(e){setError((e as Error).message)}
 }
 return <aside className="book-desk">
 <button style={{float:'right'}} onClick={close}>Close</button>
 {error&&<p role="alert">{error}</p>}
 {(section==='export'||section==='all')&&<><strong>EPUB edition</strong>
 <label>Title<input value={book.bookTitle||''} onChange={e=>patch({bookTitle:e.target.value})}/></label>
 <label>Author<input value={book.byline||''} onChange={e=>patch({byline:e.target.value})}/></label>
 <button onClick={epub}>Save EPUB</button>{children}</>}
 {(section==='all'||section==='goal')&&<><h3>Writing goal</h3>
 <label>Target words<input type="number" min="0" value={target||''} onChange={e=>patch({target:+e.target.value})}/></label>
 <label>Deadline<input type="date" value={book.deadline||''} onChange={e=>patch({deadline:e.target.value})}/></label>
 <details><summary>Writing days</summary>
 {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((label,i)=><label key={label}><input style={{display:'inline',width:'auto'}} type="checkbox" checked={schedule.includes(i)} disabled={schedule.includes(i)&&schedule.length===1} onChange={()=>patch({writingDays:schedule.includes(i)?schedule.filter(day=>day!==i):[...schedule,i]})}/>{label}</label>)}</details>
 {target>0&&<><progress max={target} value={words}/><p>{!remaining?'Completed':!book.deadline?remaining+' words left':days>0?Math.ceil(remaining/days)+' words per day':calendarDays>0?'No scheduled days left':'Overdue'}</p></>}
 </>}
 {(section==='all'||section==='comments')&&<><h3>Comments</h3>
 <textarea placeholder="Select text and write a comment" value={message} onChange={e=>setMessage(e.target.value)}/>
 <button disabled={view.state.selection.empty||!message.trim()} onClick={()=>comment(false)}>Comment</button>
 <button disabled={view.state.selection.empty||!message.trim()} onClick={()=>comment(true)}>Suggest replacement</button>
 {threads.map(c=>{
  const range=anchors.get(c.id);
  const change=(values:Partial<typeof c>)=>patch({comments:threads.map(row=>row===c?{...c,...values}:row)});
  return <article key={c.id}>
   <button disabled={!range} onClick={()=>{if(range){view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc,range.from,range.to)).scrollIntoView());view.focus()}}}>{range?'Locate':'Detached'}</button>
   <i>{c.quote.slice(0,65)}</i>
   {c.suggestion&&!c.resolved&&<div>Proposed replacement
   <button disabled={!range||view.state.doc.textBetween(range.from,range.to,' ')!==c.quote} onClick={()=>{
    if(!range||!c.suggestion)return;
    const {tr,doc}=view.state;
    if(!doc.resolve(range.from).sameParent(doc.resolve(range.to)))return;
    tr.insertText(c.suggestion,range.from,range.to);
    view.dispatch(tr.scrollIntoView());
    patch({content:view.state.doc.toJSON(),comments:threads.map(row=>row===c?{...row,resolved:true}:row)});
   }}>Accept</button>
   <button onClick={()=>change({resolved:true})}>Reject</button></div>}
   {c.messages.map((m,i)=><p key={i}>{m}</p>)}
   <button onClick={()=>change({resolved:!c.resolved})}>{c.resolved?'Reopen':'Resolve'}</button>
   {!c.resolved&&<form onSubmit={e=>{e.preventDefault();const reply=e.currentTarget.querySelector('input')!;if(reply.value.trim()){change({messages:[...c.messages,reply.value]});reply.value=''}}}><input placeholder="Reply"/><button>Reply</button></form>}
  </article>
 })}
 </>}
 {section==='all'&&<><h3>Planning boards</h3>
 <select aria-label="Board" value={board} onChange={e=>setBoard(e.target.value)}>{['Characters','Locations','Research','Scenes'].map(name=><option key={name}>{name}</option>)}</select>
 <button onClick={()=>patch({cards:[{board,title:'',body:'',id:crypto.randomUUID()},...cards]})}>+ Card</button>
 {cards.filter(c=>c.board===board).map(c=>{
  const change=(values:Partial<typeof c>)=>patch({cards:cards.map(row=>row===c?{...c,...values}:row)});
  return <article key={c.id}><input placeholder="Card title" value={c.title} onChange={e=>change({title:e.target.value})}/>
  <textarea rows={5} placeholder="Notes" value={c.body} onChange={e=>change({body:e.target.value})}/>
  <button onClick={()=>patch({cards:[c,...cards.filter(row=>row!==c)]})}>Pin first</button>
  <button onClick={()=>{if(confirm('Delete this card?'))patch({cards:cards.filter(row=>row!==c)})}}>Delete</button></article>
 })}
 </>}
 </aside>
}
