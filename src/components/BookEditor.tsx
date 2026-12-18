import React,{forwardRef,useEffect,useImperativeHandle,useLayoutEffect,useRef,useState} from 'react';
import {Schema} from 'prosemirror-model';
import {EditorState,TextSelection} from 'prosemirror-state';
import {EditorView} from 'prosemirror-view';
import {keymap} from 'prosemirror-keymap';
import {baseKeymap,toggleMark,setBlockType} from 'prosemirror-commands';
import {history,undo,redo} from 'prosemirror-history';
import {bookFonts,bookSettings,bookText} from '../core/book';
import type {BookSettings,ScreenplayDocument} from '../core/types';
import './book.css';
const attrs={align:{default:'left'},pageBreak:{default:false}};
const block=(tag:string,level?:number)=>({tag,getAttrs:(el:any)=>({align:el.style.textAlign||'left',pageBreak:el.style.breakBefore==='page',...(level?{level}:{})})});
const schema=new Schema({nodes:{doc:{content:'block+'},paragraph:{group:'block',content:'inline*',attrs,parseDOM:[block('p')],toDOM:n=>['p',{style:`text-align:${n.attrs.align};break-before:${n.attrs.pageBreak?'column':'auto'}`},0]},heading:{group:'block',content:'inline*',attrs:{...attrs,level:{default:1}},parseDOM:[block('h1',1),block('h2',2)],toDOM:n=>[n.attrs.level===2?'h2':'h1',{style:`text-align:${n.attrs.align};break-before:${n.attrs.pageBreak?'column':'auto'}`},0]},text:{group:'inline'},hard_break:{group:'inline',inline:true,selectable:false,parseDOM:[{tag:'br'}],toDOM:()=>['br']},image:{group:'block',atom:true,attrs:{src:{},alt:{default:''}},parseDOM:[{tag:'img[src]',getAttrs:(el:any)=>/^data:image\/(png|jpeg|webp|gif);base64,/.test(el.src)?{src:el.src,alt:el.alt}:false}],toDOM:n=>['img',{src:/^data:image\/(png|jpeg|webp|gif);base64,/.test(n.attrs.src)?n.attrs.src:'',alt:n.attrs.alt}]}},marks:{bold:{parseDOM:[{tag:'b'},{tag:'strong'}],toDOM:()=>['strong',0]},italic:{parseDOM:[{tag:'i'},{tag:'em'}],toDOM:()=>['em',0]},underline:{parseDOM:[{tag:'u'}],toDOM:()=>['u',0]},strike:{parseDOM:[{tag:'s'},{tag:'del'}],toDOM:()=>['s',0]}}});
export type BookHandle={command:(id:string)=>void};
export const BookEditor=forwardRef<BookHandle,{doc:ScreenplayDocument;update:(recipe:(d:ScreenplayDocument)=>void)=>void;selection:(selected:string,full:string)=>void;print:()=>void;pdf:()=>void}>(function BookEditor({doc,update,selection,print,pdf},ref){
 const s=bookSettings(doc.settings.book),host=useRef<HTMLDivElement>(null),viewport=useRef<HTMLDivElement>(null),view=useRef<EditorView|null>(null),latest=useRef({s,update,selection});latest.current={s,update,selection};
 const [pages,setPages]=useState(1),[page,setPage]=useState(1),[scale,setScale]=useState(.8),[error,setError]=useState('');
 const imageInput=useRef<HTMLInputElement>(null),imageKind=useRef<'front'|'back'|'body'>('body');
 const last=useRef(''),measureRef=useRef(()=>{});
 const patch=(changes:Partial<BookSettings>)=>update(d=>{d.settings.book=bookSettings({...s,...changes})});
 const w=s.width*96,h=s.height*96,left=(s.margin+s.gutter)*96,right=s.margin*96,gap=24,pitch=w+gap,front=s.front?1:0,total=pages+front+(s.back?1:0);
 const start=s.facing?Math.floor(page/2)*2:page;
 const revealRef=useRef(()=>{});revealRef.current=()=>{const v=view.current;if(!v)return;const r=v.coordsAtPos(v.state.selection.head),root=v.dom.getBoundingClientRect();const column=Math.max(0,Math.floor((r.left-root.left)/scale/pitch));setPage(column+front+1)};
 function measure(){const el=view.current?.dom;if(el){const count=Math.max(1,Math.ceil((el.scrollWidth+left+right+gap-2)/pitch));setPages(count)}}measureRef.current=measure;
 function command(id:string){const v=view.current;if(!v)return;if(schema.marks[id])toggleMark(schema.marks[id])(v.state,v.dispatch);else if(id==='undo')undo(v.state,v.dispatch);else if(id==='redo')redo(v.state,v.dispatch);else if(id==='select-all')v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc,1,v.state.doc.content.size-1)));else if(id==='page-break'){const {$from}=v.state.selection;if($from.depth)v.dispatch(v.state.tr.setNodeMarkup($from.before(),undefined,{...$from.parent.attrs,pageBreak:!$from.parent.attrs.pageBreak}));}else if(id.startsWith('align:')){const tr=v.state.tr;v.state.doc.nodesBetween(v.state.selection.from,v.state.selection.to,(n,pos)=>{if(n.isTextblock)tr.setNodeMarkup(pos,undefined,{...n.attrs,align:id.slice(6)})});v.dispatch(tr);}v.focus();}
 useImperativeHandle(ref,()=>({command}));
 useEffect(()=>{
  let content;try{content=schema.nodeFromJSON(latest.current.s.content);content.check()}catch{content=schema.node('doc',null,schema.node('paragraph'));setError('Book content could not be read. Restore a saved version before editing.');}
  const v=new EditorView(host.current!,{state:EditorState.create({doc:content,plugins:[history(),keymap({'Mod-b':toggleMark(schema.marks.bold),'Mod-i':toggleMark(schema.marks.italic),'Mod-u':toggleMark(schema.marks.underline),'Mod-z':undo,'Mod-Shift-z':redo,'Mod-y':redo}),keymap(baseKeymap)]}),handleScrollToSelection(){requestAnimationFrame(()=>revealRef.current());return true;},attributes:{class:'book-flow',role:'textbox','aria-label':'Book text',spellcheck:'true'},dispatchTransaction(tr){v.updateState(v.state.apply(tr));if(tr.docChanged){const content=v.state.doc.toJSON();last.current=JSON.stringify(content);latest.current.update(d=>{d.settings.book={...latest.current.s,content}});}latest.current.selection(v.state.doc.textBetween(v.state.selection.from,v.state.selection.to,' '),bookText(v.state.doc.toJSON()));requestAnimationFrame(()=>{measureRef.current();revealRef.current()});}});view.current=v;last.current=JSON.stringify(latest.current.s.content);requestAnimationFrame(()=>measureRef.current());return()=>{v.destroy();view.current=null};
 },[doc.id]);
 useEffect(()=>{const v=view.current;if(!v)return;const value=JSON.stringify(s.content);if(last.current!==value){try{const next=schema.nodeFromJSON(s.content);next.check();const tr=v.state.tr.replaceWith(0,v.state.doc.content.size,next.content).setMeta('addToHistory',false);v.dispatch(tr);last.current=value}catch{setError('Cannot display malformed book content.')}}requestAnimationFrame(measure)},[s.content]);
 useLayoutEffect(()=>{const el=viewport.current!;const resize=()=>{setScale(Math.min(1,Math.max(.2,Math.min((el.clientWidth-32)/(pitch*(s.facing?2:1)-gap),(el.clientHeight-32)/h))));requestAnimationFrame(measure)};const observer=new ResizeObserver(resize);observer.observe(el);resize();return()=>observer.disconnect()},[w,h,s.facing,s.margin,s.gutter,s.font,s.fontSize,s.leading,s.indent,s.spacing]);
 function upload(kind:'front'|'back'|'body'){imageKind.current=kind;imageInput.current?.click()}
 return <section className="book-workspace">
 <div className="book-tools">
  <label>Trim <select aria-label="Book trim preset" onChange={e=>{const [width,height]=e.target.value.split('x').map(Number);if(width)patch({width,height})}} value={['8x8','6x9','5x8','8.5x11'].includes(`${s.width}x${s.height}`)?`${s.width}x${s.height}`:''}><option value="">Custom</option>{['8x8','6x9','5x8','8.5x11'].map(v=><option key={v} value={v}>{v.replace('x',' × ')} in</option>)}</select></label>
  <label>Width (in)<input aria-label="Book width" type="number" min="3" max="16" step=".125" value={s.width} onChange={e=>patch({width:+e.target.value})}/></label><label>Height (in)<input aria-label="Book height" type="number" min="3" max="20" step=".125" value={s.height} onChange={e=>patch({height:+e.target.value})}/></label>
  <label>View<select aria-label="Book page view" value={s.facing?'facing':'single'} onChange={e=>patch({facing:e.target.value==='facing'})}><option value="single">Single page</option><option value="facing">Facing pages</option></select></label>
  <label>Font<select aria-label="Book font" value={s.font} onChange={e=>patch({font:e.target.value})}>{bookFonts.map(f=><option key={f}>{f}</option>)}</select></label>
  <label>Size<input aria-label="Book font size" type="number" min="8" max="36" value={s.fontSize} onChange={e=>patch({fontSize:+e.target.value})}/></label>
  <label>Spacing<input aria-label="Book line spacing" type="number" min="1" max="2.5" step=".1" value={s.leading} onChange={e=>patch({leading:+e.target.value})}/></label>
  <button onClick={pdf}>Save PDF</button><button onClick={print}>Print</button>
 </div>
 <div className="book-tools">
  {['bold','italic','underline'].map(id=><button key={id} onMouseDown={e=>e.preventDefault()} onClick={()=>command(id)}>{id[0].toUpperCase()+id.slice(1)}</button>)}
  <select aria-label="Book paragraph style" defaultValue="paragraph" onChange={e=>{const v=view.current;if(v){setBlockType(e.target.value==='paragraph'?schema.nodes.paragraph:schema.nodes.heading,{level:e.target.value==='h2'?2:1})(v.state,v.dispatch);v.focus()}}}><option value="paragraph">Body text</option><option value="h1">Chapter title</option><option value="h2">Subheading</option></select>
  {['left','center','right','justify'].map(a=><button key={a} onMouseDown={e=>e.preventDefault()} onClick={()=>command('align:'+a)}>{a[0].toUpperCase()+a.slice(1)}</button>)}
  <button onMouseDown={e=>e.preventDefault()} onClick={()=>command('page-break')}>Page break</button><button onClick={()=>upload('body')}>Insert image</button>
  <details><summary>Page layout & covers</summary><div className="book-settings">
   {([['margin','Margins (in)',.15,1.25,.05],['gutter','Binding space (in)',0,.5,.05],['indent','First-line indent (in)',0,1,.05],['spacing','Paragraph gap (pt)',0,36,1]] as const).map(([key,label,min,max,step])=><label key={key}>{label}<input type="number" min={min} max={max} step={step} value={s[key]} onChange={e=>patch({[key]:+e.target.value})}/></label>)}
   <label>Running header<input value={s.header} onChange={e=>patch({header:e.target.value})}/></label><label><input type="checkbox" checked={s.pageNumbers} onChange={e=>patch({pageNumbers:e.target.checked})}/>Page numbers</label>
   <button onClick={()=>upload('front')}>Front cover image</button>{s.front&&<button onClick={()=>patch({front:undefined})}>Remove front cover</button>}<button onClick={()=>upload('back')}>Back cover image</button>{s.back&&<button onClick={()=>patch({back:undefined})}>Remove back cover</button>}
  </div></details>
 </div>
 {error&&<p role="alert">{error}</p>}
 <div className="book-pager"><button onClick={()=>setPage(s.facing?Math.max(1,start-2):Math.max(1,page-1))}>Previous</button><span>Page {page} of {total} · {s.width} × {s.height} inches · {bookText(s.content).match(/\S+/g)?.length||0} words</span><button onClick={()=>setPage(s.facing?Math.min(total,start+2):Math.min(total,page+1))}>Next</button></div>
 <div className="book-viewport" ref={viewport}>
 <div className="book-window" style={{width:((s.facing?2:1)*pitch-gap)*scale,height:h*scale}}><div className="book-strip" style={{width:(total+1)*pitch-gap,height:h,zoom:scale,transform:`translateX(${-start*pitch}px)`,'--book-width':w+'px','--book-height':h+'px','--book-text-height':(h-2*s.margin*96)+'px','--book-text-width':(w-left-right)+'px','--book-column-gap':(left+right+gap)+'px','--book-font':`"${s.font}"`,'--book-size':s.fontSize+'pt','--book-leading':s.leading,'--book-indent':s.indent+'in','--book-spacing':s.spacing+'pt'} as React.CSSProperties}>
 {Array.from({length:total},(_,i)=><div className="book-sheet" key={i} style={{left:(i+1)*pitch,width:w,height:h}}>{i===0&&s.front?<img src={s.front} alt="Front cover"/>:i===total-1&&s.back?<img src={s.back} alt="Back cover"/>:<><div className="book-page-header">{s.header}</div>{s.pageNumbers&&<div className="book-page-number">{i+1}</div>}</>}</div>)}
 <div ref={host} className="book-editor-host" style={{left:(front+1)*pitch+left,top:s.margin*96,width:w-left-right,height:h-2*s.margin*96}}/>
 </div></div></div>
 <input ref={imageInput} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>10*1024*1024){setError('Use an image smaller than 10 MB.');return;}const reader=new FileReader();reader.onload=()=>{const src=String(reader.result);if(imageKind.current==='body'){const v=view.current;if(v)v.dispatch(v.state.tr.replaceSelectionWith(schema.nodes.image.create({src,alt:file.name})).scrollIntoView())}else patch({[imageKind.current]:src});setError('')};reader.readAsDataURL(file);e.target.value=''}}/>
 </section>
});
