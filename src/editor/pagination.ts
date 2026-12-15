// SPDX-License-Identifier: GPL-3.0-only
import type {Node as PMNode} from 'prosemirror-model';
import type {EditorState} from 'prosemirror-state';
import {Decoration,DecorationSet} from 'prosemirror-view';
import {paginate} from '../core/layout';
import type {LayoutMap, LayoutLine, Paragraph, ScreenplayDocument} from '../core/types';

export const PAGE_GAP=18;

interface EditorGeometry {
 settings:ScreenplayDocument['settings'];
 layout:LayoutMap;
 decorations?:DecorationSet;
 notes?:ScreenplayDocument['notes'];
}

const geometryCache=new WeakMap<PMNode,EditorGeometry>();

function geometry(state:EditorState,script:ScreenplayDocument) {
 const cached=geometryCache.get(state.doc);
 if(cached?.settings===script.settings)return cached;
 const paragraphs:Paragraph[]=[];
 state.doc.forEach(node=>paragraphs.push({
  ...node.attrs.meta, id:node.attrs.id, kind:node.attrs.kind, text:node.textContent, marks:[]
 }));
 const result:EditorGeometry={settings:script.settings,layout:paginate({...script,paragraphs},{editing:true})};
 geometryCache.set(state.doc,result);
 return result;
}

export function editorLayout(state:EditorState,script:ScreenplayDocument) {
 return geometry(state,script).layout;
}

function softBreak() {
 const br=document.createElement('br');
 br.setAttribute('aria-hidden','true');
 return br;
}

function pageGap(height:number,labels:{line:LayoutLine;top:number}[],left:number) {
 const gap=document.createElement('span');
 gap.className='derived-page-gap';
 gap.style.height=height+'pt';
 gap.setAttribute('aria-hidden','true');
 for(const {line,top} of labels) {
  const label=document.createElement('span');
  label.className='continuation-label';
  label.style.top=top+'pt';
  label.style.left=(line.x-left)+'pt';
  label.textContent=line.text;
  gap.appendChild(label);
 }
 return gap;
}

export function screenplayDecorations(state:EditorState,script:ScreenplayDocument) {
 const cached=geometry(state,script);
 if(cached.decorations&&cached.notes===script.notes)return cached.decorations;
 const {layout}=cached;
 const settings=script.settings;
 const noted=new Set(script.notes.filter(note=>!note.resolved).map(note=>note.paragraphId));
 const nodes=new Map<string,{pos:number;node:PMNode}>();
 state.doc.forEach((node,pos)=>nodes.set(node.attrs.id,{node,pos}));
 const decorations:Decoration[]=[];
 let previous:LayoutLine|undefined;
 let previousY=0;
 let labels:{line:LayoutLine;top:number}[]=[];
 for(const page of layout.pages) {
  const pageTop=(page.number-1)*(layout.height+PAGE_GAP);
  for(const line of page.lines) {
   const y=pageTop+line.y;
   if(line.continued) {
    labels.push({line,top:y});
    continue;
   }
   const entry=nodes.get(line.paragraphId);
   if(!entry)continue;
   const {node,pos}=entry;
   if(previous?.paragraphId!==line.paragraphId) {
    const meta=node.attrs.meta;
    const style=settings.elements[node.attrs.kind]||settings.elements.Action;
    const revision=script.revisionSets.find(r=>r.id===meta.revisionId);
    const css=[revision&&/^#[0-9a-f]{6}$/i.test(revision.color)?"--revision-color:"+revision.color:"",
     'top:'+(y-settings.marginTop)+'pt',meta.dualDialogue?'left:'+(line.x-settings.marginLeft)+'pt;width:'+line.width+'pt;right:auto':'left:'+style.left+'pt;right:'+style.right+'pt',
     'text-align:'+(style.alignment?.toLowerCase()==='full'?'justify':style.alignment?.toLowerCase()||'left'),
     style.firstIndent?'text-indent:'+style.firstIndent+'pt':'',style.italic?'font-style:italic':'',style.bold?'font-weight:bold':'',
     style.underline?'text-decoration:underline':'',style.fontSize?'font-size:'+style.fontSize+'pt':'',
     style.font?'font-family:"'+style.font.replace(/[^\p{L}\p{N} _-]/gu,'')+'","Courier Prime",monospace':'',
     style.uppercase?'text-transform:uppercase':'',meta.omitted?'opacity:.45;text-decoration:line-through':''
    ].filter(Boolean).join(';');
    const notes=script.notes.filter(n=>!n.resolved&&n.paragraphId===line.paragraphId);
    if(notes.length)decorations.push(Decoration.widget(pos+1,()=>{
      const marker=document.createElement('span');marker.className='script-note-marker';marker.contentEditable='false';marker.tabIndex=0;marker.setAttribute('aria-label','Script note');
      const tip=document.createElement('span');tip.className='script-note-tooltip';tip.setAttribute('role','tooltip');tip.textContent=notes.map(n=>n.text).join('\n\n');marker.appendChild(tip);return marker;
    },{side:-1,key:'note/'+notes.map(n=>n.id+n.text).join('/')}));
    decorations.push(Decoration.node(pos,pos+node.nodeSize,{
     style:css,class:[noted.has(line.paragraphId)&&'has-note',meta.bookmark&&'has-bookmark',meta.revisionId&&'has-revision'].filter(Boolean).join(' '),
     'data-scene-number':settings.showSceneNumbers&&node.attrs.kind==='Scene Heading'?meta.sceneNumber||'':'','data-lock':meta.lockedPage||''
    }));
   } else if(previous.kind!=='Image') {
    const height=y-previousY-layout.lineHeight;
    if(height>0.01) {
     const items=labels.map(({line,top})=>({line,top:top-previousY-layout.lineHeight}));
     const key=[line.from,height,line.x,...items.map(item=>[item.top,item.line.x,item.line.text])].join('/');
     decorations.push(Decoration.widget(pos+1+line.from,()=>pageGap(height,items,line.x),{side:-1,key:'page/'+key}));
    } else if(node.textContent[line.from-1]!=='\n') {
     decorations.push(Decoration.widget(pos+1+line.from,softBreak,{side:-1,key:'wrap'}));
    }
   }
   if(line.kind==='Image'&&/^data:image\/(png|jpeg|gif|webp);base64,/.test(node.attrs.meta.image)) {
    decorations.push(Decoration.widget(pos+1,()=>{
     const box=document.createElement('span');
     box.className='script-image';
     const img=document.createElement('img');
     img.src=node.attrs.meta.image;
     img.alt=node.textContent;
     box.appendChild(img);
     return box;
    },{side:-1,key:node.attrs.meta.image}));
   }
   labels=[];
   previous=line;
   previousY=y;
  }
 }
 cached.decorations=DecorationSet.create(state.doc,decorations);
 cached.notes=script.notes;
 return cached.decorations;
}
