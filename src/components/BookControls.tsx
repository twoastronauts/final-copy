import {useEffect,useRef,useState} from 'react';
import {TextSelection} from 'prosemirror-state';
import {closeHistory} from 'prosemirror-history';
import {Decoration,DecorationSet,type EditorView} from 'prosemirror-view';
import {ArrowDown,ArrowUp,ChevronLeft,ChevronRight,Search,X} from 'lucide-react';

export function NumericField({value,onCommit,...props}:Omit<React.InputHTMLAttributes<HTMLInputElement>,'value'|'onChange'> & {value:number;onCommit:(value:number)=>void}){
 const [draft,setDraft]=useState<string|null>(null);
 return <input type="number" {...props} value={draft??value}
  onChange={e=>{
   const field=e.currentTarget;
   setDraft(field.value);
   if(Number.isFinite(field.valueAsNumber)&&!field.validity.rangeUnderflow&&!field.validity.rangeOverflow)
    onCommit(field.valueAsNumber);
  }}
  onBlur={()=>setDraft(null)}
  onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>;
}

export function BookPager({current,total,front,pages,facing,go,words,label='Book navigation'}:{label?:string;current:number;total:number;front:number;pages:number;facing:boolean;go:(page:number)=>void;words:number}){
 const first=facing?current-current%2:current;
 const next=first+(facing?2:1);
 const folio=current-front;
 const cover=folio<1?'Front cover':folio>pages?'Back cover':'';
 return <nav className="book-pager" aria-label={label}>
  <button aria-label="Previous" disabled={first<=1} onClick={()=>go(Math.max(1,first-(facing?2:1)))}><ChevronLeft size={15}/>Previous</button>
  <label>{cover||'Page'} <input aria-label="Go to page" key={current+'-'+front} type="number" min={1} max={pages} defaultValue={cover?'':folio} placeholder={cover?'Go to':undefined}
   onFocus={e=>e.target.select()}
   onBlur={e=>{
    const n=e.target.valueAsNumber;
    if(!Number.isInteger(n)){e.target.value=cover?'':String(folio);return}
    const target=Math.min(pages,Math.max(1,n));
    e.target.value=String(target);go(target+front);
   }}
   onKeyDown={e=>{
    if(e.key==='Escape')e.currentTarget.value=cover?'':String(folio);
    if(e.key==='Enter'||e.key==='Escape')e.currentTarget.blur();
   }}/> of {pages.toLocaleString()}</label>
  <button aria-label="Next" disabled={next>total} onClick={()=>go(next)}>Next<ChevronRight size={15}/></button>
  <span>{words.toLocaleString()} {words===1?'word':'words'}</span>
 </nav>;
}

export function BookFind({view,close,replaceOpen,setReplaceOpen,label='Find in book'}:{label?:string;view:EditorView;close:()=>void;replaceOpen:boolean;setReplaceOpen:(show:boolean)=>void}){
 const input=useRef<HTMLInputElement>(null);
 const [query,setQuery]=useState(()=>view.state.doc.textBetween(view.state.selection.from,view.state.selection.to,' ').slice(0,120));
 const [result,setResult]=useState('');
 const [replacement,setReplacement]=useState('');
 function occurrences(term:string){
  if(!term)return [];
  const pattern=new RegExp(term.replace(/[.*+?^$()|[\]\\]/g,'\\$&'),'giu');
  const {doc}=view.state;
  const matches:{from:number;to:number}[]=[];
  doc.forEach((node,pos)=>{
   if(!node.isTextblock)return;
   const text=node.textBetween(0,node.content.size,'','\n');
   for(const match of text.matchAll(pattern)){
    const from=pos+1+match.index!;
    matches.push({from,to:from+match[0].length});
   }
  });
  return matches;
 }
 function replace(all:boolean){
  if(!view.editable||!query)return;
  const matches=occurrences(query);
  const {from,to}=view.state.selection;
  const edits=all?matches:matches.filter(m=>m.from===from&&m.to===to);
  if(!edits.length){find(query,0);return}
  const tr=closeHistory(view.state.tr);
  for(const m of edits.reverse())tr.insertText(replacement,m.from,m.to);
  view.setProps({decorations:undefined});
  view.dispatch(tr);
  view.dispatch(closeHistory(view.state.tr));
  if(all)setResult('Replaced '+edits.length);
  else find(query,0);
 }
 function find(term:string,step:number){
  view.setProps({decorations:undefined});
  const {doc,selection}=view.state;
  const matches=occurrences(term);
  if(!matches.length){setResult(term?'No matches':'');return}
  let i=matches.findIndex(m=>m.from>=selection.from);
  if(i<0)i=step<0?matches.length:0;
  else if(step===1&&matches[i].from===selection.from)i++;
  if(step<0)i--;
  i=(i+matches.length)%matches.length;
  const match=matches[i];
  view.dispatch(view.state.tr.setSelection(TextSelection.create(doc,match.from,match.to)).scrollIntoView());
  const original=doc;
  view.setProps({decorations:state=>state.doc===original&&state.selection.from===match.from&&state.selection.to===match.to?
   DecorationSet.create(original,[Decoration.inline(match.from,match.to,{class:'book-match'})]):null});
  setResult((i+1)+' of '+matches.length);
 }
 useEffect(()=>{input.current?.select();find(query,0);return()=>{if(!view.isDestroyed)view.setProps({decorations:undefined})}},[]);
 function dismiss(){close();view.focus()}
 return <div className="book-find" role="search" onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();dismiss()}}}>
  <Search size={15}/>
  <input ref={input} aria-label={label} placeholder={label} value={query}
   onChange={e=>{setQuery(e.target.value);find(e.target.value,0)}}
   onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();find(query,e.shiftKey?-1:1)}}}/>
  <span aria-live="polite">{result}</span>
  <button aria-label="Previous match" disabled={!query} onClick={()=>find(query,-1)}><ArrowUp size={15}/></button>
  <button aria-label="Next match" disabled={!query} onClick={()=>find(query,1)}><ArrowDown size={15}/></button>
  <button aria-expanded={replaceOpen} title="Find and replace (Ctrl+H)" onClick={()=>setReplaceOpen(!replaceOpen)}>Replace</button>
  <button aria-label="Close search" onClick={dismiss}><X size={15}/></button>
  {replaceOpen&&<div className="book-replace">
   <input aria-label="Replace with" placeholder="Replace with" value={replacement} onChange={e=>setReplacement(e.target.value)}
    onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();replace(false)}}}/>
   <button disabled={!query} onClick={()=>replace(false)}>Replace one</button>
   <button disabled={!query} onClick={()=>replace(true)}>Replace all</button>
  </div>}
 </div>;
}
