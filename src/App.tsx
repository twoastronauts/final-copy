import {version as appVersion} from '../package.json';
import {QuickActions} from './components/QuickActions';
import {Command as CommandIcon} from 'lucide-react';
import {OfficeImport,type OfficeDraft} from './components/OfficeImport';
import {importManuscript} from './core/bookImport';
import {defaultDocument,switchWritingMode,writingMode} from './core/writingModes';
import {RecentLibrary} from './components/RecentLibrary';
import {LibraryBig} from 'lucide-react';
import {StartScreen} from './components/StartScreen';
import {PublishDialog} from './components/PublishDialog';
import {BookEditor,type BookHandle} from './components/BookEditor';
import {defaultBook,bookText,bookPrintHtml} from './core/book';
import {selectionStats} from './core/selectionStats';
import {daylight,clockMinutes} from './core/daylight';
import {IndexCards} from './components/IndexCards';
import {SceneNavigator,useSceneSearch} from './components/SceneNavigator';
import {elementKeys} from './core/elementKeys';
import {Lightbulb,Strikethrough} from 'lucide-react';
import {PrintPreview,WatermarkEditor} from './components/PrintPreview';
import {TitleEditor,template as titleTemplate} from './components/TitleEditor';
import {SprintClock,SprintSetup,advance,type Sprint} from './components/Sprint';
import {Timer} from 'lucide-react';
import {useSplit} from './components/Split';
import {dialoguePair} from './core/dual';
// SPDX-License-Identifier: GPL-3.0-only
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {FileText,FolderOpen,Save,Printer,Undo2,Redo2,Bold,Italic,Underline,Search,PanelLeft,Columns2,StickyNote,LayoutGrid,List,Network,Plus,Settings,Users,Sun,Moon,Maximize2,Minimize2,BookOpen,Flag,Tag,Lock,Unlock,Highlighter,Clock,Play,Square,Download,FilePlus2,Scissors,Copy,Clipboard,Bookmark,Image,Type,AlignLeft,ChevronDown,X,Check,Info,FileCheck,ArrowUp,ArrowDown,MessageSquare,BarChart3,GitCompare,Layers,Target,Volume2,PenLine,ShieldCheck} from 'lucide-react';
import type {ScreenplayDocument,Paragraph,FileHandle,OpenedFile,RecoveryEntry,CompatibilityIssue} from './core/types';
import {ELEMENTS} from './core/types';
import {newDocument,sampleDocument,createParagraph,uid} from './core/model';
import {importDocument,exportFdx,exportText,exportRtf,exportHtml,exportFountain,exportDialogue,exportScheduling} from './core/formats';
import {paginate,printHtml} from './core/layout';
import {getScenes,getCharacters,createReport,checkFormat} from './core/report';
import {ScreenplayEditor,EditorHandle} from './editor/ScreenplayEditor';
import {Thesaurus} from './components/Thesaurus';
import {Dialog,Field} from './components/Dialog';
import type {SavedVersion} from './core/types';
import {collectChanges,rejectChange,replaceInParagraph} from './core/review';
import {dayKey,words,streak,type Activity} from './core/activity';
import {checkpoint,historyFor,loadVersion} from './versions';
import {WorkspaceToolbar} from './components/WorkspaceToolbar';
import {beatType,beginDrag,dragItem,allowBeatDrop,dropOnPaper,place,laneNames} from './components/beat-goals';
import {Board} from './components/Board';
import {CollaborationClient,emptyState} from './collab/client';
import {CollabPanel} from './collab/CollabPanel';
type OpenTab={doc:ScreenplayDocument;dirty:boolean;handle?:FileHandle;issues:CompatibilityIssue[]};
type Tool={id:string;label:string;icon:React.ElementType;large?:boolean;active?:boolean;disabled?:boolean};
type Group={label:string;tools:Tool[]};
const tabs=['Home','File','Edit','View','Format','Insert','Document','Tools','Production','Help'];
const initialPreferences=()=>{try{return JSON.parse(localStorage.getItem('finalcopy.preferences')||'{}');}catch{return {};}};
const download=(content:string,name:string,mime='text/plain')=>{const url=URL.createObjectURL(new Blob([content],{type:mime}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
export default function App(){
 const [documents,setDocuments]=useState<OpenTab[]>([]),[active,setActive]=useState(''),[ribbon,setRibbon]=useState('Home'),[view,setView]=useState('Script'),[nav,setNav]=useState('Scenes'),[navigator,setNavigator]=useState(true),[outline,setOutline]=useState(false),[split,setSplit]=useState(false),[classic,setClassic]=useState(false),[floating,setFloating]=useState(false),[focus,setFocus]=useState(false),[typewriter,setTypewriter]=useState(false),[zoom,setZoom]=useState(90),[theme,setTheme]=useState(initialPreferences().theme||'light');
 const [selected,setSelected]=useState(''),[kind,setKind]=useState('Scene Heading'),[modal,setModal]=useState(''),[publishDoc,setPublishDoc]=useState<ScreenplayDocument|null>(null),[form,setForm]=useState<Record<string,string>>({}),[message,setMessage]=useState('Ready'),[recent,setRecent]=useState<string[]>([]),[recoveries,setRecoveries]=useState<RecoveryEntry[]>([]),[notice,setNotice]=useState(''),[search,setSearch]=useState(''),[reportType,setReportType]=useState('Scenes');
 const [collabState,setCollabState]=useState({...emptyState}),[goal,setGoal]=useState(Number(initialPreferences().goal)||1000),[macro,setMacro]=useState(initialPreferences().macro||''),[shortcuts,setShortcuts]=useState<Record<string,string>>(initialPreferences().shortcuts||{}),[voiceMap,setVoiceMap]=useState<Record<string,string>>(initialPreferences().voiceMap||{});
 const editor=useRef<EditorHandle>(null),input=useRef<HTMLInputElement>(null),docImage=useRef<HTMLInputElement>(null),client=useRef<CollaborationClient|null>(null),docsRef=useRef(documents),activeRef=useRef(active),commands=useRef<(id:string)=>void>(()=>{});
 docsRef.current=documents;activeRef.current=active;
 const [suggestions,setSuggestions]=useState(localStorage.getItem('fc-suggestions')!=='off');
 useEffect(()=>{
  function escapeModes(event:KeyboardEvent){
   if(event.key!=='Escape'||event.isComposing||document.querySelector('[role=dialog],dialog[open]')||(!focus&&!typewriter))return;
   setFocus(false);setTypewriter(false);
  }
  window.addEventListener('keydown',escapeModes,true);
  return()=>window.removeEventListener('keydown',escapeModes,true);
 },[focus,typewriter]);
 const showWritingControls=(focus||typewriter)&&view==='Script';
 const [controlsReady,setControlsReady]=useState(false);
 useEffect(()=>{
  setControlsReady(false);
  if(!showWritingControls)return;
  const timer=window.setTimeout(()=>setControlsReady(true),3000);
  return()=>window.clearTimeout(timer);
 },[showWritingControls,typewriter]);
 const [muted,setMuted]=useState(localStorage.getItem('fc-muted')==='yes');
 const sizing=useSplit(split&&!focus&&!!active);
 const [splitView,setSplitView]=useState('Beat Board');
 const [secondId,setSecondId]=useState('');
 const secondaryEditor=useRef<EditorHandle>(null);
 const secondaryFocused=useRef(false);
 const writingEditor=()=>secondaryFocused.current&&split&&!focus&&splitView==='Script'?secondaryEditor.current:editor.current;
 const [reading,setReading]=useState(false);
 const [lightingOpen,setLightingOpen]=useState(false);
 const bookEditor=useRef<BookHandle>(null);
 const [selectedStats,setSelectedStats]=useState({words:0,uses:0});
 function countSelection(text:string,source:ScreenplayDocument){
  if(!text){setSelectedStats(old=>old.words?{words:0,uses:0}:old);return;}
  const full=source.settings.book?.enabled&&source===doc?bookText(source.settings.book.content):source.paragraphs.map(p=>p.text).join(' ');
  const next=selectionStats(text,full);
  setSelectedStats(old=>old.words===next.words&&old.uses===next.uses?old:next);
 }
 const [autoRoom,setAutoRoom]=useState(localStorage.getItem('fc-auto-room')!=='off');
 const [roomMood,setRoomMood]=useState(Number(localStorage.getItem('fc-daylight-minute')??clockMinutes(new Date())));
 const [clockTime,setClockTime]=useState(new Date());
 useEffect(()=>{const timer=setInterval(()=>setClockTime(new Date()),60000);return()=>clearInterval(timer)},[]);
 const ribbonSeen=useRef(false);
 useEffect(()=>{if(!active||ribbonSeen.current)return;const start=Date.now();const timer=setInterval(()=>{if(ribbonSeen.current){clearInterval(timer);return;}if(Date.now()-start<5000||document.querySelector('.ribbon:hover,.ribbon:focus-within,.ribbon-tabs:hover'))return;ribbonSeen.current=true;setClassic(true);clearInterval(timer)},500);return()=>clearInterval(timer)},[!!active]);
 const dayMinute=autoRoom?clockMinutes(clockTime):roomMood;
 const dayLight=daylight(dayMinute);
 useEffect(()=>{window.dispatchEvent(new Event('type-light-change'))},[dayMinute]);


 const [ambient,setAmbient]=useState(Number(localStorage.getItem('fc-ambient')??65));
 const [lampBrightness,setLampBrightness]=useState(Number(localStorage.getItem('fc-lamp')??100));
 const [activity,setActivity]=useState<Activity>(()=>{try{return JSON.parse(localStorage.getItem('finalcopy.activity')||'{}');}catch{return {};}});
 useEffect(()=>{try{localStorage.setItem('finalcopy.activity',JSON.stringify(activity));}catch{toast('Activity history could not be saved');}},[activity]);
 const pendingImport=useRef<{doc:ScreenplayDocument;issues:CompatibilityIssue[]}|null>(null);
 const otherScript=useRef<ScreenplayDocument|null>(null);
 const sessionDocument=useRef<string>('');
 const [versions,setVersions]=useState<SavedVersion[]>([]),[allVersions,setAllVersions]=useState(false);
 const archived=useRef(new Map<string,ScreenplayDocument>()),versionWrites=useRef(new Set<string>());
 async function showHistory(all:boolean){
  try{setVersions(await historyFor(all?undefined:activeRef.current));setAllVersions(all);dialog('versions');}
  catch(error){dialog('message',{title:'Version history',body:String(error)});}
 }
 async function restoreVersion(version:SavedVersion){
  try{const restored=importDocument(await loadVersion(version),'fdx').document;
   restored.id=uid();restored.title=version.title+' (restored '+version.savedAt.slice(0,16).replace('T',' ' )+' UTC)';
   addDocument(restored);setDocuments(tabs=>tabs.map(t=>t.doc.id===restored.id?{...t,dirty:true}:t));
   toast('Earlier version opened in a separate tab');
  }catch(error){dialog('message',{title:'Cannot open version',body:String(error)});}
 }
 const [autoSave,setAutoSave]=useState(()=>localStorage.getItem('finalcopy.autoSave')!=='off');
 function toggleAutoSave(){
  const next=!autoSave;
  setAutoSave(next);
  try{localStorage.setItem('finalcopy.autoSave',next?'on':'off');}
  catch{toast('AutoSave preference changed for this session only');return}
  toast(next?'AutoSave on · File → Version history':'AutoSave off · Crash recovery remains on');
 }
 useEffect(()=>{
  if(!autoSave)return;
  const pending=new Map<string,number>();
  let activeTimer=true;
  const tick=()=>{
   for(const tab of docsRef.current){
    const d=tab.doc;
    if(!tab.dirty||archived.current.get(d.id)===d){pending.delete(d.id);continue;}
    if(versionWrites.current.has(d.id))continue;
    const now=Date.now(),start=pending.get(d.id)??now;pending.set(d.id,start);
    if(now-Date.parse(d.updatedAt)<3000&&now-start<30000)continue;
    versionWrites.current.add(d.id);
    void checkpoint(d).then(v=>{
     archived.current.set(d.id,d);pending.delete(d.id);
     if(activeTimer&&activeRef.current===d.id)toast('Autosaved '+new Date(v.savedAt).toLocaleTimeString());
    }).catch(error=>{if(activeTimer)toast('Autosave failed: '+String(error));}).finally(()=>versionWrites.current.delete(d.id));
   }
  };
  const timer=setInterval(tick,1000);
  return()=>{clearInterval(timer);activeTimer=false;};
 },[autoSave]);
 const [typingHint,setTypingHint]=useState(''),[caretPage,setCaretPage]=useState('');
 const [quick,showQuick]=useState(false);
 const [officeDraft,reviewOffice]=useState<OfficeDraft|null>(null);
 const [libraryOpen,showLibrary]=useState(false);
 function openLibrary(){showLibrary(true);void window.desktop?.recent().then(setRecent)}
 const fileTitle=(d:ScreenplayDocument)=>d.settings.book?.enabled&&typeof d.settings.book.bookTitle==='string'&&d.settings.book.bookTitle.trim()||d.title;
 const tabTitle=(tab:OpenTab)=>tab.handle?.path.split(/[\\/]/).pop()?.replace(/\.(fdx|fcx|fdxt)$/i,'')||fileTitle(tab.doc);
 const current=documents.find(t=>t.doc.id===active),doc=current?.doc;
 const secondDoc=documents.find(t=>t.doc.id===secondId&&!t.doc.settings.book?.enabled)?.doc||doc!;
 const layout=useMemo(()=>doc?paginate(doc):null,[doc]);const scenes=useMemo(()=>doc?getScenes(doc,layout!):[],[doc,layout]);const characters=useMemo(()=>doc?getCharacters(doc):[],[doc]);const bookWords=useMemo(()=>doc?.settings.book?.enabled?bookText(doc.settings.book.content).match(/\S+/g)?.length||0:0,[doc?.settings.book?.content,doc?.settings.book?.enabled]);
 const wordCount=useMemo(()=>doc?.paragraphs.reduce((sum,p)=>sum+(p.text.match(/\S+/g)?.length||0),0)||0,[doc?.paragraphs]);
 const [sprints,setSprints]=useState<Record<string,Sprint|undefined>>({});
 const activeSprint=sprints[active];
 const currentSceneId=useMemo(()=>{
  if(!doc)return '';
  const index=doc.paragraphs.findIndex(p=>p.id===selected);
  for(let i=index;i>=0;i--)if(doc.paragraphs[i].kind==='Scene Heading')return doc.paragraphs[i].id;
  return '';
 },[doc?.paragraphs,selected]);
 const sceneSearch=useSceneSearch(!!doc&&!doc.settings.book?.enabled&&!focus&&!Object.values(shortcuts).some(key=>key.toLowerCase()==='ctrl+shift+f'),setNavigator,setNav);
 useEffect(()=>{
  document.querySelector('.document-tabs .selected')?.scrollIntoView({block:'nearest',inline:'nearest'});
  setSelectedStats(old=>old.words?{words:0,uses:0}:old);
 },[active,view,splitView,secondId,split]);
 function activateTab(tab:OpenTab){
  secondaryFocused.current=false;
  const target=tab.doc;
  if(target.id===active){if(!target.settings.book?.enabled)editor.current?.focus();return;}
  setSelectedStats({words:0,uses:0});
  activeRef.current=target.id;setActive(target.id);
  if(target.settings.book?.enabled){setTypewriter(false);setFocus(false);}
  setSelected(target.paragraphs[0]?.id||'');setKind(target.paragraphs[0]?.kind||'Scene Heading');
  setNotice(tab.issues.filter(i=>i.severity!=='info').map(i=>i.message).join(' '));
  setMessage('Ready');
  requestAnimationFrame(()=>{if(!target.settings.book?.enabled)editor.current?.focus()});
 }
 function setSprint(value:Sprint|undefined){setSprints(previous=>({...previous,[active]:value}));}
 const [writingWidth,setWritingWidth]=useState(0);
 useEffect(()=>{
  const panels=sizing.panels.current;
  if(!activeSprint||!panels||view!=='Script')return;
  const observer=new ResizeObserver(([entry])=>setWritingWidth(entry.contentRect.width));
  observer.observe(panels);
  return()=>observer.disconnect();
 },[!!activeSprint,view,active]);
 const pageCount=layout?.pages.length||1;
 useEffect(()=>{
  if(!activeSprint?.automatic||activeSprint.finished)return;
  const completed=pageCount-activeSprint.startPages;
  if(completed>activeSprint.done)setSprint(advance(activeSprint,completed,Date.now()));
 },[pageCount,activeSprint]);

 const toast=(text:string)=>setMessage(text);
 const field=(name:string,value:string)=>{if(name==='text')otherScript.current=null;setForm(f=>({...f,[name]:value}));};
 const dialog=(name:string,values:Record<string,string>={})=>{otherScript.current=null;setForm(values);setModal(name);};
 const addDocument=(d:ScreenplayDocument,handle?:FileHandle,issues:CompatibilityIssue[]=[])=>{secondaryFocused.current=false;setSelectedStats({words:0,uses:0});if(d.settings.book?.enabled){setFocus(false);setTypewriter(false);}setDocuments(all=>[...all.filter(t=>t.doc.id!==d.id),{doc:d,handle,dirty:false,issues}]);setActive(d.id);setView('Script');setSelected(d.paragraphs[0]?.id||'');setModal('');};
 const history=useRef(new Map<string,{past:ScreenplayDocument[];future:ScreenplayDocument[]}>());
 function commitDocument(next:ScreenplayDocument,record=true) {
  const old=docsRef.current.find(t=>t.doc.id===next.id)?.doc;
  if(record&&old){const h=history.current.get(next.id)||{past:[],future:[]};h.past.push(old);if(h.past.length>150)h.past.shift();h.future=[];history.current.set(next.id,h);}

  next.updatedAt=new Date().toISOString();
  const tabs=docsRef.current.map(t=>t.doc.id===next.id?{...t,doc:next,dirty:true}:t);
  docsRef.current=tabs;
  setDocuments(tabs);
  if(sessionDocument.current===next.id)client.current?.publish(next);
 }
 function update(recipe:(d:ScreenplayDocument)=>void) {
  const tab=docsRef.current.find(t=>t.doc.id===active);
  if(!tab)return;
  const next=structuredClone(tab.doc);
  recipe(next);
  commitDocument(next);
 }
 // Book transactions replace the book object and use ProseMirror's own undo stack.
 function updateBook(recipe:(d:ScreenplayDocument)=>void) {
  const source=docsRef.current.find(t=>t.doc.id===active)?.doc;
  if(!source)return;
  const next={...source,settings:{...source.settings}};
  recipe(next);
  commitDocument(next,false);
 }
 function paragraphsChanged(paragraphs:Paragraph[],documentId=activeRef.current) {
  const previous=docsRef.current.find(t=>t.doc.id===documentId)?.doc;
  if(!previous)return;
  const next={...previous,paragraphs};
  const before=previous.paragraphs.reduce((v,p)=>v+words(p.text),0),after=paragraphs.reduce((v,p)=>v+words(p.text),0);
  if(after>before){const today=dayKey(new Date());setActivity(log=>({...log,[today]:(log[today]||0)+after-before}));}
  if(previous.settings.trackChanges)next.changes=collectChanges(previous,paragraphs);
  if(previous.settings.revisionMode){
   const old=new Map(previous.paragraphs.map(p=>[p.id,p.text]));
   next.paragraphs=paragraphs.map(p=>old.get(p.id)===p.text?p:{...p,revisionId:previous.settings.activeRevision});
  }
  commitDocument(next);
 }
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(!e.ctrlKey||e.altKey||document.querySelector('[role=dialog],dialog[open]')||(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,.cover-design')))return;
 const k=e.key.toLowerCase();if(k==='z'||k==='y'){e.preventDefault();e.stopPropagation();commands.current(k==='y'||e.shiftKey?'redo':'undo');}};window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true);},[]);
 function addManuscript({title,content}:OfficeDraft,documentMode:boolean){
  const draft=newDocument();
  draft.title=title;
  draft.settings.book={...(documentMode?defaultDocument():defaultBook()),bookTitle:title,content};
  setNotice('');addDocument(draft);
  setDocuments(all=>all.map(tab=>tab.doc.id===draft.id?{...tab,dirty:true}:tab));
 }
 function openFile(file:OpenedFile){void window.desktop?.recent().then(setRecent);try{const opened=docsRef.current.find(t=>t.handle?.path&&t.handle.path===file.handle?.path);if(opened){activateTab(opened);setView('Script');return;}if(file.format==='docx'||file.format==='odt'){
   if(!file.bytes)throw Error('The document could not be read.');
   const content=importManuscript(file.bytes,file.format==='odt');
   reviewOffice({title:file.name.replace(/\.[^.]+$/,''),content});
   return;
  }
  const result=importDocument(file.content,file.format);if(file.documentKey&&file.format==='fdx'&&!file.content.includes('<FinalCopyData'))result.document.id=file.documentKey;if(docsRef.current.some(t=>t.doc.id===result.document.id))result.document.id=uid();if(['Imported Screenplay','Untitled Screenplay'].includes(result.document.title))result.document.title=file.name.replace(/\.[^.]+$/,'');if(file.format==='pdf-text'){pendingImport.current={doc:result.document,issues:result.report.issues};dialog('import-review',{name:file.name});return;}const isNative=['fdx','fcx','fdxt'].includes(file.format);if(file.format==='fdxt'){result.document.id=uid();result.document.title='Untitled Screenplay';}addDocument(result.document,isNative&&file.format!=='fdxt'?file.handle:undefined,result.report.issues);setNotice(result.report.issues.filter(i=>i.severity!=='info').map(i=>i.message).join(' '));toast(`Opened ${file.name}`);}catch(e){dialog('message',{title:'Unable to open file',body:String((e as Error).message)});}}
 async function open(){try{if(window.desktop){const f=await window.desktop.open();if(f)openFile(f);}else input.current?.click();}catch(e){dialog('message',{title:'Open failed',body:(e as Error).message});}}
 async function openRecent(path:string){try{if(window.desktop)openFile(await window.desktop.openPath(path));}catch(e){dialog('message',{title:'Open failed',body:(e as Error).message});}}
 async function save(as=false,template=false,documentId=activeRef.current){const tab=docsRef.current.find(t=>t.doc.id===documentId);if(!tab)return;try{const content=exportFdx(tab.doc,template);if(!template && tab.dirty && archived.current.get(tab.doc.id)!==tab.doc){await checkpoint(tab.doc);archived.current.set(tab.doc.id,tab.doc);}if(window.desktop){const result=await window.desktop.save(content,as||template?undefined:tab.handle,template,fileTitle(tab.doc));if(result.conflict){dialog('message',{title:'File changed outside Final Copy',body:'The original file has changed since you opened it. Your edits are safe here. Use Save As to save a separate copy before comparing the versions.'});return;}if(result.error)throw new Error(result.error);if(!result.ok)return;if(!template){setDocuments(all=>all.map(t=>t.doc.id===tab.doc.id?{...t,handle:result.handle,dirty:t.doc!==tab.doc}:t));if(docsRef.current.find(t=>t.doc.id===tab.doc.id)?.doc===tab.doc)await window.desktop.discardRecovery(tab.doc.id);}setRecent(await window.desktop.recent());}else{download(content,fileTitle(tab.doc)+(template?'.fdxt':'.fdx'),'application/xml');if(!template){setDocuments(all=>all.map(t=>t.doc.id===tab.doc.id?{...t,dirty:t.doc!==tab.doc}:t));if(docsRef.current.find(t=>t.doc.id===tab.doc.id)?.doc===tab.doc)localStorage.removeItem('finalcopy.recovery.'+tab.doc.id);}}toast(template?'Template saved':'Saved '+tab.doc.title);return true;}catch(e){dialog('message',{title:'Save failed',body:(e as Error).message});}}
 async function exportFile(format:string){if(!doc)return;try{if(format==='pdf'){if(window.desktop){await window.desktop.exportPdf(printHtml(doc),fileTitle(doc));}else{setView('Preview');toast('PDF export is available in the desktop app. Browser preview shows the print layout.');}return;}const output=format==='fdx'?exportFdx(doc):format==='fdxt'?exportFdx(doc,true):format==='rtf'?exportRtf(doc):format==='html'?exportHtml(doc):format==='fountain'?exportFountain(doc):format==='dialogue'?exportDialogue(doc):format==='scenes'?exportScheduling(doc):exportText(doc);const ext=['dialogue','scenes'].includes(format)?'txt':format;if(window.desktop)await window.desktop.exportFile(output,ext,doc.title);else download(output,doc.title+'.'+ext);toast('Export complete');}catch(e){dialog('message',{title:'Export failed',body:(e as Error).message});}}
 function closeDoc(id:string){const tab=documents.find(t=>t.doc.id===id);if(tab?.dirty){dialog('close',{id});return;}removeDoc(id);}
 function removeDoc(id:string){if(id===sessionDocument.current){sessionDocument.current='';client.current?.destroy();client.current=null;}const remaining=docsRef.current.filter(t=>t.doc.id!==id);setDocuments(remaining);if(secondId===id){setSecondId('');secondaryFocused.current=false;}
  if(active===id){
   const index=docsRef.current.findIndex(t=>t.doc.id===id);
   const next=remaining[index]||remaining.at(-1);
   if(next)activateTab(next);
   else {setActive('');setView('Script');setTypewriter(false);setFocus(false);setSplit(false);setNotice('');}
  }
  history.current.delete(id);archived.current.delete(id);window.desktop?.discardRecovery(id);localStorage.removeItem('finalcopy.recovery.'+id);}
 const select=(id:string)=>{setSelected(id);setView('Script');setTimeout(()=>editor.current?.selectParagraph(id),20);};
 function sceneInk(color:string){
  const [r,g,b]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
  return (r*299+g*587+b*114)>145000?'#17211f':'#fff';
 }
 const selectedParagraph=doc?.paragraphs.find(p=>p.id===selected)||doc?.paragraphs[0];
 function moveScene(id:string,direction:number){update(d=>{const indexes=d.paragraphs.map((p,i)=>p.kind==='Scene Heading'?i:-1).filter(i=>i>=0);const start=d.paragraphs.findIndex(p=>p.id===id),sceneIndex=indexes.indexOf(start);if(sceneIndex<0||sceneIndex+direction<0||sceneIndex+direction>=indexes.length)return;const end=indexes[sceneIndex+1]??d.paragraphs.length;const block=d.paragraphs.splice(start,end-start);const destination=direction<0?indexes[sceneIndex-1]:(indexes[sceneIndex+2]??(d.paragraphs.length+block.length))-block.length;d.paragraphs.splice(destination,0,...block);});}
 function speech(){if(!doc)return;speechSynthesis.cancel();setReading(true);const voices=speechSynthesis.getVoices();let name='Narrator';for(const p of doc.paragraphs){if(p.kind==='Character'){name=p.text;continue;}if(!['Action','Dialogue','Scene Heading'].includes(p.kind))continue;const utterance=new SpeechSynthesisUtterance(p.text);utterance.voice=voices.find(v=>v.name===voiceMap[p.kind==='Dialogue'?name:'Narrator'])||null;speechSynthesis.speak(utterance);}toast('Reading screenplay aloud');}
 useEffect(()=>{if(!reading)return;const timer=setInterval(()=>{if(!speechSynthesis.speaking&&!speechSynthesis.pending)setReading(false)},300);return()=>clearInterval(timer)},[reading]);
 const previousModal=useRef('');
 useEffect(()=>{if(previousModal.current&&!modal&&view==='Script')editor.current?.focus();previousModal.current=modal;},[modal,view]);
 function showTitle(edit:boolean){
  if(!doc)return;
  const empty=!doc.titlePage.trim();
  update(d=>{
   d.settings.includeTitle=true;
   if(empty){
    d.titleRows=titleTemplate(d.title);
    d.titlePage=d.titleRows.map(r=>r.runs.map(t=>t.text).join('')).join('\n');
   }
  });
  if(edit||empty)setView('Script');
  requestAnimationFrame(()=>{
   const sheet=document.querySelector<HTMLElement>('.cover-design');
   if(!sheet)return;
   if(edit||empty)sheet.querySelector<HTMLElement>('[contenteditable]')?.focus({preventScroll:true});
   sheet.closest('.workspace-scroll')?.scrollTo({top:0});
  });
 }
 function command(id:string){
  if(id==='theme'){setTheme(theme==='light'?'dark':theme==='dark'?'midnight':'light');return;}
  if(id==='go-page'&&doc){
   if(doc.settings.book?.enabled){bookEditor.current?.command('goto');return;}
   const other=secondaryFocused.current&&secondaryEditor.current&&split&&!focus&&splitView==='Script';
   dialog('go-page',{panel:other?'other':'primary',page:other?'':caretPage||layout?.paragraphPages[selected]||'1'});
   return;
  }
  if(id==='publish-reader'){
   const target=secondaryFocused.current&&secondaryEditor.current&&split&&!focus&&splitView==='Script'?secondDoc:doc;
   if(target?.settings.book?.enabled){toast('Prepare a reader PDF from Script mode.');return;}
   if(target){setPublishDoc(target);return;}
   return;
  }
  if(doc&&['save','save-as','save-template'].includes(id)){
   const useSecond=secondaryFocused.current&&secondaryEditor.current&&!doc.settings.book?.enabled&&split&&!focus&&splitView==='Script';
   void save(id!=='save',id==='save-template',useSecond?secondDoc.id:doc.id);
   return;
  }
  if(doc?.settings.book?.enabled){
   if(id.startsWith('element:')||['dual','note','thesaurus'].includes(id))return;
   if(['docx','find','replace','bold','italic','underline','strike','undo','redo','select-all','image','preview','export'].includes(id)){bookEditor.current?.command(id);return;}if(id==='print'){if(window.desktop)void window.desktop.print(bookPrintHtml(doc));return;}}
  if(secondaryFocused.current&&split&&!focus&&splitView==='Script'&&secondDoc){
   if(id.startsWith('element:')){secondaryEditor.current?.setKind(id.slice(8));return;}
   if(['bold','italic','underline','strike','select-all'].includes(id)){secondaryEditor.current?.command(id);return;}
   if(id==='undo'||id==='redo'){const h=history.current.get(secondDoc.id);if(h){const undo=id==='undo',target=(undo?h.past:h.future).pop();if(target){(undo?h.future:h.past).push(secondDoc);commitDocument({...target,settings:{...target.settings,book:secondDoc.settings.book}},false);}}return;}
   if(['cut','copy','paste'].includes(id)){secondaryEditor.current?.focus();if(window.desktop)void window.desktop.editClipboard(id as 'cut'|'copy'|'paste');return;}
  }

  if(id==='new'&&doc?.settings.book?.enabled)id='new-'+writingMode(doc);
  if(id==='new-script')id='new';
  if(id==='new'||id==='new-book'||id==='new-document'){
   const draft=newDocument();
   if(id==='new-book'){draft.title='Untitled Book';draft.settings.book=defaultBook();}
   if(id==='new-document'){draft.title='Untitled Document';draft.settings.book=defaultDocument();}
   setNotice('');addDocument(draft);return;
  }if(id==='demo'){addDocument(sampleDocument());return;}if(id==='open'){void open();return;}if(id==='template'){dialog('template');return;}if(id==='about'){dialog('about');return;}if(id==='help'){dialog('help');return;}if(id==='licenses'){window.desktop?.licenses().then(body=>dialog('message',{title:'Licenses and notices',body}))||dialog('message',{title:'Licenses',body:'Final Copy: GPL-3.0-only. Courier Prime: OFL-1.1. Electron, React, ProseMirror, Yjs, Lucide, and other dependencies retain their own licenses. Full texts are included in the source and desktop distribution.'});return;}
  if(id==='versions'){void showHistory(!doc);return;}if(id==='preferences'){dialog('preferences',{goal:String(goal),font:doc?.settings.font||'Courier Prime',macro,save:shortcuts.save||'Ctrl+S',find:shortcuts.find||'Ctrl+F'});return;}
  if(!doc)return;
  if(id.startsWith('element:')){const k=id.slice(8);if(doc.settings.elements[k]){setKind(k);editor.current?.setKind(k);}return;}
  if(['bold','italic','underline','strike','undo','redo','select-all'].includes(id)){if(sessionDocument.current===doc.id&&client.current&&collabState.status==='connected'&&(id==='undo'||id==='redo'))client.current[id]();else if(id==='undo'||id==='redo'){const h=history.current.get(doc.id);if(h){const undo=id==='undo', target=(undo?h.past:h.future).pop();if(target){(undo?h.future:h.past).push(doc);commitDocument({...target,settings:{...target.settings,book:doc.settings.book}},false);}}}else editor.current?.command(id);return;}
  switch(id){

   case 'export':dialog('export',{format:'pdf'});break;case 'pdf':void exportFile('pdf');break;case 'print-revised':if(!paginate(doc).pages.some(p=>p.lines.some(l=>l.revision)))toast('No revised pages to print');else if(window.desktop)void window.desktop.print(printHtml(doc,{includeTitle:false,revisedOnly:true})).catch(e=>toast(e.message));else toast('Revised-page printing is available in the desktop app');break;case 'print':if(view!=='Preview'){setView('Preview');break}if(window.desktop)void window.desktop.print(printHtml(doc)).catch(e=>toast(e.message));else setView('Preview');break;
   case 'cut':case 'copy':case 'paste':editor.current?.focus();if(window.desktop)void window.desktop.editClipboard(id);else if(!document.execCommand(id))toast('Use the keyboard shortcut for clipboard access in this browser.');break;
   case 'find':dialog('find',{find:'',replace:''});break;case 'title':showTitle(true);break;
   case 'toggle-title':if(doc.settings.includeTitle!==false&&(doc.titlePage||doc.titleRows?.length))update(d=>{d.settings.includeTitle=false});else showTitle(false);break;
   case 'toggle-mark':if(!doc.settings.watermark?.trim())dialog('watermark');else update(d=>{d.settings.watermarkEnabled=d.settings.watermarkEnabled===false});break;
   case 'watermark':dialog('watermark');break;
   case 'page':dialog('page',Object.fromEntries(Object.entries(doc.settings).filter(([k,v])=>typeof v==='string'||typeof v==='number').map(([k,v])=>[k,String(v)])));break;
   case 'script':setView('Script');break;case 'board':setNavigator(false);setView('Board');setOutline(true);break;case 'cards':setView('Cards');break;case 'scenes':setView('Scenes');break;case 'preview':setView('Preview');break;
   case 'navigator':setNavigator(!navigator);break;case 'outline':setOutline(!outline);break;case 'split':if(!split)setSplitView(view==='Board'?'Script':'Beat Board');setSplit(!split);break;case 'classic':setClassic(!classic);break;case 'float':setFloating(!floating);break;case 'focus':setFocus(!focus);break;case 'typewriter':if(!typewriter)setFocus(true);setTypewriter(!typewriter);setView('Script');requestAnimationFrame(()=>editor.current?.focus());break;case 'suggestions':localStorage.setItem('fc-suggestions',suggestions?'off':'on');setSuggestions(!suggestions);editor.current?.focus();break;case 'mute':localStorage.setItem('fc-muted',muted?'no':'yes');setMuted(!muted);editor.current?.focus();break;
   case 'cycle-tabs':case 'previous-tab':{
    const index=documents.indexOf(current!);
    activateTab(documents[(index+(id==='cycle-tabs'?1:-1)+documents.length)%documents.length]);break;
   }
   case 'close-tab':closeDoc(active);break;
   case 'note':dialog('note',{text:'',color:'#e8d49a'});break;case 'bookmark':update(d=>{const p=d.paragraphs.find(p=>p.id===selected);if(p)p.bookmark=!p.bookmark;});break;
   case 'break':update(d=>{const p=d.paragraphs.find(p=>p.id===selected);if(p)p.pageBreakBefore=!p.pageBreakBefore;});break;
   case 'image':docImage.current?.click();break;case 'emoji':dialog('insert-text',{text:'',title:'Insert symbol or emoji'});break;
   case 'alternate':dialog('alternate',{text:selectedParagraph?.alternate?.join('\n---\n')||''});break;
   case 'dual':{const pair=dialoguePair(doc.paragraphs,selected);if(!pair){toast('Place the cursor in one of two consecutive speeches, each with a character name and dialogue.');break;}update(d=>{for(const p of d.paragraphs.slice(pair.start,pair.end)){if(pair.enable)p.dualDialogue=true;else delete p.dualDialogue;}});break;}
   case 'rename':dialog('rename',{from:characters[0]?.name||'',to:''});break;
   case 'track':update(d=>d.settings.trackChanges=!d.settings.trackChanges);break;case 'changes':dialog('changes');break;
   case 'spelling':{const marks=Array.from(document.querySelectorAll<HTMLElement>('.script-misspelling'));if(!marks.length){toast('No spelling marks in the current view');break;}const mark=marks.find(m=>m.getBoundingClientRect().top>innerHeight/2+12)||marks[0];mark.scrollIntoView({block:'center'});toast('Right-click the underlined word for suggestions');break;}case 'thesaurus':dialog('thesaurus',{word:editor.current?.selectedText().trim()||''});break;case 'format-check':dialog('message',{title:'Format check',body:checkFormat(doc).join('\n\n')||'No common screenplay formatting issues found.'});break;
   case 'reports':dialog('reports');break;case 'stats':setReportType('Statistics');dialog('reports');break;case 'compare':dialog('compare',{text:''});break;
   case 'combine':dialog('combine',{text:''});break;case 'macro':if(macro)editor.current?.insertText(macro);else command('preferences');break;
   case 'read':if(reading){speechSynthesis.cancel();setReading(false);}else speech();break;case 'stop':speechSynthesis.cancel();toast('Read aloud stopped');break;case 'voices':dialog('voices');break;
   case 'activity':dialog('activity');break;
   case 'sprint':dialog('sprint');break;
   
   case 'collaborate':dialog('collaborate');break;
   case 'numbers':update(d=>{d.settings.showSceneNumbers=!d.settings.showSceneNumbers;let n=1;d.paragraphs.forEach(p=>{if(p.kind==='Scene Heading'){p.sceneNumber=p.sceneNumber||String(n);n++;}});});break;
   case 'scene-number':{const index=doc.paragraphs.findIndex(p=>p.id===selected);const heading=doc.paragraphs.slice(0,index+1).reverse().find(p=>p.kind==='Scene Heading');if(heading)dialog('scene-number',{number:heading.sceneNumber||''});else toast('Select a scene before numbering it');break;}
   case 'omit':update(d=>{const index=d.paragraphs.findIndex(p=>p.id===selected);let start=index;while(start>0&&d.paragraphs[start].kind!=='Scene Heading')start--;if(d.paragraphs[start]?.kind==='Scene Heading'){const omitted=!d.paragraphs[start].omitted;for(let i=start;i<d.paragraphs.length;i++){if(i>start&&d.paragraphs[i].kind==='Scene Heading')break;d.paragraphs[i].omitted=omitted;}}});break;
   case 'revision':update(d=>d.settings.revisionMode=!d.settings.revisionMode);break;case 'revision-setup':dialog('revision-setup',{name:'New revision',color:'#d87777',symbol:'*'});break;
   case 'mark-revised':update(d=>{const p=d.paragraphs.find(p=>p.id===selected);if(p)p.revisionId=d.settings.activeRevision;});break;
   case 'clear-revised':update(d=>d.paragraphs.forEach(p=>{delete p.revisionId;p.marks=p.marks.map(({revisionId,...m})=>m);}));break;
   case 'lock':update(d=>{const map=paginate(d);for(const page of map.pages){const id=page.lines.find(l=>!l.continued)?.paragraphId;const p=d.paragraphs.find(p=>p.id===id);if(p&&!p.lockedPage)p.lockedPage=page.label;}});toast('Paragraph page anchors locked. Verify production pagination before use.');break;
   case 'unlock':update(d=>d.paragraphs.forEach(p=>delete p.lockedPage));break;
   case 'tag':dialog('tag',{text:editor.current?.selectedText()||selectedParagraph?.text||'',category:'Props'});break;
   case 'tag-characters':update(d=>{d.paragraphs.filter(p=>p.kind==='Character').forEach(p=>{if(!d.tags.some(t=>t.paragraphId===p.id&&t.category==='Cast'))d.tags.push({id:uid(),paragraphId:p.id,text:p.text,category:'Cast'});});});break;
   case 'custom-element':dialog('custom-element',{name:'Custom',left:'0',right:'0',before:'12',next:'Action'});break;
   case 'outline-to-script':update(d=>{d.paragraphs.unshift(...d.beats.map(b=>createParagraph('Outline 1',b.title+' — '+b.body)));});setView('Script');break;
  }
 }
 commands.current=command;
 useEffect(()=>{const offOpen=window.desktop?.onOpen(openFile),offCommand=window.desktop?.onCommand(id=>commands.current(id));window.desktop?.recent().then(setRecent);if(window.desktop)window.desktop.recoveries().then(setRecoveries);else{const saved:Object[]=[];for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i)!;if(key.startsWith('finalcopy.recovery.'))try{saved.push(JSON.parse(localStorage.getItem(key)!));}catch{}}setRecoveries(saved as RecoveryEntry[]);}return()=>{offOpen?.();offCommand?.();client.current?.destroy();};},[]);
 useEffect(()=>{localStorage.setItem('finalcopy.preferences',JSON.stringify({theme,goal,macro,shortcuts,voiceMap}));},[theme,goal,macro,shortcuts,voiceMap]);
 useEffect(()=>{const listener=(e:BeforeUnloadEvent)=>{if(docsRef.current.some(t=>t.dirty)){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',listener);return()=>window.removeEventListener('beforeunload',listener);},[]);
 useEffect(()=>{const timer=setTimeout(()=>{for(const tab of documents.filter(t=>t.dirty)){const entry:RecoveryEntry={id:tab.doc.id,title:tab.doc.title,updatedAt:tab.doc.updatedAt,document:tab.doc,path:tab.handle?.path};if(window.desktop)window.desktop.recover(entry).catch(e=>toast('Recovery backup failed: '+e.message));else try{localStorage.setItem('finalcopy.recovery.'+tab.doc.id,JSON.stringify(entry));}catch{toast('Browser recovery storage is full. Download your FDX now.');}}},1000);return()=>clearTimeout(timer);},[documents]);
 useEffect(()=>{const listener=(e:KeyboardEvent)=>{if(e.isComposing||document.querySelector('[role=dialog],dialog[open]'))return;if(e.defaultPrevented)return;
 if(doc&&(e.metaKey||e.ctrlKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='k'&&!Object.values(shortcuts).includes('Ctrl+K')){e.preventDefault();showQuick(true);return}
 if(e.target instanceof HTMLElement&&e.target.closest('.cover-design')&&!(e.ctrlKey&&['s','p','o','n'].includes(e.key.toLowerCase())))return;const keys=(e.ctrlKey?'Ctrl+':'')+(e.altKey?'Alt+':'')+(e.shiftKey?'Shift+':'')+e.key.toUpperCase();const defaults:Record<string,string>={'Ctrl+G':'go-page','Ctrl+TAB':'cycle-tabs','Ctrl+Shift+TAB':'previous-tab','Ctrl+W':'close-tab','Ctrl+Alt+D':'dual','Ctrl+J':'note','Ctrl+Shift+D':'thesaurus','Ctrl+Shift+N':'template','Ctrl+Shift+P':'pdf','F1':'help','Ctrl+N':'new','Ctrl+O':'open','Ctrl+S':'save','Ctrl+Shift+S':'save-as','Ctrl+P':'print','Ctrl+F':'find'};if(doc?.settings.book?.enabled)defaults['Ctrl+H']='replace';defaults['Ctrl+Shift+X']='strike';for(const [name,key]of Object.entries(elementKeys))defaults[key]='element:'+name;for(const [id,key]of Object.entries(shortcuts)){if(!key)continue;for(const original of Object.keys(defaults))if(defaults[original]===id)delete defaults[original];defaults[key.replace(/\+([^+]+)$/,(m,last)=>'+'+last.toUpperCase())]=id;}const id=defaults[keys];if(id){e.preventDefault();commands.current(id);}};window.addEventListener('keydown',listener);return()=>window.removeEventListener('keydown',listener);},[shortcuts,focus,!!doc,doc?.settings.book?.enabled]);
 function startCollab(url:string,name:string,key:string,sessionId?:string){if(!doc)return;try{client.current?.destroy();const documentId=doc.id;sessionDocument.current=documentId;const c=new CollaborationClient(setCollabState,remote=>{setDocuments(all=>all.map(t=>t.doc.id===documentId?{...t,doc:{...remote,id:t.doc.id,sourceXml:t.doc.sourceXml,sourceParagraphIds:t.doc.sourceParagraphIds,settings:{...remote.settings,book:t.doc.settings.book}},dirty:true}:t));});client.current=c;c.start(url,name,key,sessionId,doc);}catch(e){toast((e as Error).message);}}
 const T=(id:string,label:string,icon:React.ElementType,large=false,active=false):Tool=>({id,label,icon,large,active});
 const groups:Record<string,Group[]>={
 Home:[{label:'Proofing',tools:[T('spelling','Spelling',FileCheck,true),T('thesaurus','Thesaurus',BookOpen,true)]},{label:'Clipboard',tools:[T('paste','Paste',Clipboard,true),T('cut','Cut',Scissors),T('copy','Copy',Copy)]},{label:'Font',tools:[T('bold','Bold',Bold),T('italic','Italic',Italic),T('underline','Underline',Underline),T('strike','Strikeout',Strikethrough)]},{label:'Insert',tools:[T('note','Script note',StickyNote),T('image','Image',Image)]},{label:'Script elements',tools:[T('custom-element','Element settings',Settings,true),T('dual','Dual dialogue',Columns2)]},{label:'Views',tools:[T('script','Script',AlignLeft,true,view==='Script'),T('scenes','Scene view',List,true,view==='Scenes'),T('cards','Index cards',LayoutGrid,true,view==='Cards'),T('board','Beat Board',Network,true,view==='Board'),T('outline','Outline',Layers,false,outline),T('navigator','Navigator',PanelLeft,false,navigator)]},{label:'Split',tools:[T('split','Split view',Columns2,true,split),T('typewriter','Typewriter',Type,true,typewriter),T('focus','Focus',Maximize2,true,focus),T('sprint','Writing sprint',Timer,true,!!activeSprint),T('theme','Appearance',Sun,true)]}],
 File:[{label:'Documents',tools:[T('new','New',FilePlus2,true),T('new-book','New book',BookOpen,true),T('new-document','New document',FileText,true),T('open','Open',FolderOpen,true),T('template','Templates',Layers,true)]},{label:'Save',tools:[T('save','Save',Save,true),T('save-as','Save as',Copy,true),T('save-template','Save template',FileText),T('versions','Version history',Clock)]},{label:'Output',tools:[T('pdf','Save PDF',Download,true),T('publish-reader','Prepare reader PDF',ShieldCheck,true),T('export','Export',Download,true),T('preview','Print preview',FileText,true),T('print','Print',Printer,true)]},{label:'Print options',tools:[T('toggle-title','Include title page',FileText,false,!!doc?.titlePage.trim()&&doc.settings.includeTitle!==false),T('toggle-mark','Watermark',Type,false,!!doc?.settings.watermark&&doc.settings.watermarkEnabled!==false),T('watermark','Edit watermark',Settings)]}],
 Edit:[{label:'History',tools:[T('undo','Undo',Undo2,true),T('redo','Redo',Redo2,true)]},{label:'Clipboard',tools:[T('cut','Cut',Scissors),T('copy','Copy',Copy),T('paste','Paste',Clipboard),T('select-all','Select all',Type)]},{label:'Find',tools:[T('find','Find / replace',Search,true),T('rename','Rename character',Users,true)]},{label:'Tracking',tools:[T('track','Track changes',PenLine,true,doc?.settings.trackChanges),T('changes','Review changes',FileCheck,true),T('compare','Compare',GitCompare,true)]}],
 View:[{label:'Views',tools:[T('script','Script',AlignLeft,true),T('preview','Page preview',FileText,true),T('board','Beat Board',Network,true),T('cards','Index cards',LayoutGrid,true),T('scenes','Scene view',List,true)]},{label:'Workspace',tools:[T('navigator','Navigator',PanelLeft,false,navigator),T('outline','Outline editor',Layers,false,outline),T('split','Split panels',Columns2,false,split)]},{label:'Appearance',tools:[T('theme','Appearance',theme==='light'?Moon:Sun,true),T('focus','Focus',Maximize2,true,focus),T('typewriter','Typewriter',Type,false,typewriter),T('suggestions',suggestions?'Suggestions on':'Suggestions off',MessageSquare,false,suggestions),T('mute',muted?'Enable sound':'Mute sound',Volume2,false,muted),T('classic','Classic view',List,false,classic),T('float','Float toolbar',Layers,false,floating)]}],
 Format:[{label:'Text',tools:[T('bold','Bold',Bold,true),T('italic','Italic',Italic,true),T('underline','Underline',Underline,true),T('strike','Strikeout',Strikethrough,true)]},{label:'Elements',tools:[T('custom-element','Custom element',Settings,true),T('dual','Dual dialogue',Columns2,true),T('alternate','Alternate dialogue',Copy,true)]},{label:'Document',tools:[T('page','Page setup',FileText,true),T('format-check','Format check',FileCheck,true)]}],
 Insert:[{label:'Insert',tools:[T('note','Script note',StickyNote,true),T('bookmark','Bookmark',Bookmark,true),T('image','Image',Image,true),T('emoji','Emoji / symbol',Type,true),T('break','Page break',FilePlus2,true)]},{label:'Story',tools:[T('outline-to-script','Outline to script',Layers,true),T('macro','Insert macro',PenLine,true)]}],
 Document:[{label:'Page',tools:[T('page','Page setup',Settings,true),T('title','Title page',FileText,true),T('watermark','Watermark',Type,true)]},{label:'Document tools',tools:[T('combine','Combine scripts',Layers,true),T('compare','Compare scripts',GitCompare,true),T('stats','Statistics',BarChart3,true)]}],
 Tools:[{label:'Proofing',tools:[T('format-check','Format check',FileCheck,true),T('thesaurus','Thesaurus',BookOpen,true),T('find','Find',Search,true)]},{label:'Speech',tools:[T('read',reading?'Stop reading':'Read aloud',reading?Square:Volume2,true),T('voices','Voices',Users)]},{label:'Writing',tools:[T('sprint','Writing sprint',Timer,true,!!activeSprint),T('activity','Writing activity',Target),T('preferences','Preferences',Settings,true),T('reports','Reports',BarChart3,true)]},{label:'Collaborate',tools:[T('collaborate','Collaboration',Users,true)]}],
 Production:[{label:'Scenes',tools:[T('numbers','Scene numbers',List,true,doc?.settings.showSceneNumbers),T('scene-number','Edit number',PenLine),T('omit','Omit / restore',X)]},{label:'Revisions',tools:[T('revision','Revision mode',Highlighter,true,doc?.settings.revisionMode),T('revision-setup','Revision sets',Layers),T('print-revised','Print revised pages',Printer),T('mark-revised','Mark revised',Flag),T('clear-revised','Clear revisions',X)]},{label:'Page locking',tools:[T('lock','Lock pages',Lock,true),T('unlock','Unlock all',Unlock,true)]},{label:'Breakdown',tools:[T('tag','Tag item',Tag,true),T('tag-characters','Tag characters',Users),T('reports','Reports',BarChart3,true)]}],
 Help:[{label:'Final Copy',tools:[T('help','User guide',BookOpen,true),T('about','About',Info,true),T('licenses','Licenses',FileText,true)]}]
 };
 function applyDialog(){if(!doc)return;

  if(modal==='scene-color')update(d=>{const p=d.paragraphs.find(p=>p.id===form.id);if(p)p.sceneColor=form.color;});
  if(modal==='page')update(d=>{for(const key of ['marginTop','marginBottom','marginLeft','marginRight','fontSize','lineHeight','startPage']){const value=Number(form[key]);if(Number.isFinite(value))(d.settings as any)[key]=Math.max(key==='startPage'?1:0,Math.min(key==='fontSize'?48:216,value));}d.settings.paper=form.paper==='A4'?'A4':'Letter';d.settings.font=form.font||'Courier Prime';d.settings.header=form.header;d.settings.footer=form.footer;});
  if(modal==='note')update(d=>d.notes.push({id:uid(),paragraphId:selected||d.paragraphs[0].id,text:form.text,color:form.color,resolved:false,author:'Writer'}));
  if(modal==='tag')update(d=>d.tags.push({id:uid(),paragraphId:selected||d.paragraphs[0].id,text:form.text,category:form.category}));
  if(modal==='alternate')update(d=>{const p=d.paragraphs.find(p=>p.id===selected);if(p)p.alternate=form.text.split('\n---\n').filter(Boolean);});
  if(modal==='scene-number')update(d=>{let i=d.paragraphs.findIndex(p=>p.id===selected);while(i>0&&d.paragraphs[i].kind!=='Scene Heading')i--;if(d.paragraphs[i]?.kind==='Scene Heading')d.paragraphs[i].sceneNumber=form.number;});
  if(modal==='rename')update(d=>{const from=form.from.trim(),to=form.to.trim();if(from&&to)d.paragraphs.forEach(p=>{if(p.kind==='Character'&&p.text.replace(/\s*\(.*\)$/,'').trim()===from)p.text=p.text.replace(from,to.toUpperCase());});});
  if(modal==='revision-setup')update(d=>{const id=uid();d.revisionSets.push({id,name:form.name,color:form.color,symbol:form.symbol||'*',date:new Date().toISOString().slice(0,10)});d.settings.activeRevision=id;});
  if(modal==='custom-element')update(d=>{if(form.name.trim())d.settings.elements[form.name]={left:Math.max(0,Number(form.left)||0),right:Math.max(0,Number(form.right)||0),before:Math.max(0,Number(form.before)||0),after:0,uppercase:false,next:form.next};});
  if(modal==='combine'){
   const other=otherScript.current||importDocument(form.text,'txt').document;
   update(d=>{const ids=new Map(other.paragraphs.map(p=>[p.id,uid()]));
    d.paragraphs.push(...other.paragraphs.map(p=>({...p,id:ids.get(p.id)!})));
    d.notes.push(...other.notes.filter(n=>ids.has(n.paragraphId)).map(n=>({...n,id:uid(),paragraphId:ids.get(n.paragraphId)!})));
    d.tags.push(...other.tags.filter(t=>ids.has(t.paragraphId)).map(t=>({...t,id:uid(),paragraphId:ids.get(t.paragraphId)!})));
   });
  }
  if(modal==='insert-text')editor.current?.insertText(form.text);
  if(modal==='preferences'){setGoal(Math.max(1,Number(form.goal)||1000));setMacro(form.macro);setShortcuts({save:form.save,find:form.find});if(form.font&&form.font!==doc.settings.font)update(d=>{const previous=d.settings.font;d.settings.font=form.font;Object.values(d.settings.elements).forEach(s=>{if(s.font===previous)s.font=form.font;});});}
  setModal('');
 }
 const jumpPages=modal==='go-page'?(form.panel==='other'?paginate(secondDoc).pages:layout?.pages):undefined;
 const jumpTarget=jumpPages?.find(p=>p.label.toUpperCase()===form.page.trim().toUpperCase())?.lines.find(line=>!line.continued);
 const inputField=(label:string,key:string,type='text')=><Field label={label}><input type={type} value={form[key]||''} onChange={e=>field(key,e.target.value)}/></Field>;
 const textField=(label:string,key:string,rows=6)=><Field label={label}><textarea rows={rows} value={form[key]||''} onChange={e=>field(key,e.target.value)}/></Field>;
 const dialogActions=<div className="dialog-actions"><button onClick={()=>setModal('')}>Cancel</button><button className="primary" onClick={applyDialog}>Apply</button></div>;
 return <div className={`app theme-${theme} ${focus?'focus-mode':''}`} style={{'--type-tint':dayLight.tint.join(','),'--type-paper-color':`rgb(${dayLight.tint.map(v=>Math.round(v*255*ambient/100)).join(',')})`,'--type-ambient':ambient/100,'--type-lamp':lampBrightness/100} as React.CSSProperties}>
  {doc&&<header className="titlebar"><button className="brand" onClick={()=>{dialog('about');}} aria-label="About Final Copy"><span className="brand-symbol">f<span>c</span></span><b>FINAL COPY</b></button><div className="quick-access"><button title="Library" aria-label="Open library" onClick={openLibrary}><LibraryBig size={16}/></button><button title="Quick actions · Ctrl+K" aria-label="Quick actions" onMouseDown={e=>e.preventDefault()} onClick={()=>showQuick(true)}><CommandIcon size={15}/></button><button title={doc.settings.book?.enabled?'New '+writingMode(doc):'New'} onClick={()=>command('new')}><FilePlus2 size={15}/></button><button title="Open" onClick={()=>command('open')}><FolderOpen size={15}/></button><button title="Save" disabled={!doc} onClick={()=>command('save')}><Save size={15}/></button>
   <button className="autosave-switch" role="switch" aria-label="AutoSave" aria-checked={autoSave}
    title="Save dated copies of all open files to Version history. Ctrl+S saves the original file."
    onMouseDown={e=>e.preventDefault()} onClick={toggleAutoSave}>AutoSave <i aria-hidden="true"/>{autoSave?'On':'Off'}</button><span/><button title="Undo" disabled={!doc} onClick={()=>command('undo')}><Undo2 size={15}/></button><button title="Redo" disabled={!doc} onClick={()=>command('redo')}><Redo2 size={15}/></button>
   {doc&&!doc.settings.book?.enabled&&view==='Script'&&<><span/>
    <button className="output-toggle" title="Show or hide the title page in the script, print and PDF" aria-pressed={doc.settings.includeTitle!==false&&!!(doc.titlePage||doc.titleRows?.length)} onClick={()=>command('toggle-title')}><FileText size={15}/> Title page</button>
    <button className="output-toggle" title="Show or hide the watermark in the script, print and PDF" aria-pressed={doc.settings.watermarkEnabled!==false&&!!doc.settings.watermark} onClick={()=>command('toggle-mark')}><Type size={15}/> Watermark</button>
    <button title="Edit watermark" onClick={()=>command('watermark')}><Settings size={14}/></button>
    <button title="Print preview · Ctrl+P" onClick={()=>command('preview')}><Printer size={15}/></button>
   </>}</div><div className="window-title">{current?tabTitle(current)+(current?.dirty?' •':''):'Welcome'}</div><select className="document-mode" aria-label="Document mode" value={writingMode(doc)} disabled={!doc} onChange={e=>{const target=e.target.value;secondaryFocused.current=false;updateBook(d=>switchWritingMode(d,target));setFocus(false);setTypewriter(false);setSelectedStats({words:0,uses:0});setView('Script');}}><option value="script">Script</option><option value="book">Book</option><option value="document">Document</option></select><button className="collab-button" hidden={!!doc?.settings.book?.enabled} disabled={!doc} onClick={()=>command('collaborate')}><Users size={15}/>{collabState.status==='connected'?'Session active':'Collaborate'}</button> {doc?.settings.revisionMode&&<button onClick={()=>command('revision-setup')}><strong>Revision mode</strong> · <span style={{borderBottom:'4px solid '+doc.revisionSets.find(r=>r.id===doc.settings.activeRevision)?.color}}>{doc.revisionSets.find(r=>r.id===doc.settings.activeRevision)?.name}</span></button>}</header>}
  {doc&&!focus&&!doc.settings.book?.enabled&&<WorkspaceToolbar recent={recent} openRecent={path=>void openRecent(path)} shortcuts={shortcuts} groups={groups} groupsOrder={tabs} tab={ribbon} setTab={setRibbon} classic={classic} setClassic={next=>{ribbonSeen.current=true;setClassic(next)}} floating={floating} setFloating={setFloating} hasDoc={!!doc} kind={kind} kinds={Object.keys(doc?.settings.elements||{})} setKind={k=>{setKind(k);writingEditor()?.setKind(k);}} command={command}/>}

  {documents.length>0&&<div className="document-tabs">{documents.map(t=><div key={t.doc.id} className={active===t.doc.id?'selected':''}><button title={t.handle?.path||t.doc.title} aria-current={active===t.doc.id?'page':undefined} onClick={()=>activateTab(t)}>{writingMode(t.doc)==='book'?<BookOpen size={14}/>:<FileText size={14}/>}<span>{tabTitle(t)}</span>{t.dirty&&<i className="dirty-dot" title="Unsaved changes"/>}</button><button aria-label={`Close ${t.doc.title}`} onClick={()=>closeDoc(t.doc.id)}><X size={13}/></button></div>)}<button className="new-tab" title={doc?.settings.book?.enabled?'New '+writingMode(doc):'New screenplay'} onClick={()=>command('new')}><Plus size={16}/></button>{focus&&<button className="exit-focus" onClick={()=>setFocus(false)}><Minimize2 size={14}/>Exit focus</button>}</div>}
  {doc&&quick&&<QuickActions mode={writingMode(doc)} groups={groups} shortcuts={shortcuts} command={command} close={()=>showQuick(false)} library={openLibrary}
     files={documents.filter(t=>t.doc.id!==active).map(t=>({label:tabTitle(t),open:()=>activateTab(t)}))}/>}
  {officeDraft&&<OfficeImport draft={officeDraft} close={()=>reviewOffice(null)} open={mode=>{reviewOffice(null);addManuscript(officeDraft,mode)}}/>}
  {libraryOpen&&<dialog role="dialog" aria-label="Your library" className="library-overlay"
   ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={()=>showLibrary(false)}
   onClick={e=>{if(e.target===e.currentTarget)showLibrary(false)}}>
   <div className="library-shell">
    <div className="library-actions">
     <button onClick={()=>{showLibrary(false);command('new-script')}}><FileText size={16}/>New script</button>
     <button onClick={()=>{showLibrary(false);command('new-book')}}><BookOpen size={16}/>New book</button>
     <button onClick={()=>{showLibrary(false);command('new-document')}}><FileText size={16}/>New document</button>
     <button onClick={()=>{showLibrary(false);command('open')}}><FolderOpen size={16}/>Open file</button>
     <button aria-label="Close library" onClick={()=>showLibrary(false)}><X size={17}/></button>
    </div>
    <RecentLibrary recent={recent} openRecent={path=>{showLibrary(false);void openRecent(path)}} history={()=>{showLibrary(false);void showHistory(true)}} browse={()=>{showLibrary(false);command('open')}}/>
   </div>
  </dialog>}
  {!doc?<StartScreen recent={recent} recoveries={recoveries} theme={theme} command={command} history={()=>void showHistory(true)}
   openRecent={path=>void openRecent(path)} restore={r=>{
    addDocument(r.document);
    setDocuments(all=>all.map(t=>t.doc.id===r.id?{...t,dirty:true}:t));
    setRecoveries(list=>list.filter(item=>item.id!==r.id));
   }}/>:<>
  {notice&&!focus&&<div className="notice-bar"><Info size={15}/><span>{notice}</span><button aria-label="Dismiss compatibility notice" onClick={()=>setNotice('')}><X size={14}/></button></div>}
  {outline&&!focus&&!doc.settings.book?.enabled&&<div className="outline-editor"><div className="outline-heading"><Layers size={15}/><strong>Outline</strong><button onClick={()=>command('outline-to-script')}>Send to script</button><button onClick={()=>setOutline(false)} aria-label="Close outline"><X size={13}/></button></div><div className="outline-lanes" style={{overflowX:"auto"}}><div style={{paddingLeft:130,display:"flex",width:"max-content"}}>{Array.from({length:Math.max(30,...doc.beats.map(b=>Math.ceil(b.pageGoal||1)))},(_,i)=><small key={i} style={{width:64}}>{i+1}</small>)}</div>{[0,1,2].map(lane=><div className="outline-lane" key={lane} style={{minWidth:Math.max(30,...doc.beats.map(b=>b.pageGoal||1))*64+130,position:'relative',height:32,backgroundImage:'repeating-linear-gradient(90deg,transparent 0 63px,#9995 63px 64px)',backgroundPosition:'130px 0'}} onDragOver={e=>allowBeatDrop(e)} onDrop={e=>{e.preventDefault();const item=dragItem(e.dataTransfer,beatType,doc.id);const page=1+Math.max(0,Math.floor((e.clientX-e.currentTarget.getBoundingClientRect().left-130)/64));if(item)update(d=>{const b=d.beats.find(b=>b.id===item.id);if(b)place(b,page,lane);});}}><span>{laneNames[lane]}</span>{doc.beats.filter(b=>(b.lane||0)===lane&&(b.pageStart||b.pageGoal)).map(b=><button key={b.id} draggable onDragStart={e=>beginDrag(e.dataTransfer,beatType,{doc:doc.id,id:b.id})} style={{background:b.color,color:'#1c2522',fontWeight:600,position:'absolute',left:130+((b.pageStart||b.pageGoal||1)-1)*64,width:Math.max(1,(b.pageGoal||1)-(b.pageStart||b.pageGoal||1))*64}} onClick={()=>b.sceneId?select(b.sceneId):setView('Board')}>{b.title}<small>{b.pageGoal?'p. '+b.pageGoal:''}</small></button>)}</div>)}</div></div>}
  {showWritingControls&&<div className="writing-controls" data-ready={controlsReady} onMouseDown={e=>{if(!(e.target as HTMLElement).closest('input'))e.preventDefault()}}>
   {typewriter&&<><button aria-expanded={lightingOpen} onClick={()=>setLightingOpen(!lightingOpen)}><Lightbulb size={14}/><span>Lighting</span></button>{lightingOpen&&<div className="type-light-controls" role="group" aria-label="Typewriter lighting"><label className="follow-daylight">Follow Time Of Day<input type="checkbox" checked={autoRoom} onChange={e=>{if(!e.target.checked){setRoomMood(dayMinute);localStorage.setItem('fc-daylight-minute',String(dayMinute))}setAutoRoom(e.target.checked);setClockTime(new Date());localStorage.setItem('fc-auto-room',e.target.checked?'on':'off')}}/></label><label><span className="daylight-phase">{dayLight.name}</span><input aria-label="Room atmosphere" aria-valuetext={dayLight.name} type="range" min="0" max="1440" step="1" disabled={autoRoom} value={dayMinute} onChange={e=>{setRoomMood(+e.target.value);localStorage.setItem('fc-daylight-minute',e.target.value)}}/></label><label>Paper ambient light <input aria-label="Room light" type="range" min="0" max="100" value={ambient} onChange={e=>{setAmbient(+e.target.value);localStorage.setItem('fc-ambient',e.target.value);window.dispatchEvent(new Event('type-light-change'));}}/></label><label>Lamp <input aria-label="Typewriter lamp" type="range" min="0" max="100" value={lampBrightness} onChange={e=>{setLampBrightness(+e.target.value);localStorage.setItem('fc-lamp',e.target.value);window.dispatchEvent(new Event('type-light-change'));}}/></label></div>}</>}
   <button onClick={()=>command('suggestions')}><MessageSquare size={14}/><span>{suggestions?'Suggestions on':'Suggestions off'}</span></button>
   <button onClick={()=>{setFocus(!focus);editor.current?.focus();}}><Minimize2 size={14}/><span>{focus?'Focus mode off':'Focus mode on'}</span></button>
   {typewriter
    ? <button onClick={()=>{setTypewriter(false);setFocus(false);editor.current?.focus();}}><X size={14}/><span>Exit Typewriter</span></button>
    : <button onClick={()=>command('typewriter')}><Type size={14}/><span>Typewriter on</span></button>}
  </div>}{doc.settings.book?.enabled?<BookEditor history={()=>command("versions")} imported={(title,content)=>addManuscript({title,content},writingMode(doc)==='document')} key={doc.id+writingMode(doc)} ref={bookEditor} doc={doc} words={bookWords} update={updateBook} selection={text=>countSelection(text,doc)} print={()=>command('print')} pdf={()=>command('pdf')}/>:<><main className="workspace">{navigator&&!focus&&<aside className="navigator"><div className="navigator-header"><strong>Navigator</strong><button aria-label="Hide navigator" onClick={()=>setNavigator(false)}><X size={14}/></button></div><div className="navigator-tabs">{['Scenes','Characters','Notes','Tags'].map(t=><button key={t} className={nav===t?'active':''} onClick={()=>setNav(t)}>{t}</button>)}</div>
   {nav==='Scenes'?<SceneNavigator key={doc.id} input={sceneSearch} scenes={scenes} paragraphs={doc.paragraphs} notes={doc.notes} current={currentSceneId}
    select={select} sceneInk={sceneInk} editColor={(id,color)=>dialog('scene-color',{id,color})} dismiss={()=>editor.current?.focus()}
    report={()=>{setReportType('Scenes');dialog('reports');}}/>:<>
<label className="navigator-search"><Search size={13}/><input aria-label="Filter navigator" placeholder={`Filter ${nav.toLowerCase()}…`} value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="navigator-list">{nav==='Characters'&&characters.filter(c=>c.name.toLowerCase().includes(search.toLowerCase())).map(c=><button className="character-row" key={c.name} onClick={()=>select(doc.paragraphs.find(p=>p.kind==='Character'&&p.text.startsWith(c.name))!.id)}><span className="avatar">{c.name.slice(0,1)}</span><span><b>{c.name}</b><small>{c.lines} dialogue blocks · {c.scenes} scenes</small></span><em>{c.words}</em></button>)}{nav==='Notes'&&doc.notes.filter(n=>n.text.toLowerCase().includes(search.toLowerCase())).map(n=><div className={'note-card '+(n.resolved?'resolved':'')} key={n.id} style={{borderLeftColor:n.color}}><button onClick={()=>select(n.paragraphId)}>{n.text}</button><footer>{n.author}<button title="Resolve / reopen note" onClick={()=>update(d=>{const note=d.notes.find(x=>x.id===n.id);if(note)note.resolved=!note.resolved;})}><Check size={13}/></button><button title="Delete note" onClick={()=>update(d=>d.notes=d.notes.filter(x=>x.id!==n.id))}><X size={13}/></button></footer></div>)}{nav==='Tags'&&doc.tags.filter(t=>(t.text+t.category).toLowerCase().includes(search.toLowerCase())).map(t=><div className="tag-row" key={t.id}><Tag size={14}/><button onClick={()=>select(t.paragraphId)}><b>{t.text}</b><small>{t.category}</small></button><button title="Remove tag" onClick={()=>update(d=>d.tags=d.tags.filter(x=>x.id!==t.id))}><X size={12}/></button></div>)}</div><div className="navigator-footer"><span>{nav==='Characters'?characters.length:nav==='Notes'?doc.notes.length:doc.tags.length} {nav.toLowerCase()}</span><button onClick={()=>{setReportType(nav);dialog('reports');}} title="Open report"><BarChart3 size={14}/></button></div>
   </>}</aside>}
  <section className="work-surface"><div ref={sizing.panels} className="writing-panels"><div className="primary-pane" onFocusCapture={()=>{secondaryFocused.current=false}}>{view==='Script'&&<><div className="ruler"><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span></div><div className="workspace-scroll" onDragOverCapture={e=>allowBeatDrop(e)} onDropCapture={e=>dropOnPaper(e,doc,update)}>{doc.settings.includeTitle!==false&&(doc.titlePage||doc.titleRows?.length)&&<TitleEditor key={'title-'+doc.id} doc={doc} apply={update} zoom={split&&!focus&&sizing.left&&layout?Math.min(zoom,Math.max(10,(sizing.left-42)*75/layout.width)):activeSprint&&writingWidth&&layout?Math.min(zoom,Math.max(10,(writingWidth-76)*75/layout.width)):zoom}/>}<ScreenplayEditor key={doc.id} ref={editor} document={doc} onChange={paragraphsChanged} onSelection={(id,k,hint?:string,page?:string,text='')=>{if(secondaryFocused.current)return;countSelection(text,doc);setSelected(id);setKind(k);setTypingHint(hint||'');setCaretPage(page||'');}} zoom={split&&!focus&&sizing.left&&layout?Math.min(zoom,Math.max(10,(sizing.left-42)*75/layout.width)):activeSprint&&writingWidth&&layout?Math.min(zoom,Math.max(10,(writingWidth-76)*75/layout.width)):zoom} typewriter={typewriter} suggestions={suggestions}/><div className="writing-end">END OF DOCUMENT · {layout?.pages.length} calculated {layout?.pages.length===1?'page':'pages'}</div></div></>}{view==='Board'&&<Board fitWidth={split?sizing.left:undefined} document={doc} onChange={update}/>}{view==='Preview'&&<PrintPreview doc={doc} pages={layout?.pages.length||1} command={command}/>}{view==='Cards'&&<IndexCards doc={doc} update={update}/>} {view==='Scenes'&&<div className="scene-view"><div className="scene-view-title"><h2>Scene view</h2><span>{scenes.length} {scenes.length===1?'scene':'scenes'}</span></div><div className="scene-cards">{scenes.map(s=><article key={s.id}><header><span>SCENE {s.number}</span><small>PAGE {s.page}</small></header><button className="scene-heading" onClick={()=>select(s.id)}>{s.text}</button><textarea aria-label={`Summary for scene ${s.number}`} placeholder="Add a scene summary…" value={s.summary||''} onChange={e=>update(d=>{const p=d.paragraphs.find(p=>p.id===s.id);if(p)p.summary=e.target.value;})}/><footer><button onClick={()=>moveScene(s.id,-1)} title="Move scene earlier"><ArrowUp size={14}/></button><button onClick={()=>moveScene(s.id,1)} title="Move scene later"><ArrowDown size={14}/></button><button onClick={()=>select(s.id)}>Go to scene →</button></footer></article>)}</div></div>}</div>{split&&!focus&&<>{sizing.divider}<div className="split-preview" style={{flex:"0 0 calc("+(100-sizing.ratio)+"% - "+(8*(100-sizing.ratio)/100)+"px)"}}>{<div className="split-options"><label><select aria-label="Split view content" value={splitView} onChange={e=>setSplitView(e.target.value)}>{["Script","Beat Board","Preview","Index cards"].map(v=><option key={v}>{v}</option>)}</select></label>{splitView==="Script"&&<select aria-label="Split script document" value={secondDoc.id===doc.id?'':secondId} onChange={e=>setSecondId(e.target.value)}><option value="">Current document</option>{documents.filter(t=>!t.doc.settings.book?.enabled&&t.doc.id!==active).map(t=><option key={t.doc.id} value={t.doc.id}>{tabTitle(t)}</option>)}</select>}</div>}{splitView==='Script'?<div className="workspace-scroll" onFocusCapture={()=>{secondaryFocused.current=true}}><ScreenplayEditor key={secondDoc.id} ref={secondaryEditor} document={secondDoc} onChange={p=>paragraphsChanged(p,secondDoc.id)} onSelection={(id,k,_hint,_page,text)=>{if(secondaryFocused.current){countSelection(text,secondDoc);setSelected(id);setKind(k)}}} zoom={Math.min(zoom,Math.max(10,(sizing.right-42)*75/paginate(secondDoc).width))} typewriter={false} suggestions={suggestions}/></div>:splitView==='Beat Board'?<Board fitWidth={sizing.right} document={doc} onChange={update}/>:splitView==='Index cards'?<IndexCards doc={doc} update={update}/>:<iframe title="Live page preview" sandbox="allow-same-origin" srcDoc={printHtml(doc,{includeTitle:false}).replace('</head>', '<style>body{zoom:'+Math.max(.1,(sizing.right-32)*.75/(layout?.width||612))+'}</style></head>')}/>}</div></>}</div></section>{activeSprint&&view==='Script'&&<SprintClock pageBreak={()=>editor.current?.command('sprint-break')} s={activeSprint} edit={()=>command('sprint')} save={setSprint} stop={()=>setSprint(undefined)}/>}</main></>}
  </>}
  <footer className="statusbar"><span className="status-dot"/><span className="status-message">{message}</span>{doc&&<><span className="status-separator"/><button hidden={doc.settings.book?.enabled} title="Go to page (Ctrl+G)" onClick={()=>{secondaryFocused.current=false;command('go-page')}}>Page {caretPage||layout?.paragraphPages[selected]||'1'} of {layout?.pages.length}</button><span>{(doc.settings.book?.enabled?bookWords:wordCount).toLocaleString()} words</span>{selectedStats.words>0&&<span className="selection-count">{selectedStats.words} selected · {selectedStats.uses} occurrences</span>}<span hidden={doc.settings.book?.enabled} className="element-status">{kind}</span><span hidden={doc.settings.book?.enabled} className="key-hint">{typingHint}</span><button title="Sprint timer" onClick={()=>command('sprint')}><Timer size={15}/>{activeSprint?'Sprint active':'Sprint'}</button><button title="Daily writing goal" onClick={()=>command('activity')}><Target size={13}/>{Math.min(100,Math.round((activity[dayKey(new Date())]||0)/goal*100))}%</button><button title="Appearance" onClick={()=>command('theme')}><Moon size={14}/></button><button title="Focus mode" onClick={()=>command('focus')}><Maximize2 size={14}/></button><input aria-label="Zoom" type="range" min="50" max="150" step="5" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/><span>{zoom}%</span></>}</footer>
  <input ref={input} hidden type="file" accept=".fdx,.fcx,.fdxt,.txt,.fountain,.rtf,.fcf,.fdr,.fdt,.docx,.odt" onChange={async e=>{
   const target=e.currentTarget,f=target.files?.[0];target.value='';if(!f)return;
   const format=f.name.split('.').at(-1)?.toLowerCase()||'txt',office=format==='docx'||format==='odt';
   if(office&&f.size>25*1024*1024){dialog('message',{title:'Open failed',body:'Choose a draft under 25 MB.'});return}
   try{openFile({handle:{path:f.name,fingerprint:''},name:f.name,content:office?'':await f.text(),format,bytes:office?new Uint8Array(await f.arrayBuffer()):undefined})}
   catch(err){dialog('message',{title:'Open failed',body:String(err)})}
  }}/>
  <input ref={docImage} hidden type="file" accept="image/png,image/jpeg,image/gif" onChange={e=>{const f=e.target.files?.[0];if(f){if(f.size>5*1024*1024){toast('Choose an image smaller than 5 MB');return;}const reader=new FileReader();reader.onload=()=>{update(d=>{const index=d.paragraphs.findIndex(p=>p.id===selected);const p=createParagraph('General',f.name);p.image=String(reader.result);d.paragraphs.splice(index+1,0,p);});};reader.readAsDataURL(f);}e.target.value='';}}/>
   {modal==='sprint'&&<SprintSetup current={activeSprint} id={active} pages={pageCount} close={()=>setModal('')} save={value=>{setSprint(value);setView('Script');setModal('');requestAnimationFrame(()=>editor.current?.focus());}}/>}
  {publishDoc&&<PublishDialog doc={publishDoc} close={()=>setPublishDoc(null)} toast={toast}/>} 
  {modal&&modal!=='sprint'&&<Dialog title={form.title&&['message','insert-text'].includes(modal)?form.title:({'go-page':'Go to page','thesaurus':'Thesaurus','activity':'Writing activity','import-review':'Review reconstructed screenplay','versions':'Version history','watermark':'Watermark','scene-color':'Scene background color','page':'Page setup','note':'Add script note','find':'Find and replace','template':'New from template','export':'Export screenplay','about':'About Final Copy','help':'Writing with Final Copy','preferences':'Preferences','alternate':'Alternate dialogue','rename':'Rename character','changes':'Review tracked changes','revision-setup':'Revision sets','scene-number':'Edit scene number','tag':'Tag selected item','custom-element':'Custom element','reports':'Script reports','compare':'Compare scripts','combine':'Combine scripts','voices':'Read-aloud voices','collaborate':'Collaboration','close':'Unsaved changes'} as Record<string,string>)[modal]||modal} onClose={()=>setModal('')} wide={['watermark','reports','changes','compare','help','collaborate','message'].includes(modal)}>
   {modal==='thesaurus'&&<Thesaurus initialWord={form.word||''} onInsert={text=>{editor.current?.insertText(text);setModal('');}}/>}
   {modal==='activity'&&<><p><b>{activity[dayKey(new Date())]||0} / {goal} words today</b> · {streak(activity)} day writing streak</p><p>Counts words added while editing on this device. Opening or restoring a draft does not add to the total.</p><div className="dialog-actions"><button onClick={()=>command('preferences')}>Edit daily goal</button><button className="primary" onClick={()=>command('sprint')}>Writing sprint</button></div><div className="report-output">{Object.entries(activity).sort(([a],[b])=>b.localeCompare(a)).slice(0,30).map(([date,count])=><p key={date}>{date} · {count} words added</p>)}</div></>}
   {modal==='import-review'&&pendingImport.current&&<><p>{form.name} · Check the inferred element types before opening the draft.</p><div className="search-results">{pendingImport.current.doc.paragraphs.map(p=><label key={p.id}><select aria-label="Inferred element" defaultValue={p.kind} onChange={e=>{p.kind=e.target.value;}}>{ELEMENTS.map(k=><option key={k}>{k}</option>)}</select> {p.text}</label>)}</div><div className="dialog-actions"><button onClick={()=>{pendingImport.current=null;setModal('');}}>Cancel</button><button onClick={()=>{const item=pendingImport.current!;pendingImport.current=null;addDocument(item.doc,undefined,item.issues);}}>Open reviewed draft</button></div></>}
   {modal==='versions'&&<><p>Autosave keeps dated drafts after a 3-second pause or every 30 seconds of continuous writing. Opening a version creates a separate working copy.</p><div className="dialog-actions">{doc&&<button onClick={()=>void showHistory(!allVersions)}>{allVersions?'This file':'All files'}</button>}{window.desktop&&<button onClick={()=>void window.desktop!.showVersions().catch(e=>toast(String(e)))}>Open versions folder</button>}</div>{versions.length?<div className="search-results">{versions.map(v=><button key={v.documentId+v.filename} onClick={()=>void restoreVersion(v)}><strong>{v.title}</strong> <time>{new Date(v.savedAt).toLocaleString()}</time> · Open copy</button>)}</div>:<p>No saved versions yet.</p>}</>}
   {modal==='template'&&<div className="template-grid">{['Screenplay','Television','Stageplay','Beat outline'].map(t=><button key={t} onClick={()=>addDocument(newDocument(t))}><FileText size={28}/><b>{t}</b><small>Original Final Copy template</small></button>)}</div>}
   {modal==='watermark'&&doc&&<WatermarkEditor doc={doc} close={()=>setModal('')} apply={fn=>{update(fn);setModal('')}}/>}
   {modal==='scene-color'&&<><Field label="Scene background"><input type="color" value={form.color} onChange={e=>field('color',e.target.value)}/></Field><button onClick={()=>{update(d=>{const p=d.paragraphs.find(p=>p.id===form.id);if(p)delete p.sceneColor;});setModal('');}}>Reset color</button>{dialogActions}</>}
   {modal==='page'&&<><div className="form-grid"><Field label="Paper"><select value={form.paper} onChange={e=>field('paper',e.target.value)}><option>Letter</option><option>A4</option></select></Field>{inputField('Font family','font')}{['fontSize','lineHeight','marginTop','marginBottom','marginLeft','marginRight','startPage'].map(k=><React.Fragment key={k}>{inputField(k.replace(/([A-Z])/g,' $1')+' (points, except start page)',k,'number')}</React.Fragment>)}</div>{inputField('Header · supports {page}, {title}, {date}','header')}{inputField('Footer','footer')}{dialogActions}</>}
   {(modal==='note'||modal==='tag')&&<>{textField(modal==='note'?'Note':'Tagged text','text')}{modal==='note'?inputField('Color','color','color'):<Field label="Category"><select value={form.category} onChange={e=>field('category',e.target.value)}>{['Cast','Props','Costume','Makeup','Vehicles','Locations','Sound','Special effects','Other'].map(t=><option key={t}>{t}</option>)}</select></Field>}{dialogActions}</>}
   {modal==='go-page'&&<form onSubmit={e=>{
    e.preventDefault();if(!jumpTarget)return;
    const pane=form.panel==='other'?secondaryEditor:editor;
    if(pane===editor)setView('Script');
    setModal('');
    requestAnimationFrame(()=>pane.current?.selectParagraph(jumpTarget.paragraphId,jumpTarget.from));
   }}>
    <Field label="Page number"><input autoFocus aria-label="Page number" onFocus={e=>e.target.select()} value={form.page||''} onChange={e=>field('page',e.target.value)}/></Field>
    <p>{form.page&&!jumpTarget?'No text on that page. ':''}{jumpPages?.length} {jumpPages?.length===1?'page':'pages'} in this script</p>
    <div className="dialog-actions"><button type="button" onClick={()=>setModal('')}>Cancel</button><button className="primary" type="submit" disabled={!jumpTarget}>Go to page</button></div>
   </form>}
   {modal==='find'&&<>{inputField('Find','find')}{inputField('Replace with','replace')}<div className="search-results">{doc?.paragraphs.filter(p=>form.find&&p.text.toLowerCase().includes(form.find.toLowerCase())).map(p=><button key={p.id} onClick={()=>{select(p.id);setModal('');}}><small>{p.kind}</small>{p.text}</button>)}</div><div className="dialog-actions"><span>{doc?.paragraphs.filter(p=>form.find&&p.text.toLowerCase().includes(form.find.toLowerCase())).length||0} matching paragraphs</span><button disabled={!form.find} className="primary" onClick={()=>{const find=form.find;if(!find)return;update(d=>d.paragraphs.forEach(p=>{replaceInParagraph(p,find,form.replace);}));toast('Replaced exact case-sensitive matches');}}>Replace all (match case)</button></div></>}
   {modal==='export'&&<><Field label="Format"><select value={form.format} onChange={e=>field('format',e.target.value)}>{[['pdf','PDF · paginated'],['fdx','Final Draft XML (.fdx)'],['fdxt','Final Draft XML template (.fdxt)'],['rtf','Rich text (.rtf)'],['txt','Plain text'],['fountain','Fountain'],['html','HTML'],['dialogue','Dialogue table (.txt)'],['scenes','Scene list (.txt)']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></Field><p className="muted">FDX preserves Final Copy project data in an extension. Other formats may contain only text and selected formatting. Keep an FDX master copy.</p><div className="dialog-actions"><button onClick={()=>setModal('')}>Cancel</button><button className="primary" onClick={()=>{void exportFile(form.format);setModal('');}}>Export</button></div></>}
   {modal==='about'&&<div className="about"><div className="welcome-mark"><PenLine size={30}/></div><h1>Final Copy</h1><p>{appVersion} · {window.navigator.platform.includes('Mac')?'macOS':'Windows'} desktop</p><p>An independent writing studio for screenplays, books and documents.<br/>Licensed under GPL-3.0-only.</p><div className="about-caution">Full Final Draft compatibility remains unverified. Legacy FDR/FDT, complete production metadata mapping, pixel-exact appearance, and matching-font pagination still require work and reference testing.</div><p>Final Draft is a trademark of its respective owner. Final Copy is not affiliated with or endorsed by Final Draft.</p><button onClick={()=>command('licenses')}>View licenses</button></div>}
   {modal==='help'&&<div className="help-content"><h3>Find a command or tab</h3><p>Press Ctrl+K or ⌘K, type a few letters and press Enter. In Script, Ctrl+Shift+F searches scenes by heading and @speaker.</p><h3>Books and documents</h3><p>Choose Book for facing pages and Document for single pages. They share the same text. Script has a separate writing area. Open Word or OpenDocument drafts to import a copy. Save an editable Final Copy file with Ctrl+S and use Export DOCX for a Word copy.</p><h3>Write with the keyboard</h3><p>Use Enter and Tab to move between screenplay elements. The status bar shows the choices at the caret. Press Enter on an empty paragraph to choose an element. Use Ctrl+B, Ctrl+I, and Ctrl+U to style selected text.</p><h3>Shape the story</h3><p>The Navigator takes you to scenes, characters, notes, and tags. Use Index Cards to write summaries and reorder scenes. On the Beat Board, double-click a card to edit; drag its header to move it. Select a beat and choose Connect to link two beats.</p><h3>Protect your work</h3><p>Save as FDX with Ctrl+S. AutoSave beside Save controls dated versions for all scripts. Crash recovery stays enabled when AutoSave is off. File → Version history opens dated autosaves in separate tabs. The desktop app creates a .bak before overwriting and detects external modifications. Keep original files when testing compatibility.</p><h3>Print and production</h3><p>Page Preview and PDF share one layout engine. Page breaks are derived without changing your text. Dual dialogue prints in two columns and can be edited on the page. Page locks currently anchor paragraphs; exact Final Draft production pagination and metadata editing are not yet verified.</p><h3>Work together</h3><p>Run the included self-hosted server, open Tools → Collaboration, and host a session. Guests enter the server address and session ID, then wait for host approval. Use a TLS reverse proxy for internet hosting.</p></div>}
   {modal==='message'&&<pre className="message-content">{form.body}</pre>}
   {modal==='preferences'&&<>{inputField('Document font','font')}{inputField('Writing goal (words)','goal','number')}<div className="form-grid">{inputField('Save shortcut','save')}{inputField('Find shortcut','find')}</div>{textField('Text macro · Insert → Insert macro','macro',4)}<p className="small">Shortcuts use Ctrl+, Shift+, and Alt+ prefixes. Font substitution may change pagination.</p>{dialogActions}</>}
   {modal==='alternate'&&<>{textField('Separate alternate lines with a line containing ---','text',8)}{selectedParagraph?.alternate?.map((text,i)=><button className="alternate-choice" key={i} onClick={()=>{update(d=>{const p=d.paragraphs.find(p=>p.id===selected);if(p){const old=p.text;p.text=text;p.alternate![i]=old;}});setModal('');}}>Use: {text}</button>)}{dialogActions}</>}
   {modal==='rename'&&<><Field label="Character"><select value={form.from} onChange={e=>field('from',e.target.value)}>{characters.map(c=><option key={c.name}>{c.name}</option>)}</select></Field>{inputField('New character name','to')}<p className="small">Changes character cues; narrative mentions are left for Find and Replace.</p>{dialogActions}</>}
   {modal==='changes'&&<><p className="muted">Review additions, removals, text and formatting changes.</p>{doc?.changes.length?doc.changes.map(c=><div className="change-card" key={c.id}><small>{c.author} · {new Date(c.date).toLocaleString()}</small><del>{c.before||'(added paragraph)'}</del><ins>{c.after||'(removed paragraph)'}</ins><div><button onClick={()=>update(d=>d.changes=d.changes.filter(x=>x.id!==c.id))}>Accept</button><button onClick={()=>update(d=>{if(!rejectChange(d,c))toast('This paragraph has newer edits. Review them before rejecting.');})}>Reject</button></div></div>):<p>No tracked changes.</p>}</>}
   {modal==='revision-setup'&&<><Field label="Active revision"><select value={doc?.settings.activeRevision} onChange={e=>update(d=>d.settings.activeRevision=e.target.value)}>{doc?.revisionSets.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></Field><h3>Add a revision set</h3>{inputField('Name','name')}<div className="form-grid">{inputField('Color','color','color')}{inputField('Mark','symbol')}</div>{dialogActions}</>}
   {modal==='scene-number'&&<>{inputField('Scene number','number')}{dialogActions}</>}
   {modal==='custom-element'&&<>{inputField('Element name','name')}<div className="form-grid">{inputField('Extra left indent (points)','left','number')}{inputField('Extra right indent (points)','right','number')}{inputField('Space before (points)','before','number')}<Field label="Next element on Enter"><select value={form.next} onChange={e=>field('next',e.target.value)}>{Object.keys(doc?.settings.elements||{}).map(k=><option key={k}>{k}</option>)}</select></Field></div>{dialogActions}</>}
   {modal==='reports'&&doc&&<><div className="report-toolbar"><select aria-label="Report type" value={reportType} onChange={e=>setReportType(e.target.value)}>{['Scenes','Characters','Cast','Locations','Notes','Tags','Elements','Statistics'].map(r=><option key={r}>{r}</option>)}</select><button onClick={()=>{const output=createReport(doc,reportType);if(window.desktop)void window.desktop.exportFile(output,'txt',doc.title+' - '+reportType);else download(output,reportType+'.txt');}}><Download size={15}/>Export report</button></div><pre className="report-output">{createReport(doc,reportType)}</pre></>}
   {(modal==='compare'||modal==='combine')&&<Field label="Choose a second screenplay"><input type="file" accept=".fdx,.fcx,.fdxt,.fountain,.txt,.rtf" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{const other=importDocument(await file.text(),file.name.split('.').at(-1)||'txt').document;otherScript.current=other;setForm(f=>({...f,text:other.paragraphs.map(p=>p.text).join('\n'),result:''}));}catch(error){toast(String(error));}}}/></Field>}
   {modal==='compare'&&doc&&<>{textField('Paste another draft as plain text','text',8)}<button onClick={()=>{const other=form.text.split(/\r?\n/).filter(x=>x.trim());const ours=doc.paragraphs.map(p=>p.text);field('result',ours.map((line,i)=>line===other[i]?'  '+line:'− '+line+'\n+ '+(other[i]||'')).join('\n')+(other.length>ours.length?'\n'+other.slice(ours.length).map(x=>'+ '+x).join('\n'):''));}}>Compare paragraphs</button><pre className="report-output">{form.result||'Comparison appears here.'}</pre></>}
   {modal==='combine'&&<>{textField('Paste the script to append (plain text)','text',12)}{dialogActions}</>}
   {modal==='insert-text'&&<>{inputField('Text or emoji','text')}<div className="emoji-grid">{'🎬 🎥 🎭 🎞️ 🔑 💎 🗝️ 💡 💥 ❤️ 😄 😢 🚀 ⭐ ★ ☆ ♥ → ← — … ✓ ☀ ☁ ☎ ♪'.split(' ').map(s=><button key={s} onClick={()=>field('text',(form.text||'')+s)}>{s}</button>)}</div>{dialogActions}</>}
   {modal==='voices'&&<><p>Use installed Windows voices. No cloud speech service is required.</p>{['Narrator',...characters.map(c=>c.name)].map(name=><Field key={name} label={name}><select value={voiceMap[name]||''} onChange={e=>setVoiceMap(v=>({...v,[name]:e.target.value}))}><option value="">Default system voice</option>{speechSynthesis.getVoices().map(v=><option key={v.name}>{v.name}</option>)}</select></Field>)}</>}
   {modal==='collaborate'&&<CollabPanel state={collabState} onStart={startCollab} onApprove={(id,allow)=>client.current?.approve(id,allow)} onChat={text=>client.current?.chat(text)} onLeave={()=>client.current?.stop()}/>}
   {modal==='close'&&<><p>This document has unsaved changes. Save it before closing, or explicitly discard the edits.</p><div className="dialog-actions"><button onClick={()=>setModal('')}>Keep writing</button><button onClick={()=>{removeDoc(form.id);setModal('');}}>Discard changes</button><button className="primary" onClick={()=>{const closing=form.id;const savedDoc=docsRef.current.find(t=>t.doc.id===closing)?.doc;void save(false,false,closing).then(ok=>{if(ok&&docsRef.current.find(t=>t.doc.id===closing)?.doc===savedDoc){removeDoc(closing);setModal('');}});}}>Save</button></div></>}
  </Dialog>}
 </div>;
}
