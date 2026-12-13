// SPDX-License-Identifier: GPL-3.0-only
import React,{useEffect,useRef,useState} from 'react';
import {Schema,type Node as PMNode} from 'prosemirror-model';
import {EditorState} from 'prosemirror-state';
import {EditorView} from 'prosemirror-view';
import {baseKeymap,toggleMark} from 'prosemirror-commands';
import {history,undo,redo} from 'prosemirror-history';
import {keymap} from 'prosemirror-keymap';
import {AlignCenter,AlignLeft,AlignRight,Bold,Italic,Underline,Undo2,Redo2} from 'lucide-react';
import type {ScreenplayDocument,TitleRow,TitleRun} from '../core/types';
import {watermarkHtml,fonts,family,points,rowsFor} from '../core/printDesign';
import './print.css';

const schema=new Schema({
 nodes:{doc:{content:'paragraph+'},paragraph:{content:'text*',attrs:{align:{default:'Center'}},toDOM:n=>['p',{style:'text-align:'+n.attrs.align.toLowerCase()},0]},text:{}},
 marks:{
  bold:{toDOM:()=>['strong',0]},italic:{toDOM:()=>['em',0]},underline:{toDOM:()=>['u',0]},
  font:{attrs:{value:{}},toDOM:m=>['span',{style:'font-family:"'+family(m.attrs.value)+'",monospace'},0]},
  size:{attrs:{value:{}},toDOM:m=>['span',{style:'font-size:'+points(m.attrs.value)+'pt'},0]}
 }
});
function initial(rows:TitleRow[]){
 return schema.nodes.doc.create(null,rows.map(row=>schema.nodes.paragraph.create({align:row.align},
  row.runs.filter(r=>r.text).map(r=>schema.text(r.text,Object.keys(schema.marks).flatMap(k=>{
   const value=r[k as keyof TitleRun];return value?[schema.mark(k,{value})]:[];
  }))))));
}
function read(doc:PMNode){
 const rows:TitleRow[]=[];
 doc.forEach(p=>{
  const runs:TitleRun[]=[];
  p.forEach(n=>{
   const run:TitleRun={text:n.text||''};
   n.marks.forEach(m=>Object.assign(run,{[m.type.name]:m.attrs.value??true}));
   runs.push(run);
  });
  rows.push({align:p.attrs.align,runs});
 });
 return rows;
}
export function template(title:string){
 const rows:TitleRow[]=Array.from({length:47},()=>({align:'Center',runs:[]}));
 rows[12].runs=[{text:title==='Untitled Screenplay'?'SCREENPLAY TITLE':title,bold:true,size:24}];
 rows[17].runs=[{text:'Written by'}];
 rows[19].runs=[{text:'Your name'}];
 rows[45]={align:'Left',runs:[{text:'Contact information'}]};
 rows[46]={align:'Left',runs:[{text:'Email or phone'}]};
 return rows;
}
export type DesignProps={doc:ScreenplayDocument;close:()=>void;apply:(change:(d:ScreenplayDocument)=>void)=>void};
export function TitleEditor({doc,apply,zoom}:{doc:ScreenplayDocument;apply:DesignProps['apply'];zoom:number}){
 const host=useRef<HTMLDivElement>(null),view=useRef<EditorView|null>(null);
 const [,refresh]=useState(0),[overflow,setOverflow]=useState(false);
 const change=useRef(apply);change.current=apply;

 const width=doc.settings.paper==='Letter'?612:595.28,height=doc.settings.paper==='Letter'?792:841.89;
 useEffect(()=>{
  const rows=rowsFor(doc);
  const node=initial(rows.length?rows:[{align:'Center',runs:[]}]);
  const shortcuts:Record<string,any>={'Mod-z':undo,'Mod-y':redo,'Mod-Shift-z':redo};
  for(const k of ['bold','italic','underline'])shortcuts['Mod-'+k[0]]=toggleMark(schema.marks[k]);
  const v=new EditorView(host.current!,{
   state:EditorState.create({doc:node,plugins:[history(),keymap(shortcuts),keymap(baseKeymap)]}),
   attributes:{'aria-label':'Title page text',role:'textbox',tabindex:'0'},
   dispatchTransaction(this:EditorView,tr){
    this.updateState(this.state.apply(tr));refresh(n=>n+1);
    if(tr.docChanged){
     const rows=read(this.state.doc);
     const text=rows.map(r=>r.runs.map(t=>t.text).join('')).join('\n');
     change.current(d=>{
      const first=text.split('\n').find(l=>l.trim())?.trim();
      const old=d.titlePage.split('\n').find(l=>l.trim())?.trim();
      if(first&&(d.title===old||old==='SCREENPLAY TITLE'||!old))d.title=first;
      d.titleRows=rows;d.titlePage=text;
     });
    }
   },
   handlePaste(v,event){
    const text=event.clipboardData?.getData('text/plain');if(!text)return false;
    const tr=v.state.tr.deleteSelection();
    text.split(/\r\n?|\n/).forEach((line,i)=>{if(i)tr.split(tr.selection.from);if(line)tr.insertText(line)});
    v.dispatch(tr.scrollIntoView());return true;
   }
  });
  view.current=v;
  refresh(n=>n+1);
  const measure=()=>setOverflow(v.dom.offsetHeight>Math.round((height-144)*4/3)+1);
  const observer=new ResizeObserver(measure);observer.observe(v.dom);measure();
  return ()=>{observer.disconnect();v.destroy();view.current=null};
 },[doc.id,height]);
 useEffect(()=>{
  const v=view.current;if(!v)return;
  const rows=rowsFor(doc);
  const target=initial(rows.length?rows:[{align:'Center',runs:[]}]);
  if(!target.eq(v.state.doc))v.updateState(EditorState.create({doc:target,plugins:v.state.plugins}));
 },[doc.titleRows,doc.titlePage]);
 const v=view.current,sel=v?.state.selection;
 const active=v&&sel?(v.state.storedMarks||sel.$from.marks()):[];
 const value=(k:string)=>active.find(m=>m.type.name===k)?.attrs.value;
 function format(k:string,val:string|number){
  if(!v||!sel)return;
  const tr=v.state.tr,m=schema.mark(k,{value:val});
  if(sel.empty)tr.addStoredMark(m);else tr.addMark(sel.from,sel.to,m);
  v.dispatch(tr);v.focus();
 }
 function align(a:string){
  if(!v||!sel)return;
  const tr=v.state.tr;
  tr.doc.nodesBetween(sel.from,sel.to,(n,pos)=>{if(n.isTextblock)tr.setNodeMarkup(pos,undefined,{align:a})});
  v.dispatch(tr);v.focus();
 }
 const mark=doc.settings.watermarkTitle?watermarkHtml(doc.settings,width,height):'';
 return <div className="cover-design" style={{width:width*zoom/75}}>
  <div className="design-tools">
   <select aria-label="Title font" value={value('font')||'Courier Prime'} onChange={e=>format('font',e.target.value)}>{fonts.map(f=><option key={f}>{f}</option>)}</select>
   <select aria-label="Title font size" value={value('size')||12} onChange={e=>format('size',+e.target.value)}>{[8,9,10,11,12,14,16,18,20,22,24,26,28,30,32,36,42,48,54,60,72,96].map(n=><option key={n} value={n}>{n} pt</option>)}</select>
   {([['bold',Bold],['italic',Italic],['underline',Underline]] as const).map(([k,Icon])=><button key={k} title={k} aria-pressed={active.some(m=>m.type.name===k)} onMouseDown={e=>e.preventDefault()} onClick={()=>{if(v){toggleMark(schema.marks[k])(v.state,v.dispatch);v.focus()}}}><Icon size={15}/></button>)}
   {([['Left',AlignLeft],['Center',AlignCenter],['Right',AlignRight]] as const).map(([a,Icon])=><button key={a} title={'Align '+a} aria-pressed={sel?.$from.parent.attrs.align===a} onClick={()=>align(a)}><Icon size={15}/></button>)}
   <button title="Undo" onClick={()=>{if(v){undo(v.state,v.dispatch);v.focus()}}}><Undo2 size={15}/></button>
   <button title="Redo" onClick={()=>{if(v){redo(v.state,v.dispatch);v.focus()}}}><Redo2 size={15}/></button>
   <button onClick={()=>{if(v){v.dispatch(v.state.tr.delete(0,v.state.doc.content.size));v.focus()}}}>Clear page</button>
   {overflow&&<strong role="alert">Text beyond one sheet will be clipped in print.</strong>}
  </div>
  <div className="cover-paper" style={{width:width+'pt',minHeight:height+'pt',zoom:zoom/100}} onClick={e=>{if(e.target===e.currentTarget)view.current?.focus()}}>
   {mark&&<div className="sheet-mark" dangerouslySetInnerHTML={{__html:mark}}/>}
   <div ref={host}/>
  </div>
 </div>
}
