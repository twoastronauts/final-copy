import type {Node} from 'prosemirror-model';
import {Plugin,TextSelection,type Transaction} from 'prosemirror-state';
import {Decoration,DecorationSet,type EditorView} from 'prosemirror-view';
import {isHistoryTransaction} from 'prosemirror-history';
import {asMatter,type Matter} from './bookContents';

export interface OutlineRow {
 label:string;
 level:1|2;
 from:number;
 to:number;
 section:Matter|null;
 id:string;
 words:number;
 /** One-based body chapter, also carried by its subheadings. Zero for matter. */
 number:number;
 implicit?:boolean;
}

// ProseMirror reuses untouched blocks. Do not rescan every word on each keypress.
const counts=new WeakMap<Node,number>();
function blockWords(node:Node){
 const cached=counts.get(node);
 if(cached!==undefined)return cached;
 const count=node.textBetween(0,node.content.size,' ',' ').match(/\S+/g)?.length??0;
 counts.set(node,count);
 return count;
}

const outlines=new WeakMap<Node,OutlineRow[]>();
/** Top-level paragraph positions are ProseMirror offsets, never character indexes. */
export function bookOutline(doc:Node){
 const cached=outlines.get(doc);
 if(cached)return cached;
 const rows:OutlineRow[]=[];
 let chapter:OutlineRow,number=0;
 doc.forEach((n,from)=>{
  const heading=n.type.name==='heading';
  if(!from&&(!heading||n.attrs.level===2)){
   chapter={label:'Chapter 1',level:1,from:0,to:doc.content.size,section:null,id:'opening',implicit:true,words:0,number:++number};
   rows.push(chapter);
  }
  if(heading){
   const level=n.attrs.level===2?2:1;
   const section=level===1?asMatter(n.attrs.section):chapter.section;
   if(level===1&&!section)number++;
   const id=typeof n.attrs.chapterId==='string'&&n.attrs.chapterId?n.attrs.chapterId:'legacy-'+from;
   const label=n.textBetween(0,n.content.size,' ',' ').trim()||'Untitled';
   const row:OutlineRow={label,level,from,to:doc.content.size,section,id,words:0,number:section?0:number};
   rows.push(row);
   if(level===1)chapter=row;
  }
  const words=blockWords(n);
  chapter.words+=words;
  const last=rows[rows.length-1];
  if(last.level===2)last.words+=words;
 });
 let next=doc.content.size;
 for(let i=rows.length-1;i>=0;i--){
  const r=rows[i];r.to=r.level===1?next:rows[i+1]?.from??next;
  if(r.level===1)next=r.from;
 }
 outlines.set(doc,rows);
 return rows;
}

/** Move a complete chapter, including its subheads and artwork, in one transaction.
 * Materialize an implicit opening before calling this if it changes position. */
export function moveChapter(tr:Transaction,from:number,to:number){
 const list=bookOutline(tr.doc).filter(r=>r.level===1&&!r.section);
 const row=list[from],other=list[to];
 if(!row||!other||from===to||row.implicit||other.implicit)return tr;
 const length=row.to-row.from;
 const target=to<from?other.from:other.to-length;
 const fragment=tr.doc.slice(row.from,row.to).content;
 const {anchor,head}=tr.selection;
 const inside=(pos:number)=>pos>row.from&&pos<row.to;
 tr.delete(row.from,row.to).insert(target,fragment);
 if(inside(anchor)&&inside(head)&&tr.doc.resolve(target+anchor-row.from).parent.inlineContent&&
  tr.doc.resolve(target+head-row.from).parent.inlineContent){
  return tr.setSelection(TextSelection.create(tr.doc,target+anchor-row.from,target+head-row.from));
 }
 return tr.setSelection(TextSelection.near(tr.doc.resolve(target+1)));
}

export function jumpToHeading(view:EditorView,pos:number){
 const {doc,tr}=view.state;
 const heading=doc.nodeAt(pos);
 const target=heading?.isTextblock?pos+1:pos;
 view.dispatch(tr.setSelection(TextSelection.near(doc.resolve(target))).scrollIntoView());
 view.focus();
}

function tocWidget(view:EditorView){
 const links=document.createElement('nav');
 links.className='book-generated-contents';
 links.setAttribute('aria-label','Chapter links');
 for(const [i,item] of bookOutline(view.state.doc).entries()){
  if(item.section)continue;
  const link=document.createElement('button');
  link.type='button';
  link.className=item.level===1?'toc-main':'toc-sub';
  link.textContent=item.label;
  link.title='Go to '+item.label;
  link.onmousedown=e=>e.preventDefault();
  // Positions shift during edits. Reuse the widget and resolve the live position on click.
  link.onclick=()=>jumpToHeading(view,bookOutline(view.state.doc)[i].from);
  links.appendChild(link);
 }
 return links;
}

function outlineDecorations(doc:Node){
 const decorations:Decoration[]=[];
 const rows=bookOutline(doc);
 for(const row of rows){
  if(!row.section||row.level!==1)continue;
  const end=row.from+doc.nodeAt(row.from)!.nodeSize;
  decorations.push(Decoration.node(row.from,end,{class:'book-matter'}));
  if(row.section!=='contents')continue;
  // These links are view-only. Copy, word count, undo and save must see just the manuscript.
  const key=JSON.stringify(rows.map(r=>[r.label,r.level,r.section]));
  decorations.push(Decoration.widget(end,tocWidget,{side:-1,key,stopEvent:()=>true}));
 }
 return DecorationSet.create(doc,decorations);
}

export function bookContentsPlugin(){
 return new Plugin<DecorationSet>({
  state:{
   init:(_,state)=>outlineDecorations(state.doc),
   apply:(tr,previous)=>tr.docChanged?outlineDecorations(tr.doc):previous
  },
  props:{decorations(state){return this.getState(state)}},
  appendTransaction(transactions,_,state){
   // Old manuscripts stay clean on open. Only assign missing IDs after a real edit.
   if(!transactions.some(t=>t.docChanged&&!isHistoryTransaction(t)&&t.getMeta('addToHistory')!==false))return null;
   const seen=new Set<string>(),sections=new Set<Matter>();
   const tr=state.tr;
   state.doc.forEach((node,from)=>{
    if(node.type.name!=='heading'||!Object.hasOwn(node.attrs,'chapterId'))return;
    let id=node.attrs.chapterId;
    if(typeof id!=='string'||!id||seen.has(id)){
     id=crypto.randomUUID();
     tr.setNodeAttribute(from,'chapterId',id);
    }
    seen.add(id);
    const section=asMatter(node.attrs.section);
    if(!section)return;
    if(sections.has(section)||node.attrs.level===2)tr.setNodeAttribute(from,'section',null);
    else sections.add(section);
   });
   return tr.docChanged?tr.setMeta('addToHistory',false):null;
  }
 });
}
