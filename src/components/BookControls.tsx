import {useEffect,useRef,useState} from 'react';
import {TextSelection} from 'prosemirror-state';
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

export function BookPager({current,total,facing,go,words}:{current:number;total:number;facing:boolean;go:(page:number)=>void;words:number}){
 const first=facing?current-current%2:current;
 const next=first+(facing?2:1);
 return <nav className="book-pager" aria-label="Book navigation">
  <button aria-label="Previous" disabled={first<=1} onClick={()=>go(Math.max(1,first-(facing?2:1)))}><ChevronLeft size={15}/>Previous</button>
  <label>Page <input aria-label="Go to page" key={current} type="number" min={1} max={total} defaultValue={current}
   onFocus={e=>e.target.select()}
   onBlur={e=>{
    const n=e.target.valueAsNumber;
    const target=Number.isInteger(n)?Math.min(total,Math.max(1,n)):current;
    e.target.value=String(target);go(target);
   }}
   onKeyDown={e=>{
    if(e.key==='Escape')e.currentTarget.value=String(current);
    if(e.key==='Enter'||e.key==='Escape')e.currentTarget.blur();
   }}/> of {total.toLocaleString()}</label>
  <button aria-label="Next" disabled={next>total} onClick={()=>go(next)}>Next<ChevronRight size={15}/></button>
  <span>{words.toLocaleString()} {words===1?'word':'words'}</span>
 </nav>;
}

export function BookFind({view,close}:{view:EditorView;close:()=>void}){
 const input=useRef<HTMLInputElement>(null);
 const [query,setQuery]=useState(()=>view.state.doc.textBetween(view.state.selection.from,view.state.selection.to,' ').slice(0,120));
 const [result,setResult]=useState('');
 function find(term:string,step:number){
  view.setProps({decorations:undefined});
  if(!term){setResult('');return}
  const pattern=new RegExp(term.replace(/[.*+?^$()|[\]\\]/g,'\\$&'),'giu');
  const {doc,selection}=view.state;
  const matches:{from:number;to:number}[]=[];
  doc.forEach((node,pos)=>{
   if(!node.isTextblock)return;
   const text=node.textBetween(0,node.content.size,'','\n');
   for(const match of text.matchAll(pattern)){
    const from=pos+1+match.index!;
    matches.push({from,to:from+match[0].length});
   }
  });
  if(!matches.length){setResult('No matches');return}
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
  <input ref={input} aria-label="Find in book" placeholder="Find in book" value={query}
   onChange={e=>{setQuery(e.target.value);find(e.target.value,0)}}
   onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();find(query,e.shiftKey?-1:1)}}}/>
  <span aria-live="polite">{result}</span>
  <button aria-label="Previous match" disabled={!query} onClick={()=>find(query,-1)}><ArrowUp size={15}/></button>
  <button aria-label="Next match" disabled={!query} onClick={()=>find(query,1)}><ArrowDown size={15}/></button>
  <button aria-label="Close search" onClick={dismiss}><X size={15}/></button>
 </div>;
}
