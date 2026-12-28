import {useEffect,useState,type ReactNode} from 'react';
import {ArrowUpRight,BookOpen,Clapperboard,FileText,FolderOpen,History,LayoutGrid,List,Search,X} from 'lucide-react';
import type {RecentPreview} from '../core/types';
import './recentLibrary.css';

type Props={
 recent:string[];
 openRecent:(path:string)=>void;
 history:()=>void;
 browse:()=>void;
 children?:ReactNode;
};

const viewKey='finalcopy.recentView';
const covers=['#1c685e','#4e486c','#8a493f','#214970','#526241','#574131'];
const date=new Intl.DateTimeFormat(undefined,{day:'numeric',month:'short',year:'numeric'});
const nameOf=(file:string)=>file.split(/[\\/]/).at(-1)||file;
const titleOf=(file:string,info?:RecentPreview)=>info?.title||nameOf(file).replace(/\.[^.]+$/,'');

function Miniature({title,info}:{title:string;info?:RecentPreview}){
 if(info?.kind==='document')return <span className="recent-art" aria-hidden><span className="doc-mini"><b>{title}</b><i/><i/><i/><i/></span></span>;
 if(info?.kind==='book'){
  const color=covers[Array.from(title).reduce((acc,c)=>acc+c.charCodeAt(0),0)%covers.length];
  return <span className="recent-art" aria-hidden>
   <span className="book-mini" style={{aspectRatio:info.ratio||2/3,backgroundColor:color,height:'min(100%, '+100/(info.ratio||2/3)+'cqw)'}}>
    {info.cover?<img alt="" src={info.cover}/>:<>
     <b>{title}</b><i/><em>{info.byline}</em>
    </>}
   </span>
  </span>;
 }
 return <span className="recent-art" aria-hidden>
  <span className="script-mini">
   <b>{title}</b>
   {info?.byline&&<><i>Written by</i><em>{info.byline}</em></>}
  </span>
 </span>;
}

export function RecentLibrary({recent,openRecent,history,browse,children}:Props){
 const [kind,setKind]=useState('all');
 const [order,setOrder]=useState('recent');
 const [filter,setFilter]=useState('');
 const [library,setLibrary]=useState(()=>localStorage.getItem(viewKey)!=='list');
 const [previews,setPreviews]=useState<Map<string,RecentPreview>>(new Map());
 useEffect(()=>{
  const desktop=window.desktop;
  if(!desktop?.recentPreview)return;
  let disposed=false;
  async function load(){
   for(const path of recent){
    if(disposed)break;
    const info=await desktop!.recentPreview(path).catch(()=>null);
    if(info&&!disposed)setPreviews(previous=>new Map(previous).set(path,info));
   }
  }
  void load();
  return ()=>{disposed=true};
 },[recent]);
 function choose(next:boolean){
  setLibrary(next);
  localStorage.setItem(viewKey,next?'library':'list');
 }
 const query=filter.trim().toLocaleLowerCase();
 const files=recent.filter(path=>{
  const info=previews.get(path);
  if(kind!=='all'&&kind!==info?.kind)return false;
  return [path,info?.title,info?.byline].some(value=>value?.toLocaleLowerCase().includes(query));
 });

 if(order==='title')files.sort((a,b)=>titleOf(a,previews.get(a)).localeCompare(titleOf(b,previews.get(b)),undefined,{numeric:true,sensitivity:'base'}));
 if(order==='modified')files.sort((a,b)=>(previews.get(b)?.modified||0)-(previews.get(a)?.modified||0));
 return <section className="start-library" aria-label="Recent files">
  <div className="start-inner recent-content">
   <header><h2>Recent files</h2><button onClick={history}><History size={16}/>Version history</button></header>
   <div className="recent-bar">
    {recent.length>0&&<div className="file-filter"><Search size={16}/>
     <input type="text" aria-label="Filter recent files" placeholder="Search title, author or folder" value={filter}
       onChange={e=>setFilter(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setFilter('')}}/>
     {filter&&<button aria-label="Clear search" onClick={()=>setFilter('')}><X size={15}/></button>}
    </div>}
    <div className="recent-switch" role="group" aria-label="Recent files view">
     <button aria-pressed={!library} onClick={()=>choose(false)}><List size={15}/>List</button>
     <button aria-pressed={library} onClick={()=>choose(true)}><LayoutGrid size={15}/>Library</button>
    </div>
   </div>
   {recent.length>0&&<div className="library-filters">
    <div role="group" aria-label="File type">{[['all','All'],['script','Scripts'],['book','Books'],['document','Documents']].map(([id,label])=>
     <button key={id} aria-pressed={kind===id} onClick={()=>setKind(id)}>{label}</button>)}</div>
    <select value={order} aria-label="Sort recent files" onChange={e=>setOrder(e.target.value)}>
     <option value="recent">Recent</option><option value="title">Title A–Z</option><option value="modified">Modified</option>
    </select>
   </div>}
   <div className="start-list">
    {children}
    {files.length>0&&<div className={library?'recent-grid':'recent-rows'}>
     {files.map(path=>{
      const name=nameOf(path),info=previews.get(path),title=titleOf(path,info);
      const Icon=info?.kind==='book'?BookOpen:info?.kind==='script'?Clapperboard:FileText;
      const details=info?.unavailable?'Unavailable':info?.modified?date.format(info.modified):'';
      return <button key={path} className={library?'library-card':'recent-file'} title={[title,info?.byline,path,details].filter(Boolean).join('\n')}
        onClick={()=>openRecent(path)}>
       {library?<>
        <Miniature title={title} info={info}/>
        <span className="recent-caption">{title}</span>
        <small><Icon size={12}/>{details||name}</small>
       </>:<>
        <Icon size={18}/><span>{name}<small>{path.slice(0,-name.length)}</small></span>
        <time>{details}</time><ArrowUpRight size={15}/>
       </>}
      </button>;
     })}
    </div>}
    {!files.length&&<div className="library-empty"><FolderOpen size={32} strokeWidth={1.35}/><h3>{recent.length?'No matching files':'No recent files'}</h3>
     <p>{recent.length?'Try another title, author or folder.':'Your screenplays, books and documents will appear here.'}</p>
     <button onClick={()=>recent.length?(()=>{setFilter('');setKind('all')})():browse()}>{recent.length?'Show all files':'Browse files'}</button></div>}
   </div>
  </div>
 </section>;
}
