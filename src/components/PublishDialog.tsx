import React,{useMemo,useState} from 'react';
import {Download,ShieldCheck} from 'lucide-react';
import {Dialog} from './Dialog';
import {printHtml} from '../core/layout';
import {readerDraft,readerFilename} from '../core/publishing/readerDraft';
import type {ScreenplayDocument} from '../core/types';

export function PublishDialog({doc,close,toast}:{doc:ScreenplayDocument;close:()=>void;toast:(message:string)=>void}){
 const [includeTitle,setIncludeTitle]=useState(doc.settings.includeTitle!==false&&!!doc.titlePage.trim());
 const [watermark,setWatermark]=useState(!!doc.settings.watermark&&doc.settings.watermarkEnabled!==false);
 const [busy,setBusy]=useState(false);
 const snapshot=useMemo(()=>readerDraft(doc),[doc]);
 const html=useMemo(()=>printHtml({...snapshot,settings:{...snapshot.settings,includeTitle,watermarkEnabled:watermark,watermark:watermark?snapshot.settings.watermark:''}}),[snapshot,includeTitle,watermark]);
 async function save(){
  setBusy(true);
  try{
   if(!window.desktop){toast('Reader PDF export is available in the Windows app.');return;}
   const ok=await window.desktop.exportPdf(html,readerFilename(doc.title));
   if(ok){toast(`Reader PDF saved from ${doc.title}`);close();}
  }catch(error){toast(`Reader PDF failed: ${(error as Error).message}`)}finally{setBusy(false)}
 }
 return <Dialog title="Prepare reader PDF" onClose={close} wide>
  <div className="publish-dialog">
   <div className="publish-summary"><ShieldCheck size={20}/><div><strong>{doc.title}</strong><span>Private project data stays out of this copy.</span></div></div>
   <div className="publish-grid"><span>Draft</span><strong>{doc.updatedAt ? new Date(doc.updatedAt).toLocaleString() : 'Current draft'}</strong><span>Pages</span><strong>{snapshot.paragraphs.length ? 'Calculated on export' : '0'}</strong></div>
   <p className="publish-note">The export includes visible screenplay text, formatting, headers, footers and approved production marks. Notes, beats, alternate dialogue, source XML, Book content and other open documents are excluded.</p>
   <label className="check-row"><input type="checkbox" checked={includeTitle} onChange={e=>setIncludeTitle(e.target.checked)}/> Include title page</label>
   <label className="check-row"><input type="checkbox" checked={watermark} onChange={e=>setWatermark(e.target.checked)}/> Include watermark</label>
   <div className="publish-preview"><iframe title="Reader PDF preview" sandbox="allow-same-origin" srcDoc={html}/></div>
   <div className="dialog-actions"><button onClick={close}>Cancel</button><button className="primary" disabled={busy} onClick={()=>void save()}><Download size={15}/>{busy?'Preparing…':'Save reader PDF'}</button></div>
  </div>
 </Dialog>;
}
