import React from 'react';
import {BookOpen, File, ImagePlus, Minus, Plus, Ruler, Scan, Settings2, X, Grid2x2, ArrowLeftRight} from 'lucide-react';
import {bookFonts} from '../core/book';
import type {BookSettings} from '../core/types';
import {NumericField} from './BookControls';

type Settings={book:BookSettings;patch:(props:Partial<BookSettings>)=>void};
export type Guide='Margins'|'Rulers'|'Baseline';
const styles=[
 {label:'Literary',font:'Georgia',fontSize:11,leading:1.45,indent:.22,spacing:0},
 {label:'Modern',font:'Calibri',fontSize:12,leading:1.45,indent:0,spacing:7},
 {label:'Classic',font:'Times New Roman',fontSize:12,leading:1.4,indent:.25,spacing:0},
 {label:'Storybook',font:'Palatino Linotype',fontSize:17,leading:1.4,indent:0,spacing:11}
];
const bookPresets=['4.25x6.87','5x8','5.5x8.5','6x9','7x10','8x8','8.5x11'];
export function PageDesign({book:s,patch,close,upload,goCover,guides,toggle}:Settings & {
 close:()=>void;upload:(side:'front'|'back')=>void;goCover:(side:'front'|'back')=>void;
 guides:Guide[];toggle:(g:Guide)=>void;
}){
 const labels:Record<string,string>={'8.5x11':'Letter','8.27x11.69':'A4','8.5x14':'Legal','5.83x8.27':'A5'};
 const presets=s.documentMode?Object.keys(labels):bookPresets;
 const label=s.documentMode?'Document':'Book';
 const value=s.width+'x'+s.height;
 return <aside className="book-desk design-desk" aria-label="Page design">
  <header><Settings2 size={16}/><b>Page design</b><button title="Close page design" onClick={close}><X size={15}/></button></header>
  <section>
   <h3>Page size</h3>
   <select aria-label={s.documentMode?'Paper size':'Book trim preset'} value={presets.includes(value)?value:''} onChange={e=>{
    const [width,height]=e.target.value.split('x').map(Number);if(width)patch({width,height})
   }}><option value="" disabled>Custom size</option>{presets.map(p=><option key={p} value={p}>{s.documentMode?labels[p]+' · ':''}{p.replace('x',' × ')} in</option>)}</select>
   <div className="dimensions">
    <label>Width (in)<NumericField aria-label={label+' width'} min="3" max="16" step=".125" value={s.width} onCommit={width=>patch({width})}/></label>
    <button title="Swap width and height" disabled={s.height>16||s.width===s.height} onClick={()=>patch({height:s.width,width:s.height})}><ArrowLeftRight size={14}/></button>
    <label>Height (in)<NumericField aria-label={label+' height'} min="3" max="20" step=".125" value={s.height} onCommit={height=>patch({height})}/></label>
   </div>
   <div className="design-pair">
   {([['margin','Margins (in)',.15,1.25],['gutter','Binding (in)',0,.5]] as const).map(([key,label,min,max])=>
    <label key={key}>{label}<NumericField min={min} max={max} step=".05" value={s[key]} onCommit={v=>patch({[key]:v})}/></label>)}
   </div>
  </section>
  <section>
   <h3>Guides</h3>
   <div className="guide-tools">{([['Margins',Scan],['Rulers',Ruler],['Baseline',Grid2x2]] as const).map(([label,Icon])=>
    <button key={label} aria-pressed={guides.includes(label)} onClick={()=>toggle(label)}><Icon size={16}/>{label}</button>)}</div>
  </section>
  <section>
   <h3>{label} typography</h3>
   {!s.documentMode&&<div className="design-pair style-swatches">{styles.map(({label,...style})=>
    <button key={label} title={'Apply '+label+' to book'} aria-pressed={Object.entries(style).every(([key,v])=>s[key as keyof BookSettings]===v)}
    onClick={()=>patch(style)}><span style={{fontFamily:style.font}}>Aa</span>{label}</button>)}</div>}
   <label>Typeface<select aria-label={s.documentMode?'Page typeface':'Book font'} value={s.font} onChange={e=>patch({font:e.target.value})}>{bookFonts.map(f=><option key={f}>{f}</option>)}</select></label>
   <div className="design-pair">
   {([['fontSize','Size (pt)',8,36,1],['leading','Line spacing',1,2.5,.1],['indent','Indent (in)',0,1,.05],['spacing','Gap (pt)',0,36,1]] as const).map(([key,label,min,max,step])=>
    <label key={key}>{label}<NumericField min={min} max={max} step={step} value={s[key]} onCommit={v=>patch({[key]:v})}/></label>)}
   </div>
  </section>
  <section>
   <h3>Running text</h3>
   <label>Running header<input value={s.header} onChange={e=>patch({header:e.target.value})}/></label>
   <label className="page-number-check"><input type="checkbox" checked={s.pageNumbers} onChange={e=>patch({pageNumbers:e.target.checked})}/>Page numbers</label>
  </section>
  {(!s.documentMode||s.front||s.back)&&<section>
   <h3>Covers</h3>
   <div className="design-pair">{(['front','back'] as const).map(side=>{
    const label=side==='front'?'Front cover':'Back cover';
    return <div key={side} className="cover-well">
      <button style={{aspectRatio:s.width+'/'+s.height}} title={s[side]?'View '+label:'Choose '+label.toLowerCase()} onClick={()=>s[side]?goCover(side):upload(side)}>
       {s[side]?<img src={s[side]} alt={label}/>:<ImagePlus size={20}/>}</button>
      <button aria-label={label+' image'} onClick={()=>upload(side)}>{s[side]?'Replace':label}</button>
      {s[side]&&<button aria-label={'Remove '+label.toLowerCase()} onClick={()=>patch({[side]:undefined})}>Remove</button>}
    </div>
   })}</div>
  </section>}
 </aside>
}
export function ViewControls({facing,setFacing,zoom,scale,setZoom}:{facing:boolean;setFacing:(v:boolean)=>void;zoom:number;scale:number;setZoom:(n:number)=>void}){
 return <div className="view-controls">
  <button title="Single page" aria-pressed={!facing} onClick={()=>setFacing(false)}><File size={16}/></button>
  <button title="Facing pages" aria-pressed={facing} onClick={()=>setFacing(true)}><BookOpen size={16}/></button>
  <button title="Zoom out" disabled={scale<=.15} onClick={()=>setZoom(Math.max(.15,scale-.1))}><Minus size={14}/></button>
  <button title="Fit to window" aria-pressed={!zoom} onClick={()=>setZoom(0)}>{Math.round(scale*100)}% <Scan size={14}/></button>
  <button title="Zoom in" disabled={scale>=3} onClick={()=>setZoom(Math.min(3,scale+.1))}><Plus size={14}/></button>
 </div>
}
export function PageGuides({book:s,scale,guides}:{book:BookSettings;scale:number;guides:Guide[]}){
 return <>
 {guides.includes('Rulers')&&(['width','height'] as const).map(dim=>
  <div aria-hidden key={dim} className={'page-rule rule-'+dim}>
   {Array.from({length:Math.ceil(s[dim]*4)},(_,i)=><i key={i} style={{[dim==='width'?'left':'top']:24*i}}>
     {i%(scale<.36?8:4)===0&&<b style={{fontSize:10/scale}}>{i/4}</b>}
   </i>)}
  </div>)}
 {(guides.includes('Margins')||guides.includes('Baseline'))&&<div aria-hidden className="trim-guide" style={{inset:s.margin+'in '+s.margin+'in '+s.margin+'in '+(s.margin+s.gutter)+'in',outline:guides.includes('Margins')?(1/scale)+'px solid #c660ac70':'none',backgroundImage:guides.includes('Baseline')?'linear-gradient(to top,#5298c945 1px,transparent 1px)':'none',backgroundSize:'100% '+s.fontSize*s.leading+'pt'}}/>}
 </>
}
