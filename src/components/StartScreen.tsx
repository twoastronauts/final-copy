import {ArrowUpRight,BookOpen,Clapperboard,Clock,FileText,FolderOpen,Layers,Sun,Moon} from 'lucide-react';
import type {RecoveryEntry} from '../core/types';
import './writing-home.css';
import {RecentLibrary} from './RecentLibrary';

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
  return <main className="start-screen">
    <section className="start-actions">
      <div className="start-inner">
        <div className="start-brand"><span className="brand-symbol">f<span>c</span></span> FINAL COPY</div>
        <h1>Start writing</h1>
        <div className="start-choices">
          <button className="new-script" aria-label="New screenplay" onClick={()=>command('new')}><Clapperboard/><b>Screenplay</b></button>
          <button className="new-book" aria-label="New book" onClick={()=>command('new-book')}><BookOpen/><b>Book</b></button>
          <button className="new-document" aria-label="New document" onClick={()=>command('new-document')}><FileText/><b>Document</b></button>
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
    <RecentLibrary recent={recent} openRecent={openRecent} history={history} browse={()=>command('open')}>
          {recoveries.length>0&&<section className="start-recovery"><h3>Recovered work</h3>
            {recoveries.map(r=><button key={r.id} onClick={()=>restore(r)}><Clock size={18}/><span>{r.title}<small>{new Date(r.updatedAt).toLocaleString()}</small></span></button>)}
          </section>}
    </RecentLibrary>
  </main>;
}
