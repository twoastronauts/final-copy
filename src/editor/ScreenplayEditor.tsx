import {watermarkHtml} from '../core/printDesign';
import {Carriage} from './Carriage';
import React, {forwardRef,useEffect,useImperativeHandle,useRef,useMemo} from 'react';
import {Schema,Node as PMNode,Fragment,Slice} from 'prosemirror-model';
import {EditorState,TextSelection,Plugin} from 'prosemirror-state';
import {EditorView} from 'prosemirror-view';
import {keymap} from 'prosemirror-keymap';
import {screenplaySpelling} from './spelling';
import {history,undo,redo,closeHistory} from 'prosemirror-history';
import {baseKeymap,toggleMark} from 'prosemirror-commands';
import {Paragraph,ScreenplayDocument,TextMark} from '../core/types';
import {screenplayDecorations,editorLayout,PAGE_GAP} from './pagination';
import {paginate} from '../core/layout';
import {TypingMenu} from './TypingMenu';
import {reformat,typingHint} from './typing';
import './typing.css';

const schema = new Schema({
 nodes:{doc:{content:'paragraph+'},paragraph:{content:'text*',group:'block',attrs:{id:{default:''},kind:{default:'Action'},meta:{default:{}}},parseDOM:[{tag:'p',getAttrs:(dom:any)=>({id:crypto.randomUUID(),kind:dom.dataset.kind||'Action'})}],toDOM(node){return ['p',{'data-kind':node.attrs.kind,'data-id':node.attrs.id},0];}},text:{group:'inline'}},
 marks:{bold:{parseDOM:[{tag:'strong'},{tag:'b'}],toDOM:()=>['strong',0]},italic:{parseDOM:[{tag:'em'},{tag:'i'}],toDOM:()=>['em',0]},underline:{parseDOM:[{tag:'u'}],toDOM:()=>['u',0]},strike:{parseDOM:[{tag:'s'},{tag:'del'}],toDOM:()=>['s',0]},textStyle:{attrs:{color:{default:null},font:{default:null},size:{default:null},revisionId:{default:null}},toDOM(mark){return ['span',{style:`${mark.attrs.color?'color:'+mark.attrs.color+';':''}${mark.attrs.font?'font-family:'+mark.attrs.font+';':''}${mark.attrs.size?'font-size:'+mark.attrs.size+'pt;':''}`},0];},parseDOM:[{tag:'span[style]',getAttrs:(dom:any)=>({color:dom.style.color||null,font:dom.style.fontFamily||null,size:parseFloat(dom.style.fontSize)||null})}]}}
});

function paragraphNode(p:Paragraph){
 const boundaries=[...new Set([0,p.text.length,...p.marks.flatMap(m=>[Math.max(0,m.from),Math.min(p.text.length,m.to)])])].sort((a,b)=>a-b);
 const content=[];
 for(let i=0;i<boundaries.length-1;i++){const from=boundaries[i],to=boundaries[i+1];if(to<=from)continue;const marks=p.marks.filter(m=>m.from<=from&&m.to>=to);const attrs=Object.assign({},...marks);const pmMarks=[];for(const k of ['bold','italic','underline','strike'])if(attrs[k])pmMarks.push(schema.marks[k].create());if(attrs.color||attrs.font||attrs.size||attrs.revisionId)pmMarks.push(schema.marks.textStyle.create(attrs));content.push(schema.text(p.text.slice(from,to),pmMarks));}
 const {id,kind,text,marks,...meta}=p;
 return schema.nodes.paragraph.create({id,kind,meta},content);
}
function toDoc(paragraphs:Paragraph[]){return schema.node('doc',null,(paragraphs.length?paragraphs:[{id:crypto.randomUUID(),kind:'Action',text:'',marks:[]}]).map(paragraphNode));}
function fromDoc(doc:PMNode):Paragraph[]{const result:Paragraph[]=[];doc.forEach(node=>{const marks:TextMark[]=[];node.forEach((child,offset)=>{if(!child.marks.length)return;const m:TextMark={from:offset,to:offset+child.nodeSize};for(const pm of child.marks){if(pm.type.name==='textStyle'){for(const [k,v] of Object.entries(pm.attrs))if(v!=null)(m as any)[k]=v;}else (m as any)[pm.type.name]=true;}marks.push(m);});result.push({...node.attrs.meta,id:node.attrs.id||crypto.randomUUID(),kind:node.attrs.kind,text:node.textContent,marks});});return result;}


export interface EditorHandle {
 command(name:string):void;
 setKind(kind:string):void;
 insertText(text:string):void;
 selectParagraph(id:string,offset?:number):void;
 selectedText():string;
 focus():void;
}
interface Props {
 document:ScreenplayDocument;
 onChange:(paragraphs:Paragraph[])=>void;
 onSelection:(id:string,kind:string,hint:string,page:string,selectedText:string)=>void;
 zoom:number;
 suggestions:boolean;
 typewriter:boolean;
}
// Switching panels or documents releases the DOM view. Reattach history and selection
// only when those very paragraphs are still owned by an open document.
const sessions = new WeakMap<Paragraph[],{state:EditorState; scrollTop:number}>();

function normalizedInput(text:string,before:string,kind:string,uppercase:boolean) {
 if (uppercase) return text.toUpperCase();
 if ((kind==='Dialogue' || kind==='Action') && /^(?:\s*|[\s\S]*[.!?]["'”’)]*\s+)$/u.test(before))
  return text.replace(/^([“"']?)(\p{Ll})/u,(_match,quote,first)=>quote+first.toUpperCase());
 return text;
}

export const ScreenplayEditor=forwardRef<EditorHandle,Props>(function ScreenplayEditor({document:script,onChange,onSelection,zoom,typewriter,suggestions},ref) {
 const typingMenu=useRef<TypingMenu|null>(null);
 const host=useRef<HTMLDivElement>(null),viewRef=useRef<EditorView|null>(null);
 const propsRef=useRef({script,onChange,onSelection,typewriter});
 propsRef.current={script,onChange,onSelection,typewriter};
 const last=useRef('');
 const synced=useRef(script.paragraphs);
 function emit(view:EditorView) {
  const {$head}=view.state.selection;
  if (!$head.parent.isTextblock) return;
  const doc=propsRef.current.script;
  const id=$head.parent.attrs.id;
  const layout=editorLayout(view.state,doc);
  let page=layout.paragraphPages[id] || layout.pages[0]?.label || '1';
  for (let i=layout.pages.length-1;i>=0;i--) {
   if (layout.pages[i].lines.some(line=>!line.continued && line.paragraphId===id && line.from<=$head.parentOffset)) {
    page=layout.pages[i].label;break;
   }
  }
  propsRef.current.onSelection(id,$head.parent.attrs.kind,typingHint(view.state,doc.settings),page,view.state.doc.textBetween(view.state.selection.from,view.state.selection.to,' '));
 }
 useImperativeHandle(ref,()=>({
  command(name){
   const v=viewRef.current;if(!v)return;
   if(name==='undo')undo(v.state,v.dispatch);
   else if(name==='redo')redo(v.state,v.dispatch);
   else if(name==='sprint-break'){
    // Keep selected text intact and resume writing at the end of the selection.
    const tr=v.state.tr, {$to}=tr.selection, node=$to.parent;
    const pos=$to.pos, attrs=node.attrs;
    let target=pos;
    if($to.parentOffset===0 && node.content.size){
     // Keep the existing paragraph ID, scene number and links with the text.
     if(!$to.before()){
      tr.insert(0,node.type.create({id:crypto.randomUUID(),kind:'Action',meta:{}}));
      target+=2;
     }
     tr.setNodeMarkup(target-1,undefined,{...attrs,meta:{...attrs.meta,pageBreakBefore:true}});
    }else{
     const next=propsRef.current.script.settings.elements[attrs.kind]?.next;
     const kind=node.content.size && $to.parentOffset===node.content.size ? next || 'Action' : attrs.kind;
     tr.split(pos,1,[{type:node.type,attrs:{id:crypto.randomUUID(),kind,meta:{pageBreakBefore:true}}}]);
     target+=2;
    }
    v.dispatch(tr.setSelection(TextSelection.create(tr.doc,target)).scrollIntoView());
   }
   else if(schema.marks[name])toggleMark(schema.marks[name])(v.state,v.dispatch);
   else if(name==='select-all')v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc,1,v.state.doc.content.size-1)));
   v.focus();
  },
  setKind(kind){const v=viewRef.current;if(v){v.dispatch(reformat(v.state.tr,kind));v.focus();}},
  insertText(text){const v=viewRef.current;if(v){v.dispatch(v.state.tr.insertText(text).scrollIntoView());v.focus();}},
  selectParagraph(id,offset=0){
   const v=viewRef.current;if(!v)return;
   v.state.doc.forEach((n,pos)=>{if(n.attrs.id===id)v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc,pos+1+Math.min(n.content.size,Math.max(0,offset)))).scrollIntoView());});v.focus();
  },
  selectedText(){const v=viewRef.current;return v?v.state.doc.textBetween(v.state.selection.from,v.state.selection.to,'\n'):'';},
  focus(){viewRef.current?.focus();}
 }));

 useEffect(()=>{
  if(!host.current)return;
  const doc=propsRef.current.script;
  const scroller=host.current.closest<HTMLElement>('.workspace-scroll');
  const previous=sessions.get(doc.paragraphs);
  let menu:TypingMenu;
  let compositionStart:number|undefined;
  let compositionTimer:number|undefined;
  const decorations=new Plugin({props:{decorations(state){return screenplayDecorations(state,propsRef.current.script);}}});
  const ids=new Plugin({appendTransaction(transactions,_old,state) {
   if(!transactions.some(tr=>tr.docChanged))return null;
   const used=new Set<string>();
   const tr=state.tr;
   state.doc.forEach((p,pos)=>{
    let id=p.attrs.id;
    if (!id || used.has(id)) {
     id=crypto.randomUUID();tr.setNodeMarkup(pos,undefined,{...p.attrs,id});
    }
    used.add(id);
   });
   return tr.steps.length ? tr : null;
  }});
  const boundary=(end:boolean,extend:boolean)=>(state:EditorState,dispatch?:EditorView['dispatch'])=>{
   const pos=end?state.doc.content.size-1:1;
   dispatch?.(state.tr.setSelection(TextSelection.create(state.doc,extend?state.selection.anchor:pos,pos)).scrollIntoView());
   return true;
  };
  const plugins=[...(window.desktop?.checkWords?[screenplaySpelling()]:[]),history(),keymap({'Mod-End':boundary(true,false),'Mod-Home':boundary(false,false),'Mod-Shift-End':boundary(true,true),'Mod-Shift-Home':boundary(false,true),'Mod-z':undo,'Mod-y':redo,'Mod-Shift-z':redo,'Mod-b':toggleMark(schema.marks.bold),'Mod-i':toggleMark(schema.marks.italic),'Mod-u':toggleMark(schema.marks.underline)}),keymap(baseKeymap),decorations,ids];
  const view=new EditorView(host.current,{
   state:previous?.state.reconfigure({plugins}) || EditorState.create({schema,doc:toDoc(doc.paragraphs),plugins}),
   attributes:{class:'screenplay-text',role:'textbox','aria-label':'Screenplay editor','aria-multiline':'true',spellcheck:window.desktop?.checkWords?'false':'true'},
   handleKeyDown:(_view,event)=>menu.key(event),
   handleTextInput(v,from,to,text){
    if(v.composing || compositionStart!==undefined)return false;
    const $from=v.state.doc.resolve(from);
    const p=$from.parent, kind=p.attrs.kind;
    const before=p.textContent.slice(0,$from.parentOffset);
    const after=p.textContent.slice($from.parentOffset);
    const tr=v.state.tr;
    if (from===to && kind==='Parenthetical' && text===')' && after===')') {
     v.dispatch(tr.setSelection(TextSelection.create(tr.doc,from+1)));return true;
    }
    if (from===to && kind==='Parenthetical' && before==='(' && after===')' && text==='(') return true;
    const settings=propsRef.current.script.settings;
    if (kind==='Character' && text==='(' && before && !/\s$/.test(before) && !after) text=' (';
    const input=normalizedInput(text,before,kind,settings.elements[kind]?.uppercase || false);
    tr.insertText(input,from,to);
    const value=tr.selection.$from.parent.textContent;
    if (kind==='Action' && /^(int|ext|i\/e)\.$/i.test(value)) {
     const pos=tr.selection.$from.start();
     tr.setNodeMarkup(pos-1,undefined,{...p.attrs,kind:'Scene Heading'});
     tr.insertText(value.toUpperCase(),pos,pos+value.length);
    }
    v.dispatch(tr.scrollIntoView());
    menu.suggest();
    return true;
   },
   clipboardTextParser(text,$context){
    const kind=$context.parent.attrs.kind || 'Action';
    const uppercase=propsRef.current.script.settings.elements[kind]?.uppercase;
    const marks=$context.marks();
    const lines=text.replace(/\r\n?/g,'\n').split('\n');
    return Slice.maxOpen(Fragment.fromArray(lines.map(line=>schema.nodes.paragraph.create(
     {id:crypto.randomUUID(),kind,meta:{}},line ? schema.text(uppercase?line.toUpperCase():line,marks) : undefined
    ))));
   },
   handleDOMEvents:{
    compositionstart(v){compositionStart=v.state.selection.from;menu.hide();return false;},
    compositionend(v){
     const start=compositionStart; compositionStart=undefined;
     // Let ProseMirror commit the IME transaction before applying the element's case.
     window.clearTimeout(compositionTimer);
     compositionTimer=window.setTimeout(()=>{
      if(start===undefined || v.isDestroyed || v.composing)return;
      const {$from,empty}=v.state.selection;
      if(!empty || start<$from.start() || start>$from.pos)return;
      const kind=$from.parent.attrs.kind, before=$from.parent.textContent.slice(0,start-$from.start());
      const inserted=v.state.doc.textBetween(start,$from.pos);
      const value=normalizedInput(inserted,before,kind,!!propsRef.current.script.settings.elements[kind]?.uppercase);
      if(inserted!==value)v.dispatch(v.state.tr.insertText(value,start,$from.pos));
      menu.suggest();
     },30);
     return false;
    },
    blur(){menu.hide();return false;}
   },
   dispatchTransaction(tr){
    if(tr.getMeta('uiEvent')==='paste')closeHistory(tr);
    const previousSelection=view.state.selection;
    const next=view.state.apply(tr);view.updateState(next);
    if(tr.docChanged||!next.selection.eq(previousSelection))menu?.hide();
    if(tr.docChanged && !tr.getMeta('externalUpdate')){
     const paragraphs=fromDoc(next.doc);
     last.current=JSON.stringify(paragraphs);propsRef.current.onChange(paragraphs);
    }
    emit(view);
    if(propsRef.current.typewriter && tr.docChanged && !tr.getMeta('externalUpdate') && scroller){
     const coords=view.coordsAtPos(next.selection.from);
     const rect=scroller.getBoundingClientRect();
     scroller.scrollBy({top:coords.top-rect.top-rect.height/2,behavior:'smooth'});
    }
   }
  });
  menu=new TypingMenu(view,()=>propsRef.current.script.settings);
  typingMenu.current=menu;
  viewRef.current=view;
  synced.current=doc.paragraphs;
  last.current=JSON.stringify(doc.paragraphs);
  view.focus();if(scroller)scroller.scrollTop=previous?.scrollTop || 0;
  emit(view);
  return ()=>{
   sessions.set(synced.current,{state:view.state,scrollTop:scroller?.scrollTop||0});
   window.clearTimeout(compositionTimer);
   typingMenu.current=null;menu.destroy();view.destroy();viewRef.current=null;
  };
 },[script.id]);

 useEffect(()=>{
  const v=viewRef.current;if(!v)return;
  const serialized=JSON.stringify(script.paragraphs);
  if(serialized!==last.current){
   const next=toDoc(script.paragraphs),prev=v.state.selection;
   const tr=v.state.tr.replaceWith(0,v.state.doc.content.size,next.content).setMeta('addToHistory',false).setMeta('externalUpdate',true);
   const pos=(old:typeof prev.$from)=>{
    let found:number|undefined;
    tr.doc.forEach((p,start)=>{if(p.attrs.id===old.parent.attrs.id)found=start+1+Math.min(old.parentOffset,p.content.size);});
    return found ?? Math.max(1,Math.min(old.pos,tr.doc.content.size-1));
   };
   tr.setSelection(TextSelection.between(tr.doc.resolve(pos(prev.$anchor)),tr.doc.resolve(pos(prev.$head))));
   last.current=serialized;v.dispatch(tr);
  }else{
   v.updateState(v.state);emit(v);
  }
  synced.current=script.paragraphs;
 },[script.paragraphs,script.settings,script.notes]);

 useEffect(()=>{typingMenu.current?.setSuggestions(suggestions);},[suggestions,script.id]);
 const layout=useMemo(()=>paginate(script,{editing:true}),[script.paragraphs,script.settings]);
 const s=script.settings;
 const mark=watermarkHtml(s,layout.width,layout.height);
 const paperStyle={
  width:layout.width+'pt',minHeight:(layout.pages.length*layout.height+(layout.pages.length-1)*PAGE_GAP)+'pt',
  padding:s.marginTop+'pt '+s.marginRight+'pt '+s.marginBottom+'pt '+s.marginLeft+'pt',
  fontFamily:'"'+s.font+'", "Courier Prime", monospace',fontSize:s.fontSize+'pt',lineHeight:layout.lineHeight+'pt',
  '--sheet-height':layout.height+'pt','--sheet-stride':(layout.height+PAGE_GAP)+'pt',
  '--paper-left':s.marginLeft+'pt','--paper-right':s.marginRight+'pt',
  '--paper-top':s.marginTop+'pt','--paper-bottom':s.marginBottom+'pt','--script-leading':layout.lineHeight+'pt'
 } as React.CSSProperties;
 const fieldText=(value:string,label:string)=>value.replace(/\{title\}/g,script.title).replace(/\{page\}/g,label).replace(/\{date\}/g,new Date().toLocaleDateString());
 return <div className="editor-scale" style={{zoom:zoom/100}}>
  <div className="editor-paper paginated-editor" style={paperStyle}>
   <div className="page-backgrounds" aria-hidden="true">{layout.pages.map((page,i)=><div key={i} className="paper-page" style={{top:(i*(layout.height+PAGE_GAP))+'pt',height:layout.height+'pt'}}>
    {mark&&<div className="sheet-mark" dangerouslySetInnerHTML={{__html:mark}}/>}
    <div className="paper-header">{i>0||s.headerFirstPage?fieldText(s.header,page.label):''}</div>
    <div className="paper-footer">{i>0||s.footerFirstPage!==false?fieldText(s.footer,page.label):''}</div>
   </div>)}</div>
   <div ref={host} className="editor-content"/>{typewriter&&<Carriage editor={viewRef}/>}
  </div>
 </div>;
});



