import {useLayoutEffect,useRef,useState,type ElementType} from 'react';
import {Command,CornerDownLeft,Search,FileText,LibraryBig} from 'lucide-react';
import {keys} from './WorkspaceToolbar';
import './quick-actions.css';

type Tool={id:string;label:string;icon:ElementType;disabled?:boolean};
type Action={label:string;area:string;shortcut?:string;icon:ElementType;execute:()=>void};

export function QuickActions({groups,mode,files,shortcuts,command,library,close}:{
 groups:Record<string,{tools:Tool[]}[]>; mode:string;
 files:{label:string;open:()=>void}[];shortcuts:Record<string,string>;
 command:(id:string)=>void;library:()=>void;close:()=>void
}){
 const [query,search]=useState(''),[index,select]=useState(0);
 const modal=useRef<HTMLDialogElement>(null);
 const rows=useRef<HTMLDivElement>(null);
 const options:Action[]=[{label:'Open library',area:'Files',icon:LibraryBig,execute:library}];
 const seen=new Set<string>();
 function add(id:string,label:string,area:string,icon:ElementType=Command){
  if(seen.has(id))return;
  seen.add(id);
  options.push({label,area,icon,shortcut:shortcuts[id]||keys[id],execute:()=>command(id)});
 }
 add('new-script','New screenplay','Create');
 add('new-book','New book','Create');
 add('new-document','New document','Create');
 for(const file of files)options.push({label:file.label,area:'Switch tab',icon:FileText,execute:file.open});
 if(mode!=='script'){
  add('docx','Export Word document (.docx)','File');
  add('image','Insert image','Insert');
  add('replace','Find and replace','Edit');
  add('go-page','Go to page','View');
 }
 const shared=['open','save','save-as','pdf','print','preview','versions','find','export','undo','redo','bold','italic','underline','strike','help','about','licenses'];
 for(const [tab,groupsInTab] of Object.entries(groups)){
  for(const group of groupsInTab)for(const tool of group.tools){
   if(tool.disabled||tool.id==='new'||(mode!=='script'&&!shared.includes(tool.id)))continue;
   add(tool.id,tool.id==='find'?'Find text':tool.label,tab,tool.icon);
  }
 }
 const words=query.toLowerCase().trim().split(/\s+/);
 const matches=options.filter(o=>words.every(w=>(o.label+' '+o.area+' '+(o.shortcut||'')).toLowerCase().includes(w)));
 const selected=Math.min(index,matches.length-1);
 function finish(action?:Action){
  modal.current?.close();close();action?.execute();
 }
 useLayoutEffect(()=>{modal.current?.showModal();modal.current?.querySelector('input')?.focus()},[]);
 useLayoutEffect(()=>{rows.current?.children[selected]?.scrollIntoView({block:'nearest'})},[selected,query]);
 return <dialog ref={modal} aria-label="Quick actions" className="quick-actions" onCancel={close}
  onClick={e=>{if(e.target===e.currentTarget)finish()}}>
  <div className="action-search"><Search size={19}/>
   <input role="combobox" aria-label="Search commands and tabs" autoComplete="off" aria-controls="action-results"
    aria-expanded="true" aria-activedescendant={selected>=0?'quick-'+selected:undefined}
    placeholder="Search commands and open tabs" value={query} onChange={e=>{search(e.target.value);select(0)}}
    onKeyDown={e=>{
     if(e.nativeEvent.isComposing||!matches.length)return;
     if(e.key==='Enter'){e.preventDefault();finish(matches[selected])}
     if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();select((selected+(e.key==='ArrowUp'?-1:1)+matches.length)%matches.length)}
    }}/>
   <button onClick={()=>finish()} aria-label="Close quick actions">Esc</button>
  </div>
  <div className="action-results" id="action-results" role="listbox" aria-label="Results" ref={rows}>
   {matches.map(({label,area,icon:Icon,shortcut},i)=>
    <button role="option" key={i} id={'quick-'+i} tabIndex={-1} aria-selected={selected===i}
     onMouseDown={e=>e.preventDefault()} onClick={()=>finish(matches[i])}>
     <Icon size={16}/><strong>{label}</strong><small>{area}</small>{shortcut&&<kbd>{shortcut}</kbd>}
    </button>)}
   {!matches.length&&<p>No matches. Try a command name or tab title.</p>}
  </div>
  <footer>↑ ↓ &nbsp; Move <CornerDownLeft size={14}/> Run <span>{matches.length} results</span></footer>
 </dialog>;
}
