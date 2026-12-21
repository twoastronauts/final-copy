import React,{forwardRef,useEffect,useImperativeHandle,useLayoutEffect,useRef,useState} from 'react';
import {Schema} from 'prosemirror-model';
import {EditorState,TextSelection} from 'prosemirror-state';
import {EditorView} from 'prosemirror-view';
import {keymap} from 'prosemirror-keymap';
import {baseKeymap,toggleMark} from 'prosemirror-commands';
import {history,undo,redo} from 'prosemirror-history';
import {bookFonts,bookSettings} from '../core/book';
import type {BookSettings,ScreenplayDocument} from '../core/types';
import {AlignLeft,AlignCenter,AlignRight,AlignJustify,Bold,Italic,Underline,Strikethrough,Search,ImagePlus,Printer,FileDown} from 'lucide-react';
import {BookFind,BookPager,NumericField} from './BookControls';
import './book.css';
const markButtons=[['bold','Bold','Ctrl+B',Bold],['italic','Italic','Ctrl+I',Italic],['underline','Underline','Ctrl+U',Underline],['strike','Strikeout','Ctrl+Shift+X',Strikethrough]] as const;
const alignButtons=[['left',AlignLeft],['center',AlignCenter],['right',AlignRight],['justify',AlignJustify]] as const;
function formatState(state:EditorState){
 const {selection,storedMarks}=state,{$from}=selection;
 const marks=storedMarks??$from.marks();
 return {style:$from.parent.type.name==='heading'?'h'+$from.parent.attrs.level:'paragraph',align:$from.parent.attrs.align,
  pageBreak:!!$from.parent.attrs.pageBreak,marks:marks.map(mark=>mark.type.name)};
}
const attrs={align:{default:'left'},pageBreak:{default:false}};
const block=(tag:string,level?:number)=>({tag,getAttrs:(el:any)=>({align:el.style.textAlign||'left',pageBreak:el.style.breakBefore==='page',...(level?{level}:{})})});
const schema=new Schema({nodes:{doc:{content:'block+'},paragraph:{group:'block',content:'inline*',attrs,parseDOM:[block('p')],toDOM:n=>['p',{style:`text-align:${n.attrs.align};break-before:${n.attrs.pageBreak?'column':'auto'}`},0]},heading:{group:'block',content:'inline*',attrs:{...attrs,level:{default:1}},parseDOM:[block('h1',1),block('h2',2)],toDOM:n=>[n.attrs.level===2?'h2':'h1',{style:`text-align:${n.attrs.align};break-before:${n.attrs.pageBreak?'column':'auto'}`},0]},text:{group:'inline'},hard_break:{group:'inline',inline:true,selectable:false,parseDOM:[{tag:'br'}],toDOM:()=>['br']},image:{group:'block',atom:true,attrs:{src:{},alt:{default:''}},parseDOM:[{tag:'img[src]',getAttrs:(el:any)=>/^data:image\/(png|jpeg|webp|gif);base64,/.test(el.src)?{src:el.src,alt:el.alt}:false}],toDOM:n=>['img',{src:/^data:image\/(png|jpeg|webp|gif);base64,/.test(n.attrs.src)?n.attrs.src:'',alt:n.attrs.alt}]}},marks:{bold:{parseDOM:[{tag:'b'},{tag:'strong'}],toDOM:()=>['strong',0]},italic:{parseDOM:[{tag:'i'},{tag:'em'}],toDOM:()=>['em',0]},underline:{parseDOM:[{tag:'u'}],toDOM:()=>['u',0]},strike:{parseDOM:[{tag:'s'},{tag:'del'}],toDOM:()=>['s',0]}}});
export type BookHandle={command:(id:string)=>void};
export const BookEditor=forwardRef<BookHandle,{doc:ScreenplayDocument;words:number;update:(recipe:(d:ScreenplayDocument)=>void)=>void;selection:(selected:string)=>void;print:()=>void;pdf:()=>void}>(function BookEditor({doc,words,update,selection,print,pdf},ref){
 const s=bookSettings(doc.settings.book),host=useRef<HTMLDivElement>(null),viewport=useRef<HTMLDivElement>(null),view=useRef<EditorView|null>(null),latest=useRef({s,update,selection});latest.current={s,update,selection};
 const [pages,setPages]=useState(1),[page,setPage]=useState(1),[scale,setScale]=useState(.8),[error,setError]=useState('');
 const [findOpen,setFindOpen]=useState(false);
 const [format,setFormat]=useState<ReturnType<typeof formatState>>();
 const imageInput=useRef<HTMLInputElement>(null),imageKind=useRef<'front'|'back'|'body'>('body');
 const last=useRef(''),measureRef=useRef(()=>{});
 const patch=(changes:Partial<BookSettings>)=>update(d=>{d.settings.book=bookSettings({...bookSettings(d.settings.book),...changes})});
 const w=s.width*96,h=s.height*96,left=(s.margin+s.gutter)*96,right=s.margin*96,gap=24,pitch=w+gap,front=s.front?1:0,total=pages+front+(s.back?1:0);
 const current=Math.min(total,Math.max(1,page)),start=s.facing?Math.floor(current/2)*2:current;
 useLayoutEffect(()=>{setPage(p=>Math.min(total,p))},[total]);
 const revealRef=useRef(()=>{});revealRef.current=()=>{const v=view.current;if(!v)return;const r=v.coordsAtPos(v.state.selection.head),root=v.dom.getBoundingClientRect();const column=Math.max(0,Math.floor((r.left-root.left)/scale/pitch));setPage(column+front+1)};
 function measure(){const el=view.current?.dom;if(el){const count=Math.max(1,Math.ceil((el.scrollWidth+left+right+gap-2)/pitch));setPages(count)}}measureRef.current=measure;
 function command(id:string){const v=view.current;if(!v)return;if(id==='find'){
   setFindOpen(true);requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('.book-find input')?.select());return;
  }
  if(schema.marks[id])toggleMark(schema.marks[id])(v.state,v.dispatch);else if(id==='undo')undo(v.state,v.dispatch);else if(id==='redo')redo(v.state,v.dispatch);else if(id==='select-all')v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc,1,v.state.doc.content.size-1)));else if(id==='page-break'){const {$from}=v.state.selection;if($from.depth)v.dispatch(v.state.tr.setNodeMarkup($from.before(),undefined,{...$from.parent.attrs,pageBreak:!$from.parent.attrs.pageBreak}));}else if(id.startsWith('align:')){const tr=v.state.tr;v.state.doc.nodesBetween(v.state.selection.from,v.state.selection.to,(n,pos)=>{if(n.isTextblock)tr.setNodeMarkup(pos,undefined,{...n.attrs,align:id.slice(6)})});v.dispatch(tr);}v.focus();}
 useImperativeHandle(ref,()=>({command}));
 useEffect(()=>{
  let content,readable=true;try{content=schema.nodeFromJSON(latest.current.s.content);content.check()}catch{readable=false;content=schema.node('doc',null,schema.node('paragraph'));setError('Book content could not be read. Restore a saved version before editing.');}
  const v=new EditorView(host.current!,{editable:()=>readable,state:EditorState.create({doc:content,plugins:[history(),keymap({'Mod-b':toggleMark(schema.marks.bold),'Mod-i':toggleMark(schema.marks.italic),'Mod-u':toggleMark(schema.marks.underline),'Mod-z':undo,'Mod-Shift-z':redo,'Mod-y':redo}),keymap(baseKeymap)]}),handleScrollToSelection(){requestAnimationFrame(()=>revealRef.current());return true;},attributes:{class:'book-flow',role:'textbox','aria-label':'Book text',spellcheck:'true'},dispatchTransaction(tr){v.updateState(v.state.apply(tr));setFormat(formatState(v.state));if(tr.docChanged){const content=v.state.doc.toJSON();last.current=JSON.stringify(content);latest.current.update(d=>{d.settings.book={...bookSettings(d.settings.book),content}});}latest.current.selection(v.state.doc.textBetween(v.state.selection.from,v.state.selection.to,' '));requestAnimationFrame(()=>{measureRef.current();revealRef.current()});}});view.current=v;setFormat(formatState(v.state));last.current=JSON.stringify(latest.current.s.content);requestAnimationFrame(()=>measureRef.current());return()=>{v.destroy();view.current=null};
 },[doc.id]);
 useEffect(()=>{const v=view.current;if(!v)return;const value=JSON.stringify(s.content);if(last.current!==value){try{const next=schema.nodeFromJSON(s.content);next.check();const tr=v.state.tr.replaceWith(0,v.state.doc.content.size,next.content).setMeta('addToHistory',false);v.dispatch(tr);last.current=value}catch{setError('Cannot display malformed book content.')}}requestAnimationFrame(measure)},[s.content]);
 useLayoutEffect(()=>{const el=viewport.current!;const resize=()=>{setScale(Math.min(1,Math.max(.2,Math.min((el.clientWidth-32)/(pitch*(s.facing?2:1)-gap),(el.clientHeight-32)/h))));requestAnimationFrame(measure)};const observer=new ResizeObserver(resize);observer.observe(el);resize();return()=>observer.disconnect()},[w,h,s.facing,s.margin,s.gutter,s.font,s.fontSize,s.leading,s.indent,s.spacing]);
 function upload(kind:'front'|'back'|'body'){imageKind.current=kind;imageInput.current?.click()}
 return <section className="book-workspace">
 <div className="book-tools">
  <label>Trim <select aria-label="Book trim preset" onChange={e=>{const [width,height]=e.target.value.split('x').map(Number);if(width)patch({width,height})}} value={['8x8','6x9','5x8','8.5x11'].includes(`${s.width}x${s.height}`)?`${s.width}x${s.height}`:''}><option value="">Custom</option>{['8x8','6x9','5x8','8.5x11'].map(v=><option key={v} value={v}>{v.replace('x',' × ')} in</option>)}</select></label>
  <label>Width (in)<NumericField aria-label="Book width" min="3" max="16" step=".125" value={s.width} onCommit={value=>patch({width:value})}/></label><label>Height (in)<NumericField aria-label="Book height" min="3" max="20" step=".125" value={s.height} onCommit={value=>patch({height:value})}/></label>
  <label>View<select aria-label="Book page view" value={s.facing?'facing':'single'} onChange={e=>patch({facing:e.target.value==='facing'})}><option value="single">Single page</option><option value="facing">Facing pages</option></select></label>
  <label>Font<select aria-label="Book font" value={s.font} onChange={e=>patch({font:e.target.value})}>{bookFonts.map(f=><option key={f}>{f}</option>)}</select></label>
  <label>Size<NumericField aria-label="Book font size" min="8" max="36" value={s.fontSize} onCommit={value=>patch({fontSize:value})}/></label>
  <label>Spacing<NumericField aria-label="Book line spacing" min="1" max="2.5" step=".1" value={s.leading} onCommit={value=>patch({leading:value})}/></label>
  <button className="book-export" onClick={pdf}><FileDown size={15}/>Save PDF</button><button onClick={print}><Printer size={15}/>Print</button>
 </div>
 <div className="book-tools">
  <select aria-label="Book paragraph style" value={format?.style??'paragraph'} onChange={e=>{
   const v=view.current;if(!v)return;
   const {from,to}=v.state.selection,tr=v.state.tr,style=e.target.value;
   v.state.doc.nodesBetween(from,to,(n,pos)=>{
    if(n.isTextblock)tr.setNodeMarkup(pos,style==='paragraph'?schema.nodes.paragraph:schema.nodes.heading,{...n.attrs,level:style==='h2'?2:1});
   });
   v.dispatch(tr);v.focus()
  }}><option value="paragraph">Body text</option><option value="h1">Chapter title</option><option value="h2">Subheading</option></select>
  <div className="book-group">{markButtons.map(([id,label,key,Icon])=>
   <button key={id} aria-label={label} aria-pressed={format?.marks.includes(id)??false} title={label+' ('+key+')'} onMouseDown={e=>e.preventDefault()} onClick={()=>command(id)}><Icon size={16}/></button>)}</div>
  <div className="book-group">{alignButtons.map(([a,Icon])=>
   <button key={a} aria-label={'Align '+a} aria-pressed={format?.align===a} title={'Align '+a} onMouseDown={e=>e.preventDefault()} onClick={()=>command('align:'+a)}><Icon size={16}/></button>)}</div>
  <button aria-pressed={format?.pageBreak??false} onMouseDown={e=>e.preventDefault()} onClick={()=>command('page-break')}>Page break</button>
  <button onClick={()=>upload('body')}><ImagePlus size={15}/>Insert image</button>
  <button onClick={()=>command('find')} title="Find in book (Ctrl+F)"><Search size={15}/>Find</button>
  <details><summary>Page layout & covers</summary><div className="book-settings">
   {([['margin','Margins (in)',.15,1.25,.05],['gutter','Binding space (in)',0,.5,.05],['indent','First-line indent (in)',0,1,.05],['spacing','Paragraph gap (pt)',0,36,1]] as const).map(([key,label,min,max,step])=><label key={key}>{label}<NumericField min={min} max={max} step={step} value={s[key]} onCommit={value=>patch({[key]:value})}/></label>)}
   <label>Running header<input value={s.header} onChange={e=>patch({header:e.target.value})}/></label><label><input type="checkbox" checked={s.pageNumbers} onChange={e=>patch({pageNumbers:e.target.checked})}/>Page numbers</label>
   <button onClick={()=>upload('front')}>Front cover image</button>{s.front&&<button onClick={()=>patch({front:undefined})}>Remove front cover</button>}<button onClick={()=>upload('back')}>Back cover image</button>{s.back&&<button onClick={()=>patch({back:undefined})}>Remove back cover</button>}
  </div></details>
 </div>
 {error&&<p role="alert">{error}</p>}
 {findOpen&&view.current&&<BookFind view={view.current} close={()=>setFindOpen(false)}/>}
 <BookPager current={current} total={total} facing={s.facing} go={setPage} words={words}/>
 <div className="book-viewport" ref={viewport}>
 <div className="book-window" style={{width:((s.facing?2:1)*pitch-gap)*scale,height:h*scale}}><div className="book-strip" style={{width:(total+1)*pitch-gap,height:h,zoom:scale,transform:`translateX(${-start*pitch}px)`,'--book-width':w+'px','--book-height':h+'px','--book-text-height':(h-2*s.margin*96)+'px','--book-text-width':(w-left-right)+'px','--book-column-gap':(left+right+gap)+'px','--book-font':`"${s.font}"`,'--book-size':s.fontSize+'pt','--book-leading':s.leading,'--book-indent':s.indent+'in','--book-spacing':s.spacing+'pt'} as React.CSSProperties}>
 {Array.from({length:total},(_,i)=><div className="book-sheet" key={i} style={{left:(i+1)*pitch,width:w,height:h}}>{i===0&&s.front?<img src={s.front} alt="Front cover"/>:i===total-1&&s.back?<img src={s.back} alt="Back cover"/>:<><div className="book-page-header">{s.header}</div>{s.pageNumbers&&<div className="book-page-number">{i+1}</div>}</>}</div>)}
 <div ref={host} className="book-editor-host" style={{left:(front+1)*pitch+left,top:s.margin*96,width:w-left-right,height:h-2*s.margin*96}}/>
 </div></div></div>
 <input ref={imageInput} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>10*1024*1024){setError('Use an image smaller than 10 MB.');return;}const reader=new FileReader();reader.onload=()=>{const src=String(reader.result);if(imageKind.current==='body'){const v=view.current;if(v)v.dispatch(v.state.tr.replaceSelectionWith(schema.nodes.image.create({src,alt:file.name})).scrollIntoView())}else patch({[imageKind.current]:src});setError('')};reader.readAsDataURL(file);e.target.value=''}}/>
 </section>
});
