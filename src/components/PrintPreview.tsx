// SPDX-License-Identifier: GPL-3.0-only
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Printer,Download} from 'lucide-react';
import {printHtml} from '../core/layout';
import {fonts} from '../core/printDesign';
import type {DesignProps} from './TitleEditor';
import type {ScreenplayDocument} from '../core/types';

function Proof({doc,zoom='fit',compact=false}:{doc:ScreenplayDocument;zoom?:string;compact?:boolean}){
 const frame=useRef<HTMLIFrameElement>(null);
 const [scale,setScale]=useState(.5);
 useEffect(()=>{
  const el=frame.current!;
  const observe=new ResizeObserver(([{contentRect:r}])=>{
   const w=doc.settings.paper==='A4'?595.28:612,h=doc.settings.paper==='A4'?841.89:792;
   const x=(r.width-32)*.75/w,y=(r.height-30)*.75/h;
   setScale(Math.max(.1,zoom==='fit'?Math.min(x,y):zoom==='width'?x:Number(zoom)));
  });
  observe.observe(el);return()=>observe.disconnect();
 },[zoom,doc.settings.paper]);
 const html=useMemo(()=>printHtml(doc).replace('</head>','<style>@media screen{body{zoom:'+scale+'}.page{box-shadow:0 1px 6px #0003}}</style></head>'),[doc,scale]);
 return <iframe ref={frame} title={compact?'Watermark preview':'Screenplay print preview'} sandbox="allow-same-origin" srcDoc={html}/>;
}
export function PrintPreview({doc,pages,command}:{doc:ScreenplayDocument;pages:number;command:(name:string)=>void}){
 const [zoom,setZoom]=useState('fit');
 return <div className="print-preview">
 <div className="preview-toolbar">
  <b>Print preview</b><span>{pages+(doc.titlePage.trim()&&doc.settings.includeTitle!==false?1:0)} sheets · {doc.settings.paper}</span>
  <select aria-label="Print preview zoom" value={zoom} onChange={e=>setZoom(e.target.value)}>
   <option value="fit">Fit page</option><option value="width">Fit width</option>
   {[50,75,100,125,150,200].map(n=><option key={n} value={n/100}>{n}%</option>)}
  </select>
  <label><input type="checkbox" checked={!!doc.titlePage.trim()&&doc.settings.includeTitle!==false} onChange={()=>command('toggle-title')}/> Include title page</label>
  <label><input type="checkbox" checked={!!doc.settings.watermark&&doc.settings.watermarkEnabled!==false} onChange={()=>command('toggle-mark')}/> Watermark</label>
  <button onClick={()=>command('watermark')}>Edit watermark</button>
  <button onClick={()=>command('pdf')}><Download size={15}/>Save PDF</button>
  <button className="primary" onClick={()=>command('print')}><Printer size={15}/>Print</button>
  <button onClick={()=>command('script')}>Back to writing</button>
 </div><Proof doc={doc} zoom={zoom}/></div>
}
export function WatermarkEditor({doc,close,apply}:DesignProps){
 const s=doc.settings;
 const [text,setText]=useState(s.watermark||'CONFIDENTIAL'),[enabled,setEnabled]=useState(s.watermarkEnabled!==false);
 const [opacity,setOpacity]=useState(s.watermarkOpacity??16),[font,setFont]=useState(s.watermarkFont||'Arial'),[size,setSize]=useState(s.watermarkSize||64);
 const [title,setTitle]=useState(!!s.watermarkTitle);
 const options={watermark:text,watermarkEnabled:enabled,watermarkOpacity:opacity,watermarkFont:font,watermarkSize:size,watermarkTitle:title};
 const preview={...doc,settings:{...s,...options,includeTitle:title&&s.includeTitle!==false}};
 return <div className="mark-design">
  <div className="mark-options">
   <label><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Enable watermark</label>
   <label>Watermark text<input type="text" placeholder="CONFIDENTIAL" value={text} onChange={e=>setText(e.target.value)}/></label>
   <label>Font<select value={font} onChange={e=>setFont(e.target.value)}>{fonts.map(f=><option key={f} style={{fontFamily:f}}>{f}</option>)}</select></label>
   <label>Size · {size} pt<input type="range" min={12} max={144} value={size} onChange={e=>setSize(+e.target.value)}/></label>
   <label>Opacity · {opacity}%<input type="range" min={1} max={100} value={opacity} onChange={e=>setOpacity(+e.target.value)}/></label>
   <label><input type="checkbox" checked={title} onChange={e=>setTitle(e.target.checked)}/> Also mark title page</label>
   <small>Visible in the editor, print and PDF. Turn it off to keep your settings for later.</small>
   <div className="dialog-actions"><button onClick={close}>Cancel</button><button className="primary" disabled={enabled&&!text.trim()} onClick={()=>apply(d=>{Object.assign(d.settings,options)})}>Apply</button></div>
  </div>
  <Proof doc={preview} compact/>
 </div>
}
