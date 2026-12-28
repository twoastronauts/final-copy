import {PageDesign, PageGuides, ViewControls, type Guide} from './PageDesign';
import {Settings2,Scan,Eye,EyeOff,X,ChevronDown} from 'lucide-react';
import {bookContentsPlugin} from '../core/bookOutline';
import {PlanningStudio} from './PlanningStudio';
import {bookImageNode} from '../core/bookImage';
import {BookImages,type BookImageHandle} from './BookImages';
import {BookOpen,ClipboardList,PanelsTopLeft,Target,MessageSquare,Clock,Type,Maximize,Minimize,PanelLeft,Ellipsis,Download} from 'lucide-react';
import {BookImport} from './BookImport';
import {BookOutline} from './BookOutline';
import {BookDesk} from './BookDesk';
import React,{forwardRef,useEffect,useImperativeHandle,useLayoutEffect,useRef,useState} from 'react';
import {Schema} from 'prosemirror-model';
import {EditorState,TextSelection} from 'prosemirror-state';
import {EditorView} from 'prosemirror-view';
import {keymap} from 'prosemirror-keymap';
import {baseKeymap,toggleMark} from 'prosemirror-commands';
import {history,undo,redo} from 'prosemirror-history';
import {bookSettings,bookPrintHtml} from '../core/book';
import type {BookSettings,ScreenplayDocument} from '../core/types';
import {AlignLeft,AlignCenter,AlignRight,AlignJustify,Bold,Italic,Underline,Strikethrough,Search,ImagePlus} from 'lucide-react';
import {BookFind,BookPager} from './BookControls';
import './book.css';
import './studio.css';
import './page-design.css';
import {DocumentTools,documentKeys,downloadWord} from './DocumentTools';
const markButtons=[['bold','Bold','Ctrl+B',Bold],['italic','Italic','Ctrl+I',Italic],['underline','Underline','Ctrl+U',Underline],['strike','Strikeout','Ctrl+Shift+X',Strikethrough]] as const;
const alignButtons=[['left',AlignLeft],['center',AlignCenter],['right',AlignRight],['justify',AlignJustify]] as const;
function formatState(state:EditorState){
 const {selection,storedMarks}=state,{$from}=selection;
 const marks=storedMarks??$from.marks();
 return {style:$from.parent.type.name==='heading'?'h'+$from.parent.attrs.level:'paragraph',align:$from.parent.attrs.align,
  pageBreak:!!$from.parent.attrs.pageBreak,marks:marks.map(mark=>mark.type.name)};
}
const attrs={align:{default:'left'},pageBreak:{default:false}};
const block=(tag:string,level?:number)=>({tag,getAttrs:(el:any)=>({align:el.style.textAlign||'left',pageBreak:el.style.breakBefore==='page',...(level?{level}:{list:['bullet','number'].includes(el.dataset.list)?el.dataset.list:null})})});
const schema=new Schema({nodes:{doc:{content:'block+'},paragraph:{group:'block',content:'inline*',attrs:{...attrs,list:{default:null}},parseDOM:[block('p')],toDOM:n=>['p',{'data-list':n.attrs.list,style:`text-align:${n.attrs.align};break-before:${n.attrs.pageBreak?'column':'auto'}`},0]},heading:{group:'block',content:'inline*',attrs:{...attrs,level:{default:1},section:{default:null},chapterId:{default:null}},parseDOM:[block('h1',1),block('h2',2)],toDOM:n=>[n.attrs.level===2?'h2':'h1',{'data-section':n.attrs.section,style:`text-align:${n.attrs.align};break-before:${n.attrs.pageBreak?'column':'auto'}`},0]},text:{group:'inline'},hard_break:{group:'inline',inline:true,selectable:false,parseDOM:[{tag:'br'}],toDOM:()=>['br']},image:bookImageNode},marks:{comment:{attrs:{id:{}},inclusive:false,excludes:'',toDOM:()=>['span',{class:'book-highlight'},0]},bold:{parseDOM:[{tag:'b'},{tag:'strong'}],toDOM:()=>['strong',0]},italic:{parseDOM:[{tag:'i'},{tag:'em'}],toDOM:()=>['em',0]},underline:{parseDOM:[{tag:'u'}],toDOM:()=>['u',0]},strike:{parseDOM:[{tag:'s'},{tag:'del'}],toDOM:()=>['s',0]}}});
export type BookHandle={command:(id:string)=>void};
export const BookEditor=forwardRef<BookHandle,{history:()=>void;imported:(title:string,content:BookSettings['content'])=>void;doc:ScreenplayDocument;words:number;update:(recipe:(d:ScreenplayDocument)=>void)=>void;selection:(selected:string)=>void;print:()=>void;pdf:()=>void}>(function BookEditor({imported,history:openHistory,doc,words,update,selection,print,pdf},ref){
 const s=bookSettings(doc.settings.book),host=useRef<HTMLDivElement>(null),viewport=useRef<HTMLDivElement>(null),view=useRef<EditorView|null>(null),latest=useRef({s,update,selection});latest.current={s,update,selection};
 // View choices belong to the workspace. Older files may have saved a single-page default.
 const isDoc=!!s.documentMode;
 const label=isDoc?'Document':'Book',findLabel=isDoc?'Find in document':'Find in book';
 const [facing,setFacing]=useState(!isDoc);
 const [writing,setWriting]=useState(false),[outline,setOutline]=useState(!isDoc),[size,setSize]=useState(19),[focus,setFocus]=useState(false);
 const [pages,setPages]=useState(1),[page,setPage]=useState(1),[error,setError]=useState('');
 const [findOpen,setFindOpen]=useState(false),[replaceOpen,setReplaceOpen]=useState(false);
 const [desk,setDesk]=useState(''),[planning,plan]=useState(false),[tools,showTools]=useState(isDoc),[menu,showMenu]=useState(false);
 function panel(id:string){setDesk(desk===id?'':id);showMenu(false)}
 function mode(write:boolean){
  plan(false);setWriting(write);showMenu(false);
  if(write&&desk==='design')setDesk('');setPreview(false);
 }
 const [zoom,setZoom]=useState(0);
 const [guides,setGuides]=useState<Guide[]>(['Margins']);
 const [showGuides,setShowGuides]=useState(!isDoc);
 const [preview,setPreview]=useState(false);
 const [fit,setFit]=useState(.8);
 const scale=zoom||fit;
 const menuRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!menu)return;
  const dismiss=(e:MouseEvent)=>{if(!menuRef.current?.contains(e.target as Node)&&!(e.target as HTMLElement).closest('.studio-more'))showMenu(false)};
  document.addEventListener('mousedown',dismiss);
  return ()=>document.removeEventListener('mousedown',dismiss);
 },[menu]);
 function design(){plan(false);setWriting(false);panel('design')}
 function toggleGuide(g:Guide){
  setShowGuides(true);setGuides(prev=>prev.includes(g)?prev.filter(x=>x!==g):[...prev,g]);
 }

 const [format,setFormat]=useState<ReturnType<typeof formatState>>();
 const images=useRef<BookImageHandle>(null);
 const last=useRef(''),measureRef=useRef(()=>{});
 const patch=(changes:Partial<BookSettings>)=>update(d=>{d.settings.book=bookSettings({...bookSettings(d.settings.book),...changes})});
 const w=s.width*96,h=s.height*96,left=(s.margin+s.gutter)*96,right=s.margin*96,gap=24,pitch=w+gap,front=s.front?(facing?2:1):0,total=pages+front+(s.back?1:0);
 const current=Math.min(total,Math.max(1,page)),start=facing?Math.floor(current/2)*2:current;
 useLayoutEffect(()=>{setPage(p=>Math.min(total,p))},[total]);
 const revealRef=useRef(()=>{});revealRef.current=()=>{const v=view.current;if(!v||v.isDestroyed||planning)return;if(writing){
 const el=viewport.current;if(!el)return;
 const caret=v.coordsAtPos(v.state.selection.head),box=el.getBoundingClientRect();
 if(caret.top<box.top||caret.bottom>box.bottom)el.scrollTop+=caret.top-box.top-box.height/2;
 return;
 }const r=v.coordsAtPos(v.state.selection.head),root=v.dom.getBoundingClientRect();const column=Math.max(0,Math.floor(((r.left-root.left)/scale+left+gap/2)/pitch));setPage(column+front+1);
 if(zoom&&viewport.current){
  const el=viewport.current,box=el.getBoundingClientRect();
  if(r.bottom>box.bottom-16||r.top<box.top+16)el.scrollTop+=r.top-box.top-box.height/2;
  if(r.left>box.right-16||r.left<box.left+16)el.scrollLeft+=r.left-box.left-box.width/2;
 }
 };
 function measure(){if(writing||planning)return;const el=view.current?.dom;if(el){const count=Math.max(1,Math.ceil((el.scrollWidth+left+right+gap-2)/pitch));setPages(count)}}measureRef.current=measure;
 function word(){
  try{downloadWord(s,doc.title);setError('');showMenu(false)}
  catch(e){setError((e as Error).message)}
 }
 function command(id:string){
  if(id==='docx'){word();return}
  if(id==='preview'){mode(false);setPreview(true);setFocus(false);setDesk('');return}
  if(id==='image'){plan(false);upload('body');return}
  if(id==='export'){plan(false);panel('export');return}
  if(id==='goto'){plan(false);setWriting(false);setFocus(false);requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('.book-pager input')?.focus());return;}const v=view.current;if(!v)return;if(id==='find'||id==='replace'){plan(false);setReplaceOpen(id==='replace');
   setFindOpen(true);requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('.book-find input')?.select());return;
  }
  if(schema.marks[id])toggleMark(schema.marks[id])(v.state,v.dispatch);else if(id==='undo')undo(v.state,v.dispatch);else if(id==='redo')redo(v.state,v.dispatch);else if(id==='select-all')v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc,1,v.state.doc.content.size-1)));else if(id==='page-break'){const {$from}=v.state.selection;if($from.depth)v.dispatch(v.state.tr.setNodeMarkup($from.before(),undefined,{...$from.parent.attrs,pageBreak:!$from.parent.attrs.pageBreak}));}else if(id.startsWith('align:')){const tr=v.state.tr;v.state.doc.nodesBetween(v.state.selection.from,v.state.selection.to,(n,pos)=>{if(n.isTextblock)tr.setNodeMarkup(pos,undefined,{...n.attrs,align:id.slice(6)})});v.dispatch(tr);}v.focus();}
 useImperativeHandle(ref,()=>({command}));
 useEffect(()=>{
  let content,readable=true;try{content=schema.nodeFromJSON(latest.current.s.content);content.check()}catch{readable=false;content=schema.node('doc',null,schema.node('paragraph'));setError(label+' content could not be read. Restore a saved version before editing.');}
  const v=new EditorView(host.current!,{editable:()=>readable,state:EditorState.create({doc:content,plugins:[history(),bookContentsPlugin(),keymap({...documentKeys,'Mod-b':toggleMark(schema.marks.bold),'Mod-i':toggleMark(schema.marks.italic),'Mod-u':toggleMark(schema.marks.underline),'Mod-z':undo,'Mod-Shift-z':redo,'Mod-y':redo}),keymap(baseKeymap)]}),handleScrollToSelection(){requestAnimationFrame(()=>revealRef.current());return true;},attributes:{class:'book-flow',role:'textbox','aria-label':label+' text',spellcheck:'true'},dispatchTransaction(tr){v.updateState(v.state.apply(tr));setFormat(formatState(v.state));if(tr.docChanged){const content=v.state.doc.toJSON();last.current=JSON.stringify(content);latest.current.update(d=>{d.settings.book={...bookSettings(d.settings.book),content}});}latest.current.selection(v.state.doc.textBetween(v.state.selection.from,v.state.selection.to,' '));requestAnimationFrame(()=>{measureRef.current();revealRef.current()});}});view.current=v;setFormat(formatState(v.state));last.current=JSON.stringify(latest.current.s.content);requestAnimationFrame(()=>measureRef.current());return()=>{v.destroy();view.current=null};
 },[doc.id]);
 useEffect(()=>{const v=view.current;if(!v)return;const value=JSON.stringify(s.content);if(last.current!==value){try{const next=schema.nodeFromJSON(s.content);next.check();const tr=v.state.tr.replaceWith(0,v.state.doc.content.size,next.content).setMeta('addToHistory',false);v.dispatch(tr);last.current=value}catch{setError('Cannot display malformed '+label.toLowerCase()+' content.')}}requestAnimationFrame(measure)},[s.content]);
 const ruler=!writing&&showGuides&&!preview&&!focus&&guides.includes('Rulers');
 useLayoutEffect(()=>{
  const el=viewport.current!;
  if(planning||writing)return;
  const resize=()=>{
   const pad=ruler?90:48;
   setFit(Math.max(.05,Math.min(1.6,(el.clientWidth-pad)/(pitch*(facing?2:1)-gap),(el.clientHeight-pad)/h)));
   requestAnimationFrame(()=>measureRef.current());
  };
  const observer=new ResizeObserver(resize);observer.observe(el);resize();
  return()=>observer.disconnect()
 },[w,h,facing,planning,writing,ruler]);
 useLayoutEffect(()=>{
  if(planning)return;
  measureRef.current();
  if(!s.front||page!==1||writing)revealRef.current();
 },[writing,size,w,h,s.margin,s.gutter,s.font,s.fontSize,s.leading,s.indent,s.spacing]);
 useLayoutEffect(()=>{if(!zoom&&viewport.current&&!writing)viewport.current.scrollTo(0,0)},[zoom,writing,page]);
 function changeSpread(next:boolean){
  if(next===facing)return;
  if(s.front&&current>1)setPage(current+(next?1:-1));
  setFacing(next);
 }
 // A page turn also moves the insertion point. Looking up the first position
 // in the column works on wrapped paragraphs and at any screen magnification.
 const lastTurn=useRef(0);
 function navigate(n:number, wheel=false){
  // Skip the unnumbered inside cover, which shares a spread with page one.
  const target=Math.min(total,Math.max(1,n===2&&front===2?3:n));
  if(target===current)return;
  setPage(target);
  if(zoom)viewport.current?.scrollTo(0,0);
  const v=view.current;
  if(!v||v.isDestroyed)return;
  const column=target-front-1;
  if(column<0||column>=pages){v.dom.blur();return}
  const boundary=v.dom.getBoundingClientRect().left+(column*pitch-gap/2)*scale;
  let lo=0,hi=v.state.doc.content.size;
  while(lo<hi){
   const middle=(lo+hi)>>>1;
   if(v.coordsAtPos(middle,1).left<boundary)lo=middle+1;
   else hi=middle;
  }
  const selection=TextSelection.near(v.state.doc.resolve(lo),1);
  v.dispatch(v.state.tr.setSelection(selection).setMeta('addToHistory',false));
  if(!wheel)v.focus();
 }
 useEffect(()=>{
  const el=viewport.current;
  if(!el||writing||planning)return;
  const wheel=(e:WheelEvent)=>{
   if(e.ctrlKey){e.preventDefault();setZoom(Math.min(3,Math.max(.15,scale-Math.sign(e.deltaY)*.1)));return}
   if(zoom||Math.abs(e.deltaY)<4||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
   e.preventDefault();
   if(Date.now()-lastTurn.current<260)return;
   lastTurn.current=Date.now();
   navigate(start+Math.sign(e.deltaY)*(facing?2:1),true);
  };
  el.addEventListener('wheel',wheel,{passive:false});return ()=>el.removeEventListener('wheel',wheel);
 },[writing,planning,zoom,scale,total,facing,current,front,pitch]);
 function upload(kind:'front'|'back'|'body'){images.current?.pick(kind)}
 return <section className={'book-workspace'+(isDoc?' document-workspace':'')+(writing?' writing':'')} onKeyDown={e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!document.querySelector('dialog[open]')){if(menu)showMenu(false);else if(focus)setFocus(false);else if(preview)setPreview(false);else if(desk)setDesk('');else if(planning)plan(false);else showTools(false)}}}>
 <div className="book-main" style={{'--screen-size':size+'px'} as React.CSSProperties}>

 {!focus&&<nav className="studio-rail">
 <button title={isDoc?'Document outline':'Chapters'} aria-label={isDoc?'Document outline':'Chapters'} aria-pressed={outline&&!planning} onClick={()=>{if(planning){plan(false);setOutline(true)}else setOutline(!outline)}}><PanelLeft/></button>
 {!isDoc&&<><button title="Manuscript" aria-label="Manuscript" aria-pressed={writing&&!planning} onClick={()=>mode(true)}><BookOpen/></button>
 <button title="Planning" aria-label="Planning" aria-pressed={planning} onClick={()=>{plan(true);showMenu(false);setFindOpen(false)}}><ClipboardList/></button></>}
 <button title="Pages" aria-label="Pages" aria-pressed={!writing&&!planning} onClick={()=>mode(false)}><PanelsTopLeft/></button>
 <button title="Find" aria-label={isDoc?'Search document':'Find in manuscript'} onClick={()=>command('find')}><Search/></button></nav>}
 {planning&&<PlanningStudio cards={Array.isArray(s.cards)?s.cards:[]} save={cards=>patch({cards})} close={()=>mode(writing)}/>}
  {!planning&&outline&&!focus&&view.current&&<BookOutline documentMode={isDoc} words={words} view={view.current} proof={content=>{
  if(!window.desktop){setError('PDF proofs require the desktop app.');return}
  const proof={...doc,title:'Reader proof',settings:{...doc.settings,book:{...s,header:'',content}}};
  void window.desktop.exportPdf(bookPrintHtml(proof,true),'Reader proof').catch(e=>setError(String(e)));
 }}/>}

 <div className="studio-center" hidden={planning}>
 {!focus&&<header className="studio-head">
 <div className="studio-modes"><button aria-pressed={!writing} onClick={()=>mode(false)}><PanelsTopLeft/>Layout</button><button aria-pressed={writing} onClick={()=>mode(true)}><BookOpen/>Write</button></div>
 <input aria-label={label+' title'} placeholder={doc.title} value={s.bookTitle||''} onChange={e=>patch({bookTitle:e.target.value})}/>
 {!writing&&<button className="design-trigger" title="Page design" aria-pressed={desk==='design'} onClick={design}><Settings2/>{s.width} × {s.height} in<ChevronDown/></button>}
 <button className="word-download" aria-label="Export DOCX" title={isDoc?'Export Word document (.docx)':'Export Word manuscript without covers (.docx)'} onClick={word}><Download/>DOCX</button>
 <button className="studio-more" aria-label={label+' options'} title={label+' options'} onClick={()=>showMenu(!menu)}><Ellipsis/></button>
 <div ref={menuRef} className="studio-options" hidden={!menu}> {writing&&<label>Screen size<input type="range" min="14" max="30" value={size} onChange={e=>setSize(+e.target.value)}/></label>}
 {isDoc?<><button onClick={()=>panel('comments')}>Comments</button><button onClick={pdf}>Save PDF</button><button onClick={print}>Print</button></>:<><button aria-pressed={desk==='all'} onClick={()=>panel('all')}>Boards, comments & EPUB</button>
 <button onClick={pdf}>Reading PDF</button>
 <button onClick={()=>{if(window.desktop)void window.desktop.exportPdf(bookPrintHtml(doc,true),doc.title+' interior');else setError('Open the desktop app to export PDF.')}}>Interior PDF</button></>}
 <BookImport documentMode={isDoc} open={imported}/><button onClick={openHistory}>History</button>
</div></header>}

 {!focus&&!preview&&(!writing||tools)&&<div className="book-tools">
  <select aria-label={label+' paragraph style'} value={format?.style??'paragraph'} onChange={e=>{
   const v=view.current;if(!v)return;
   const {from,to}=v.state.selection,tr=v.state.tr,style=e.target.value;
   v.state.doc.nodesBetween(from,to,(n,pos)=>{
    if(n.isTextblock)tr.setNodeMarkup(pos,style==='paragraph'?schema.nodes.paragraph:schema.nodes.heading,{...n.attrs,level:style==='h2'?2:1});
   });
   v.dispatch(tr);v.focus()
  }}><option value="paragraph">Body text</option><option value="h1">{isDoc?'Heading 1':'Chapter title'}</option><option value="h2">{isDoc?'Heading 2':'Subheading'}</option></select>
  {isDoc&&<DocumentTools view={view.current} book={s} patch={patch}/>}
  <div className="book-group">{markButtons.map(([id,label,key,Icon])=>
   <button key={id} aria-label={label} aria-pressed={format?.marks.includes(id)??false} title={label+' ('+key+')'} onMouseDown={e=>e.preventDefault()} onClick={()=>command(id)}><Icon size={16}/></button>)}</div>
  <div className="book-group">{alignButtons.map(([a,Icon])=>
   <button key={a} aria-label={'Align '+a} aria-pressed={format?.align===a} title={'Align '+a} onMouseDown={e=>e.preventDefault()} onClick={()=>command('align:'+a)}><Icon size={16}/></button>)}</div>
  <button title="Start this paragraph on a new page. Ctrl+Enter inserts a break at the cursor." aria-pressed={format?.pageBreak??false} onMouseDown={e=>e.preventDefault()} onClick={()=>command('page-break')}>Page break</button>
  <button title="Insert image" onMouseDown={e=>e.preventDefault()} onClick={()=>upload('body')}><ImagePlus size={15}/>Insert image</button>
  <button aria-label={findLabel} onClick={()=>command('find')} title={findLabel+' (Ctrl+F)'}><Search size={15}/>Find</button>
  <button onClick={design} title={isDoc?'Document design':'Page design and covers'}><Settings2 size={15}/>Design</button>
 </div>}
 {error&&<p className="book-warning" role="alert">{error}<button aria-label="Dismiss" onClick={()=>setError('')}><X size={14}/></button></p>}
 {findOpen&&view.current&&<BookFind label={findLabel} replaceOpen={replaceOpen} setReplaceOpen={setReplaceOpen} view={view.current} close={()=>setFindOpen(false)}/>}

 <div className={'book-viewport'+(ruler?' with-rulers':'')+(zoom?' custom-zoom':'')} ref={viewport}
  onLoadCapture={()=>requestAnimationFrame(()=>measureRef.current())}>
 <div className="book-window" style={{width:((facing?2:1)*pitch-gap)*scale,height:h*scale}}><div className="book-strip" style={{width:(total+1)*pitch-gap,height:h,transform:`scale(${scale}) translateX(${-start*pitch}px)`,'--rule-size':(19/scale)+'px','--book-width':w+'px','--book-height':h+'px','--book-text-height':(h-2*s.margin*96)+'px','--book-text-width':(w-left-right)+'px','--book-column-gap':(left+right+gap)+'px','--book-font':`"${s.font}"`,'--book-size':s.fontSize+'pt','--book-leading':s.leading,'--book-indent':s.indent+'in','--book-spacing':s.spacing+'pt'} as React.CSSProperties}>
 {!writing&&Array.from({length:facing?2:1},(_,k)=>start+k-1).filter(i=>i>=0&&i<total).map(i=><div className="book-sheet" key={i} style={{left:(i+1)*pitch,width:w,height:h}}>{i===0&&s.front?<img src={s.front} alt="Front cover"/>:i<front?null:i===total-1&&s.back?<img src={s.back} alt="Back cover"/>:<>{showGuides&&!preview&&!focus&&Math.abs(i+1-current)<2&&<PageGuides book={s} scale={scale} guides={guides}/>}<div className="book-page-header">{s.header}</div>{s.pageNumbers&&<div className="book-page-number">{i+1-front}</div>}</>}</div>)}
 {!isDoc&&writing&&view.current?.state.doc.firstChild?.type.name==='paragraph'&&<button className="opening-title" title="Edit chapter heading" onClick={()=>{
 const v=view.current;if(!v?.editable)return;
 const tr=v.state.tr.insert(0,schema.nodes.heading.create({level:1},schema.text('Chapter 1')));
 v.dispatch(tr.setSelection(TextSelection.create(tr.doc,1,10)));v.focus();
 }}>Chapter 1</button>}
 <div ref={host} className="book-editor-host" style={{left:(front+1)*pitch+left,top:s.margin*96,width:w-left-right,height:h-2*s.margin*96}}/>
 </div></div></div>
 {!writing&&!focus&&<div className="studio-foot">
 <div className="foot-actions"><button title="Show guides" aria-pressed={showGuides&&!preview} onClick={()=>{setPreview(false);setShowGuides(!showGuides||preview);if(!guides.length)setGuides(['Margins'])}}><Scan size={16}/></button>
 <button title={preview?'Exit preview':'Clean preview'} aria-pressed={preview} onClick={()=>setPreview(!preview)}>{preview?<EyeOff size={16}/>:<Eye size={16}/>}</button></div>
 <BookPager label={label+' navigation'} current={current} total={total} front={front} pages={pages} facing={facing} go={navigate} words={words}/>
 <ViewControls facing={facing} setFacing={changeSpread} zoom={zoom} scale={scale} setZoom={setZoom}/>
 </div>}
 </div>
 {!planning&&desk==='design'&&!focus&&<PageDesign book={s} patch={patch} close={()=>setDesk('')} upload={upload} goCover={side=>navigate(side==='front'?1:total)} guides={showGuides?guides:[]} toggle={toggleGuide}/>}
 {!planning&&isDoc&&desk==='export'&&!focus&&<aside className="book-desk document-output">
 <header><strong>Export document</strong><button aria-label="Close export" onClick={()=>setDesk('')}><X size={14}/></button></header>
 <section><label>Author<input value={s.byline||''} onChange={e=>patch({byline:e.target.value})}/></label>
 <button onClick={word}>Save Word document (.docx)</button>
 <p>Word keeps text and illustrations editable. Comments and planning notes stay in Final Copy.</p></section>
 <section><button onClick={pdf}>Save PDF</button><button onClick={()=>command('preview')}>Print preview</button><button onClick={print}>Print</button></section>
 </aside>}
 {!planning&&desk&&desk!=='design'&&!(isDoc&&desk==='export')&&!focus&&view.current&&<BookDesk section={desk} view={view.current} book={s} words={words} patch={patch} close={()=>setDesk('')}>
 <div className="studio-pdf"><strong>Word manuscript</strong><button onClick={word}>Save DOCX without covers</button><strong>PDF edition</strong>
 <button onClick={pdf}>Reading PDF with covers</button>
 <button onClick={()=>{if(window.desktop)void window.desktop.exportPdf(bookPrintHtml(doc,true),doc.title+' interior').catch(e=>setError(String(e)));else setError('Open the desktop app to export PDF.')}}>Print interior without covers</button>
 <button onClick={()=>{mode(false);setDesk('')}}>Review pages and trim</button></div>
 </BookDesk>}
 {!planning&&<nav className="studio-right">
 {!focus&&<>
 <button title={isDoc?'Page setup':'Page design and trim'} aria-pressed={desk==='design'} onClick={design}><Settings2/></button>
 <button title="Goals & insights" aria-pressed={desk==='goal'} onClick={()=>panel('goal')}><Target/></button>
 <button title="Comments" aria-pressed={desk==='comments'} onClick={()=>panel('comments')}><MessageSquare/></button>
 <button title="Version history" onClick={openHistory}><Clock/></button>
 <button title={findLabel} onClick={()=>command('find')}><Search/></button>
 {writing&&<button title="Formatting" aria-pressed={tools} onClick={()=>showTools(!tools)}><Type/></button>}
 <button title={isDoc?'Add image':'Add illustration'} onMouseDown={e=>e.preventDefault()} onClick={()=>upload('body')}><ImagePlus/></button>
 <button title="Export" aria-pressed={desk==='export'} onClick={()=>panel('export')}><Download/></button>
 </>}
 <button title={focus?'Exit focus':'Focus'} onClick={()=>{setFocus(!focus);showMenu(false)}}>{focus?<Minimize/>:<Maximize/>}</button></nav>}
 </div>
 <BookImages ref={images} view={view.current} doc={doc} book={s} onError={setError}
  onCover={(kind,src)=>{patch({[kind]:src});mode(false);setPage(kind==='front'?1:pages+front+1)}}/>
 </section>
});
