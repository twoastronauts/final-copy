// SPDX-License-Identifier: GPL-3.0-only
import {Plugin, PluginKey} from 'prosemirror-state';
import {Decoration, DecorationSet} from 'prosemirror-view';


export function screenplayWords(text:string) {
 const words:{word:string;from:number;to:number}[]=[];
 for(const m of text.matchAll(/\b(?:INT\.|EXT\.|I\/E\.|V\.O\.|O\.S\.|O\.C\.)|[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*/giu)){
  const raw=m[0];
  if(raw.endsWith('.')||raw.length>100)continue;
  words.push({word:raw.replaceAll('’',"'"),from:m.index!,to:m.index!+raw.length});
 }
 return words;
}
export function screenplaySpelling(){
 const key=new PluginKey<DecorationSet>('screenplaySpelling');
 const api=window.desktop!;
 return new Plugin({
  key,
  state:{init:()=>DecorationSet.empty,apply(tr,previous){return tr.getMeta(key)??(tr.docChanged?DecorationSet.empty:previous);}},
  props:{decorations:s=>key.getState(s),handleDOMEvents:{contextmenu(view,event){
   const el=(event.target as HTMLElement).closest<HTMLElement>('[data-misspelled]');
   if(!el)return false;
   const doc=view.state.doc, pos=view.posAtDOM(el,0);
   const mark=key.getState(view.state)?.find(pos,pos+1).find(d=>d.spec.word===el.dataset.misspelled);
   if(!mark)return false;
   event.preventDefault();
   void api.spellingMenu(mark.spec.word).then(choice=>{
    if(choice===null||view.isDestroyed||view.state.doc!==doc)return;
    if(choice===''){view.dispatch(view.state.tr.setMeta(key,key.getState(view.state)!.remove(key.getState(view.state)!.find(undefined,undefined,s=>s.word===mark.spec.word))));return;}
    view.dispatch(view.state.tr.insertText(choice,mark.from,mark.to));
   });return true;
  }}},
  view(view){
   let timer:ReturnType<typeof setTimeout>, generation=0, alive=true;

   const schedule=()=>{clearTimeout(timer);const generationAtStart=++generation;
    timer=setTimeout(async()=>{
     const doc=view.state.doc;
     const occurrences:{word:string;from:number;to:number}[]=[];
     doc.forEach((p,pos)=>{for(const w of screenplayWords(p.textContent))occurrences.push({...w,from:pos+1+w.from,to:pos+1+w.to});});
     const known=new Set(['cel','mic']);
     doc.forEach(p=>{
      if(p.attrs.kind!=='Character')return;
      const name=p.textContent.replace(/\([^)]*\)/g,'');
      for(const token of screenplayWords(name))known.add(token.word.toLowerCase());
     });
     const vocabulary=[...new Set(occurrences.map(w=>w.word))].filter(word=>!known.has(word.toLowerCase())),wrong=new Set<string>();
     try{for(let i=0;i<vocabulary.length;i+=1024){
      for(const w of await api.checkWords(vocabulary.slice(i,i+1024)))wrong.add(w);
      if(!alive||generation!==generationAtStart)return;
     }
     if(!alive||doc!==view.state.doc)return;

     view.dispatch(view.state.tr.setMeta(key,DecorationSet.create(doc,occurrences.filter(w=>wrong.has(w.word)).map(w=>Decoration.inline(w.from,w.to,{class:'script-misspelling','data-misspelled':w.word},{word:w.word})))));
     }catch{/* Dictionary service unavailable. Retry after the next edit. */}
    },350);
   };
   schedule();return {update(v,prev){if(v.state.doc!==prev.doc)schedule();},destroy(){alive=false;clearTimeout(timer);}};
  }
 });
}
