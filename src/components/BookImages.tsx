// SPDX-License-Identifier: GPL-3.0-only
import React,{forwardRef,useEffect,useImperativeHandle,useLayoutEffect,useRef,useState} from 'react';
import {AlignCenter,AlignLeft,AlignRight,RefreshCcw,Trash2,X} from 'lucide-react';
import type {EditorView} from 'prosemirror-view';
import {NodeSelection,TextSelection,type Transaction} from 'prosemirror-state';
import {closeHistory} from 'prosemirror-history';
import type {BookSettings,ScreenplayDocument} from '../core/types';
import {exportFdx} from '../core/fdx';
import {imageStyles,pictureAttrs,type Picture} from '../core/bookImage';
import './bookImages.css';

type Cover='front'|'back';
type Target=Cover|'body';
type Draft={picture:Picture;pos:number;editing:boolean};
type Props={
 view:EditorView|null;book:BookSettings;doc:ScreenplayDocument;
 onCover:(kind:Cover,src:string)=>void;
 onError:(message:string)=>void;
};
export type BookImageHandle={pick:(kind:Target)=>void};

function asDataUrl(blob:Blob){
 return new Promise<string>((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result));
  reader.onerror=()=>reject(Error('Could not read the selected image.'));
  reader.readAsDataURL(blob);
 });
}

async function loadImage(file:File,cover:boolean){
 if(file.size>10*1024*1024)throw Error('Choose an image of 10 MB or less.');
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const head=String.fromCharCode(...bytes);
 const type=head.startsWith('\x89PNG')?'png':head.startsWith('\xff\xd8\xff')?'jpeg':
  head.startsWith('GIF8')?'gif':head.startsWith('RIFF')&&head.endsWith('WEBP')?'webp':'';
 if(!type)throw Error('Choose a JPEG, PNG, GIF or WebP image.');
 const blob=file.slice(0,file.size,'image/'+type);
 const bitmap=await createImageBitmap(blob).catch(()=>{throw Error('Cannot decode this image. Try another copy.');});
 try{
  if(bitmap.width*bitmap.height>64_000_000)throw Error('Use an image smaller than 64 megapixels.');
  // Keep JPEG and PNG source bytes. PNG also works with the EPUB and desktop cover readers.
  if(type!=='webp'&&!(cover&&type==='gif'))return asDataUrl(blob);
  const canvas=document.createElement('canvas');
  canvas.width=bitmap.width;canvas.height=bitmap.height;
  const context=canvas.getContext('2d');
  if(!context)throw Error('Cannot convert this image. Try saving it as a PNG first.');
  context.drawImage(bitmap,0,0);
  const src=canvas.toDataURL('image/png');
  if(!src.startsWith('data:image/png;'))throw Error('Could not convert this image to PNG.');
  return src;
 }finally{bitmap.close()}
}

// Include both script and book, plus XML escaping, before committing an image to a working file.
function ensureFits(doc:ScreenplayDocument,book:BookSettings){
 const xml=exportFdx({...doc,settings:{...doc.settings,book}});
 if(new Blob([xml]).size>50*1024*1024)throw Error('This would exceed the 50 MB document limit. Choose a smaller image.');
}

// A block image at the end of a document otherwise traps the caret in a NodeSelection.
function placeImage(view:EditorView,{pos,picture,editing}:Draft,remove:boolean):Transaction {
 const {schema,tr,doc}=view.state;
 closeHistory(tr);
 if(editing){
  const node=doc.nodeAt(pos);
  if(node?.type!==schema.nodes.image)throw Error('The illustration has moved. Select it again.');
  if(remove)tr.delete(pos,pos+node.nodeSize);
  else tr.setNodeMarkup(pos,undefined,{...node.attrs,...picture});
 }else{
  const at=doc.resolve(pos);
  if(at.parent.isTextblock){
   if(!at.parentOffset)pos=at.before();
   else if(at.parentOffset===at.parent.content.size)pos=at.after();
   else{tr.split(pos);pos++}
  }
  tr.insert(pos,schema.nodes.image.create(picture));
 }
 const after=pos+(remove?0:1);
 if(!tr.doc.nodeAt(after)?.isTextblock)tr.insert(after,schema.nodes.paragraph.create());
 return tr.setSelection(TextSelection.create(tr.doc,after+1)).scrollIntoView();
}

export const BookImages=forwardRef<BookImageHandle,Props>(function BookImages(props,ref){
 const {view,book}=props;
 const latest=useRef(props);latest.current=props;
 const input=useRef<HTMLInputElement>(null);
 const target=useRef<Target|'replace'>('body');
 const [draft,setDraft]=useState<Draft>();
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);
 const opened=!!draft;
 function pick(kind:Target|'replace'){
  if(!view?.editable||busy)return;
  target.current=kind;
  input.current?.click();
 }
 useImperativeHandle(ref,()=>({pick}));
 useLayoutEffect(()=>{
  const el=dialog.current;
  if(!opened||!el)return;
  el.showModal();
  return ()=>el.close();
 },[opened]);
 function close(){
  setDraft(undefined);setError('');
  requestAnimationFrame(()=>{if(view&&!view.isDestroyed)view.focus()});
 }
 async function choose(file:File,kind:Target|'replace',at?:number){
  if(!view?.editable||busy)return;
  setError('');latest.current.onError('');setBusy(true);
  const before=view.state.doc;
  try{
   const cover=kind==='front'||kind==='back';
   const src=await loadImage(file,cover);
   if(view.isDestroyed)return;
   if(cover){
    const {doc,book,onCover}=latest.current;
    ensureFits(doc,{...book,[kind]:src});
    onCover(kind,src);
   }else if(kind==='replace'){
    setDraft(old=>old&&{...old,picture:{...old.picture,src}});
   }else{
    const pos=at!==undefined&&before===view.state.doc?at:view.state.selection.to;
    setDraft({editing:false,pos,picture:{src,alt:'',caption:'',align:'center',width:80}});
   }
  }catch(e){
   const message=e instanceof Error?e.message:'Cannot read the image.';
   if(kind==='replace')setError(message);else latest.current.onError(message);
  }finally{setBusy(false)}
 }
 function apply(remove=false){
  if(!view?.editable||!draft||busy)return;
  try{
   const tr=placeImage(view,draft,remove);
   if(!remove)ensureFits(props.doc,{...book,content:tr.doc.toJSON()});
   view.dispatch(tr);close();
  }catch(e){setError(e instanceof Error?e.message:'Cannot place the illustration.')}
 }
 useEffect(()=>{
  if(!view||!view.editable||busy||opened)return;
  const target=view.dom.closest<HTMLElement>('.book-viewport')??view.dom;
  function edit(pos:number){
   const node=view!.state.doc.nodeAt(pos);
   if(node?.type.name==='image')setDraft({editing:true,pos,picture:pictureAttrs(node.attrs)});
  }
  function click(e:MouseEvent){
   const figure=(e.target as Element).closest('figure.book-illustration');
   if(!figure)return;
   view!.state.doc.forEach((n,pos)=>{if(n.type.name==='image'&&view!.nodeDOM(pos)===figure)edit(pos)});
  }
  function key(e:KeyboardEvent){
   const sel=view!.state.selection;
   if(e.key==='Enter'&&sel instanceof NodeSelection&&sel.node.type.name==='image'){
    e.preventDefault();e.stopPropagation();edit(sel.from);
   }
  }
  function paste(e:ClipboardEvent){
   const file=e.clipboardData?.files[0];
   if(!file?.type.startsWith('image/'))return;
   e.preventDefault();e.stopPropagation();
   void choose(file,'body');
  }
  function over(e:DragEvent){
   if(e.dataTransfer?.types.includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy'}
  }
  function drop(e:DragEvent){
   const file=e.dataTransfer?.files[0];
   if(!file)return;
   e.stopPropagation();e.preventDefault();
   const at=view!.posAtCoords({left:e.clientX,top:e.clientY})?.pos;
   void choose(file,'body',at);
  }
  target.addEventListener('drop',drop,true);target.addEventListener('dragover',over,true);
  target.addEventListener('paste',paste,true);target.addEventListener('keydown',key,true);
  target.addEventListener('click',click);
  return ()=>{
   target.removeEventListener('drop',drop,true);target.removeEventListener('dragover',over,true);
   target.removeEventListener('paste',paste,true);target.removeEventListener('keydown',key,true);
   target.removeEventListener('click',click);
  };
 },[view,busy,opened]);
 const picture=draft?.picture;
 function change(values:Partial<Picture>){
  setDraft(old=>old&&{...old,picture:{...old.picture,...values}});
 }
 const previewWidth=picture?.width?picture.width+'%':'auto';
 return <>
  <input ref={input} type="file" hidden aria-label="Choose illustration file" accept="image/png,image/jpeg,image/gif,image/webp"
   onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void choose(file,target.current)}}/>
  {draft&&picture&&<dialog className="illustration-dialog" ref={dialog} aria-labelledby="illustration-title"
    onCancel={e=>{e.preventDefault();if(!busy)close()}} onKeyDown={e=>e.stopPropagation()}>
   <form onSubmit={e=>{e.preventDefault();apply()}}>
    <header><h2 id="illustration-title">{draft.editing?'Edit illustration':'Insert illustration'}</h2>
     <button type="button" aria-label="Close illustration" disabled={busy} onClick={close}><X size={16}/></button>
    </header>
    <div className="illustration-settings">
     <div className="illustration-stage">
      <figure style={{textAlign:picture.align}}>
       <img src={picture.src} alt="Preview" style={{alignSelf:imageStyles(picture).alignSelf,width:previewWidth,objectPosition:picture.align+' center'}}/>
       {picture.caption&&<figcaption>{picture.caption}</figcaption>}
      </figure>
      <button type="button" disabled={busy} onClick={()=>pick('replace')}><RefreshCcw size={14}/>{busy?'Loading…':'Replace image'}</button>
     </div>
     <div className="illustration-fields">
      <label><span>Width <output>{picture.width?previewWidth:'Original'}</output></span>
       <input aria-label="Image width" type="range" min="10" max="100" value={picture.width??100} onChange={e=>change({width:+e.target.value})}/>
      </label>
      <div className="illustration-align" role="group" aria-label="Image alignment">
       {([['left',AlignLeft],['center',AlignCenter],['right',AlignRight]] as const).map(([align,Icon])=>
        <button key={align} type="button" aria-label={'Align image '+align} aria-pressed={picture.align===align} onClick={()=>change({align})}><Icon size={17}/></button>)}
      </div>
      <label>Caption<input type="text" placeholder="Optional caption" value={picture.caption} onChange={e=>change({caption:e.target.value})}/></label>
      <label>Image description<textarea rows={3} placeholder="Describe the image for screen readers" value={picture.alt} onChange={e=>change({alt:e.target.value})}/></label>
     </div>
    </div>
    {error&&<p role="alert">{error}</p>}
    <footer>
     {draft.editing&&<button type="button" className="remove-picture" disabled={busy} onClick={()=>apply(true)}><Trash2 size={14}/>Remove image</button>}
     <button type="button" disabled={busy} onClick={close}>Cancel</button>
     <button type="submit" disabled={busy} className="apply-picture">{draft.editing?'Apply changes':'Insert'}</button>
    </footer>
   </form>
  </dialog>}
 </>;
});
