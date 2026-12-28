import React from 'react';
import type {EditorView} from 'prosemirror-view';
import {TextSelection,type Transaction} from 'prosemirror-state';
import {closeHistory} from 'prosemirror-history';
import {ArrowDown,ArrowUp,ArrowDownUp,GripVertical,ListTree,Pencil,Plus,Scissors,Search,Trash2,X} from 'lucide-react';
import {bookOutline,jumpToHeading,moveChapter,type OutlineRow} from '../core/bookOutline';
import {frontMatter,backMatter,matterLabels,type Matter} from '../core/bookContents';
import type {BookNode} from '../core/types';
import './bookOutline.css';

const order:readonly Matter[]=[...frontMatter,...backMatter];
type Props={words:number;view:EditorView;proof:(content:BookNode)=>void;documentMode?:boolean};
const wordLabel=(words:number)=>words.toLocaleString()+(words===1?' word':' words');
function readingTime(words:number){
 const minutes=Math.ceil(words/250);
 if(!minutes)return '';
 return minutes<60?minutes+' min':Math.floor(minutes/60)+' hr'+(minutes%60?' '+minutes%60+' min':'');
}

export function BookOutline({words,view:v,proof,documentMode=false}:Props){
 const [picked,setPicked]=React.useState<number[]>([]);
 const [removing,removePrompt]=React.useState<OutlineRow|null>(null);
 const [destination,setDestination]=React.useState<number|null>(null);
 const [query,setQuery]=React.useState('');
 const [dragOver,setDragOver]=React.useState<number|null>(null);
 const nav=React.useRef<HTMLDivElement>(null);
 const search=React.useRef<HTMLInputElement>(null);
 const bodyGroup=React.useRef<HTMLDetailsElement>(null);
 const unit=documentMode?'Section':'Chapter';
 const {doc,selection}=v.state;
 const {heading,paragraph}=doc.type.schema.nodes;
 const rows=React.useMemo(()=>bookOutline(doc).map(r=>r.implicit&&documentMode?{...r,label:'Section 1'}:r),[doc,documentMode]);
 const chapters=rows.filter(r=>r.level===1);
 const body=chapters.filter(r=>!r.section);
 const active=rows.filter(r=>r.from<=selection.head).at(-1);
 const current=chapters.filter(r=>r.from<=selection.head).at(-1);
 const index=current?body.indexOf(current):-1;
 const canSplit=index>=0&&selection.empty&&selection.$head.parent.type.name==='paragraph';
 const intro=chapters[0]?.implicit;
 const needle=query.trim().toLocaleLowerCase();
 const matches=needle?rows.filter(r=>r.label.toLocaleLowerCase().includes(needle)
   ||(r.level===1&&r.number>0&&('#'+r.number===needle||String(r.number)===needle))):[];

 React.useEffect(()=>{setPicked(old=>old.length?[]:old)},[doc]);
 React.useEffect(()=>{removePrompt(null);setDestination(null)},[current]);
 React.useLayoutEffect(()=>{
  if(needle){if(nav.current)nav.current.scrollTop=0;return}
  const el=nav.current?.querySelector<HTMLElement>('[aria-current="true"]');
  if(!el||!nav.current)return;
  const group=el.closest('details');
  if(group)group.open=true;
  const bounds=nav.current.getBoundingClientRect(),rect=el.getBoundingClientRect();
  if(rect.top<bounds.top||rect.bottom>bounds.bottom)nav.current.scrollTop+=rect.top-bounds.top-bounds.height/2;
 },[active?.id,index,needle]);

 function commit(tr:Transaction){
  setQuery('');
  v.dispatch(tr.scrollIntoView());
  v.focus();
 }
 function titleNode(label:string,section:Matter|null=null,pageBreak=true){
  return heading.create({level:1,section,chapterId:crypto.randomUUID(),pageBreak},doc.type.schema.text(label));
 }
 function rename(){
  if(!current||!v.editable)return;
  const tr=closeHistory(v.state.tr);
  if(current.implicit)tr.insert(0,titleNode(current.label,null,false));
  const start=current.from+1;
  commit(tr.setSelection(TextSelection.create(tr.doc,start,start+tr.doc.nodeAt(current.from)!.content.size)));
 }
 function move(from:number,to:number){
  if(!v.editable||!body[from]||!body[to]||from===to)return;
  const tr=closeHistory(v.state.tr);
  // Give an unheaded opening a real boundary before moving it out of first position.
  if(intro&&(from===0||to===0))tr.insert(0,titleNode(unit+' 1',null,!documentMode));
  commit(moveChapter(tr,from,to));
 }
 function add(split=false){
  if(!v.editable||(split&&!canSplit))return;
  if(bodyGroup.current)bodyGroup.current.open=true;
  const tr=closeHistory(v.state.tr);
  let pos=body[index]?.to??body.at(-1)?.to??chapters.find(r=>r.section&&order.indexOf(r.section)>=frontMatter.length)?.from??doc.content.size;
  if(split){tr.split(selection.head);pos=selection.head+1}
  let number=body.length+1;
  while(body.some(r=>r.label===unit+' '+number))number++;
  const title=titleNode(unit+' '+number,null,!documentMode);
  tr.insert(pos,split?[title]:[title,paragraph.create()]);
  commit(tr.setSelection(TextSelection.create(tr.doc,pos+1,pos+title.nodeSize-1)));
 }
 function addMatter(role:Matter){
  if(!v.editable)return;
  const tr=closeHistory(v.state.tr);
  const front=order.indexOf(role)<frontMatter.length;
  if(front&&intro)tr.insert(0,titleNode('Chapter 1'));
  const following=chapters.find(r=>r.section?order.indexOf(r.section)>order.indexOf(role):front);
  const pos=following?.from??doc.content.size;
  if(following&&!following.implicit&&doc.nodeAt(pos)?.attrs.pageBreak!==true){
   tr.setNodeAttribute(pos,'pageBreak',true);
  }
  const title=titleNode(matterLabels[role],role,pos>0);
  tr.insert(pos,role==='contents'?[title]:[title,paragraph.create()]);
  commit(tr.setSelection(TextSelection.create(tr.doc,role==='contents'?pos+1:pos+title.nodeSize+1)));
 }
 function remove(){
  if(!removing||!chapters.includes(removing)||!v.editable)return;
  const {from,to,section}=removing;
  const tr=closeHistory(v.state.tr);
  if(!section&&body.length===1){
   tr.replaceWith(from,to,chapters.length===1?[paragraph.create()]:[titleNode(unit+' 1',null,from>0&&!documentMode),paragraph.create()]);
  }else tr.delete(from,to);
  if(from===0&&tr.doc.firstChild?.attrs.pageBreak)tr.setNodeAttribute(0,'pageBreak',false);
  removePrompt(null);
  commit(tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(from,tr.doc.content.size)))));
 }
 function matter(role:Matter){
  const existing=chapters.find(r=>r.section===role);
  const label=existing?.label||matterLabels[role];
  return <button key={role} disabled={!existing&&!v.editable} className="matter-row"
   aria-current={!!existing&&current===existing}
   title={existing?'Go to '+label:'Add '+label}
   onClick={()=>existing?jumpToHeading(v,existing.from):addMatter(role)}>
   {role==='contents'&&<ListTree size={14} aria-hidden/>}
   <span className="chapter-label">{label}</span>
   {!existing&&<Plus size={13} aria-hidden/>}
  </button>;
 }
 function jump(row:OutlineRow){
  setQuery('');
  jumpToHeading(v,row.from);
 }
 function link(r:OutlineRow){
  const n=r.level===1?r.number-1:-1;
  const draggable=n>=0&&v.editable&&!needle;
  return <button key={r.id} className={'outline-level-'+r.level} aria-current={active===r} draggable={draggable}
   data-drop={draggable&&dragOver===n} title={r.label+' · '+wordLabel(r.words)+(r.words?' · '+readingTime(r.words)+' read':'')}
   onDragStart={e=>{e.dataTransfer.setData('application/x-chapter',String(n));e.dataTransfer.effectAllowed='move'}}
   onDragEnd={()=>setDragOver(null)}
   onDragOver={e=>{if(draggable&&e.dataTransfer.types.includes('application/x-chapter')){e.preventDefault();setDragOver(n)}}}
   onDragLeave={()=>setDragOver(null)}
   onDrop={e=>{if(!draggable)return;e.preventDefault();setDragOver(null);move(parseInt(e.dataTransfer.getData('application/x-chapter')),n)}}
   onClick={()=>jump(r)}>
   {r.number>0&&(n>=0||needle)&&<small aria-hidden>{r.number}</small>}
   <span className="chapter-label">{r.label}</span>
   {n>=0&&<span className="row-words" aria-hidden>{r.words.toLocaleString()}{draggable&&<GripVertical size={14}/>}</span>}
  </button>;
 }
 function keyboard(e:React.KeyboardEvent){
  if(e.nativeEvent.isComposing)return;
  if(e.key==='Escape'){
   e.preventDefault();
   setQuery('');removePrompt(null);setDestination(null);
   v.focus();
   return;
  }
  if(e.target===search.current&&e.key==='Enter'){
   e.preventDefault();
   if(matches[0])jump(matches[0]);
   return;
  }
  if(!needle||!nav.current||!['ArrowUp','ArrowDown'].includes(e.key))return;
  const buttons=Array.from(nav.current.querySelectorAll<HTMLButtonElement>('button'));
  const i=buttons.indexOf(e.target as HTMLButtonElement);
  if(i<0&&e.target!==search.current)return;
  e.preventDefault();
  if(e.key==='ArrowUp'&&i<=0)search.current?.focus();
  else buttons[i+(e.key==='ArrowDown'?1:-1)]?.focus();
 }
 const showMatter=(roles:readonly Matter[])=>!documentMode||chapters.some(r=>r.section&&roles.includes(r.section));
 const sectionLabel=index>=0?unit+' '+(index+1)+' of '+body.length:current?.label;
 return <nav className="book-outline studio-outline" aria-label={documentMode?'Document outline':'Manuscript outline'} onKeyDown={keyboard}>
  <strong>{documentMode?'Outline':'Manuscript'} {v.editable&&<button title={'Add '+unit.toLowerCase()} aria-label={'+ '+unit} onClick={()=>add()}><Plus size={16} aria-hidden/></button>}</strong>
  <div className="outline-search">
   <Search size={14} aria-hidden/>
   <input ref={search} aria-label="Filter outline" placeholder="Title or number" value={query} onChange={e=>setQuery(e.target.value)}/>
   {query&&<button aria-label="Clear filter" onClick={()=>{setQuery('');search.current?.focus()}}><X size={14}/></button>}
  </div>
  <div className="outline-list" ref={nav}>
   {needle?<div className="outline-results">
    <div role="status">{matches.length?matches.length+(matches.length===1?' result':' results'):'No matching headings'}</div>
    {matches.map(link)}
   </div>:<>
    {showMatter(frontMatter)&&<details open><summary>Front matter</summary>{frontMatter.map(matter)}</details>}
    <details open ref={bodyGroup}><summary>{documentMode?'Sections':'Body'} <small>{body.length}</small></summary>
     {rows.filter(r=>!r.section).map(link)}
    </details>
    {showMatter(backMatter)&&<details><summary>Back matter</summary>{backMatter.map(matter)}</details>}
   </>}
  </div>
  {current&&<div className="chapter-context" title={current.label+' · '+wordLabel(current.words)}>
   <b>{sectionLabel}</b>
   <div>{wordLabel(current.words)}{current.words>0&&' · '+readingTime(current.words)+' read'}</div>
  </div>}
  {v.editable&&<div className="chapter-tools">
   {removing?<div role="group" aria-label="Confirm removal" className="remove-confirm">
    <p>Remove “{removing.label}” and all its text?</p>
    <button onClick={()=>removePrompt(null)}>Cancel</button>
    <button onClick={remove}>Remove</button>
   </div>:destination!==null?<div className="remove-confirm">
    <label>Move to position
     <select autoFocus value={destination} onChange={e=>setDestination(Number(e.target.value))}>
      {body.map((r,i)=><option key={r.id} value={i}>{i+1} · {r.label}</option>)}
     </select>
    </label>
    <button onClick={()=>setDestination(null)}>Cancel</button>
    <button disabled={destination===index} onClick={()=>move(index,destination)}>Move</button>
   </div>:<>
    <button title="Rename section" aria-label="Rename section" disabled={!current} onClick={rename}><Pencil size={14}/></button>
    <button title="Split at the caret" aria-label="Split here" disabled={!canSplit} onClick={()=>add(true)}><Scissors size={14}/></button>
    <button title="Move up" aria-label="Move up" disabled={index<1} onClick={()=>move(index,index-1)}><ArrowUp size={15}/></button>
    <button title="Move down" aria-label="Move down" disabled={index<0||index>=body.length-1} onClick={()=>move(index,index+1)}><ArrowDown size={15}/></button>
    <button title="Move to position" aria-label="Move to position" disabled={index<0||body.length<2} onClick={()=>setDestination(index)}><ArrowDownUp size={15}/></button>
    <button title="Remove section" aria-label="Remove section" disabled={!current} onClick={()=>removePrompt(current??null)}><Trash2 size={14}/></button>
   </>}
  </div>}
  <details className="proof-chapters"><summary>Reader proof{picked.length>0&&<small>{picked.length}</small>}</summary>
   <div className="proof-picks">
    {chapters.map((r,i)=><label key={r.id}><input type="checkbox" checked={picked.includes(i)} onChange={()=>setPicked(picked.includes(i)?picked.filter(n=>n!==i):[...picked,i])}/>{r.label}</label>)}
   </div>
   <button disabled={!picked.length} onClick={()=>proof({type:'doc',content:chapters.flatMap((r,i)=>picked.includes(i)?doc.slice(r.from,r.to).content.toJSON()||[]:[])})}>Selected {documentMode?'sections':'chapters'} PDF</button>
  </details>
  <footer title="Estimated reading time at 250 words per minute">{wordLabel(words)}{words>0&&' · '+readingTime(words)}</footer>
 </nav>
}
