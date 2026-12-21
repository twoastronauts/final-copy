import {useState} from 'react';
import {ArrowUpRight,BookOpen,Clapperboard,Clock,FileText,FolderOpen,History,Layers,Search,Sun,Moon,X} from 'lucide-react';
import type {RecoveryEntry} from '../core/types';

type StartProps = {
  recent:string[];
  recoveries:RecoveryEntry[];
  restore:(item:RecoveryEntry)=>void;
  openRecent:(path:string)=>void;
  command:(id:string)=>void;
  history:()=>void;
  theme:string;
};

export function StartScreen({recent,recoveries,restore,openRecent,command,history,theme}:StartProps){
  const [filter,setFilter]=useState('');
  const files=recent.filter(path=>path.toLowerCase().includes(filter.trim().toLowerCase()));
  return <main className="start-screen">
    <section className="start-actions">
      <div className="start-inner">
        <div className="start-brand"><span className="brand-symbol">f<span>c</span></span> FINAL COPY</div>
        <h1>Start writing</h1>
        <div className="start-choices">
          <button className="new-script" onClick={()=>command('new')}><Clapperboard/>New screenplay</button>
          <button onClick={()=>command('new-book')}><BookOpen/>New book</button>
        </div>
        <div className="start-links">
          <button onClick={()=>command('open')} aria-label="Open a script"><FolderOpen size={19}/>Open a file<kbd>Ctrl+O</kbd></button>
          <button onClick={()=>command('template')}><Layers size={19}/>Start from a template<kbd>Ctrl+Shift+N</kbd></button>
          <button onClick={()=>command('demo')}><FileText size={19}/>Explore a sample<ArrowUpRight size={15}/></button>
        </div>
        <div className="start-footer">
          <button onClick={()=>command('about')}>About Final Copy</button>
          <button onClick={()=>command('help')}>Writing guide</button>
          <button title="Change appearance" onClick={()=>command('theme')}>{theme==='light'?<Moon size={14}/>:<Sun size={14}/>}Appearance</button>
        </div>
      </div>
    </section>
    <section className="start-library">
      <div className="start-inner">
        <header><h2>Recent files</h2><button onClick={history}><History size={16}/>Version history</button></header>
        {recent.length>0&&<div className="file-filter"><Search size={16}/><input type="text" aria-label="Filter recent files" placeholder="Search by name or folder" value={filter} onChange={e=>setFilter(e.target.value)}/>{filter&&<button aria-label="Clear search" onClick={()=>setFilter('')}><X size={15}/></button>}</div>}
        <div className="start-list">
          {recoveries.length>0&&<section className="start-recovery"><h3>Recovered work</h3>
            {recoveries.map(r=><button key={r.id} onClick={()=>restore(r)}><Clock size={18}/><span>{r.title}<small>{new Date(r.updatedAt).toLocaleString()}</small></span></button>)}
          </section>}
          {files.map(path=>{
            const name=path.split(/[\\/]/).at(-1)!;
            return <button key={path} className="recent-file" title={path} onClick={()=>openRecent(path)}><FileText size={19}/><span>{name}<small>{path.slice(0,-name.length)}</small></span><ArrowUpRight size={15}/></button>;
          })}
          {!files.length&&<div className="library-empty"><FolderOpen size={32} strokeWidth={1.35}/><h3>{recent.length?'No matching files':'No recent files'}</h3>
            <p>{recent.length?'Try another name or folder.':'Your screenplays and books will appear here.'}</p>
            <button onClick={()=>recent.length?setFilter(''):command('open')}>{recent.length?'Show all files':'Browse files'}</button></div>}
        </div>
      </div>
    </section>
  </main>;
}
