import React,{useState} from 'react';
import {Plus,GripVertical,Trash2,LayoutGrid,X} from 'lucide-react';
import type {BookSettings} from '../core/types';

const templates=[
 {name:'Story compass',groups:['Planning'],ideas:[['Premise','Central conflict','Stakes','Ending']]},
 {name:'Three acts',groups:['Act I','Act II','Act III'],ideas:[['Opening image','Inciting incident','Point of no return'],['Rising pressure','Midpoint reversal','Everything falls apart'],['Final choice','Climax','Closing image']]},
 {name:'Character arc',groups:['Characters'],ideas:[['What do they want?','What are they hiding?','What changes them?']]},
 {name:'World building',groups:['Locations','Research'],ideas:[['Places','Rules of the world'],['History','Open questions']]},
 {name:'Mystery',groups:['Case','Investigation','Reveal'],ideas:[['The incident','Suspects'],['Hidden clue','False lead','Breakthrough'],['Confrontation','Truth']]},
 {name:'Romance',groups:['First encounter','Growing closer','Decision'],ideas:[['First impression','Obstacle'],['Shared secret','Turning point'],['Separation','Reunion']]},
 {name:'Nonfiction',groups:['Argument','Evidence','Application'],ideas:[['Reader question','Core claim'],['Case studies','Sources'],['Practical steps','Takeaway']]}
];
type Cards=NonNullable<BookSettings['cards']>;
export function PlanningStudio({cards,save,close}:{cards:Cards;save:(cards:Cards)=>void;close:()=>void}){
 const [gallery,show]=useState(!cards.length);
 const [filter,select]=useState('');
 const [query,search]=useState('');
 const [term,setTerm]=useState('');
 const [category,choose]=useState('All');
 const categories=['All','Structure','Characters','World building','Genre'];
 const kinds=['Structure','Structure','Characters','World building','Genre','Genre','Genre'];
 const groups=Array.from(new Set([...cards.map(c=>c.board),'Act I','Act II','Act III','Characters','Locations','Research','Scenes']));
 const make=(board:string,title='')=>({board,id:crypto.randomUUID(),title,body:''});
 function add(board:string){
  const card=make(board);
  search('');save([...cards,card]);
  requestAnimationFrame(()=>document.getElementById(card.id)?.focus());
 }
 function drop(e:React.DragEvent,board:string,before?:string){
  e.preventDefault();e.stopPropagation();
  const id=e.dataTransfer.getData('application/x-finalcopy-card');
  const item=cards.find(c=>c.id===id);
  if(!item||before===id)return;
  const next=cards.filter(c=>c.id!==id);
  next.splice(before?next.findIndex(c=>c.id===before):next.length,0,{...item,board});save(next);
 }
 return <div className="plan-studio">
 <nav><strong>Planning</strong>
 <button aria-current={!filter} onClick={()=>select('')}>All boards</button>
 {groups.map(g=><button key={g} aria-current={filter===g} onClick={()=>select(g)}>{g}<small>{cards.filter(c=>c.board===g).length}</small></button>)}
 <button onClick={()=>show(true)}><LayoutGrid size={15}/> Template gallery</button>
 <button onClick={close}>Return to manuscript</button></nav>
 <section><header><b>{filter||'Planning'}</b><input placeholder="Search cards" value={query} onChange={e=>search(e.target.value)}/><button onClick={()=>show(true)}>Gallery</button></header>
 {groups.filter(g=>!filter||filter===g).map(g=><section key={g} onDragOver={e=>e.preventDefault()} onDrop={e=>drop(e,g)}>
 <h2>{g}<button onClick={()=>add(g)} aria-label={'Add card to '+g}>Add <Plus size={15}/></button></h2>
 <div className="card-grid">{cards.filter(c=>c.board===g&&(c.title+' '+c.body).toLowerCase().includes(query.toLowerCase())).map(c=>{
 const change=(values:Partial<Cards[number]>)=>save(cards.map(item=>item===c?{...item,...values}:item));
 return <article key={c.id} onDrop={e=>drop(e,g,c.id)}>
 <header><span draggable onDragStart={e=>e.dataTransfer.setData('application/x-finalcopy-card',c.id)}><GripVertical size={15}/></span>
 <input id={c.id} aria-label="Card title" placeholder="Card title" value={c.title} onChange={e=>change({title:e.target.value})}/>
 <button aria-label="Delete card" onClick={()=>{if(confirm('Delete this card?'))save(cards.filter(item=>item!==c))}}><Trash2 size={14}/></button></header>
 <textarea aria-label="Card notes" placeholder="Write a note…" value={c.body} onChange={e=>change({body:e.target.value})}/></article>
 })}</div></section>)}</section>
 {gallery&&<dialog className="plan-gallery" ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={()=>show(false)}>
 <aside><h2>Gallery</h2>
 <input aria-label="Search templates" placeholder="Search templates" value={term} onChange={e=>setTerm(e.target.value)}/>
 {categories.map(k=><button key={k} aria-pressed={category===k} onClick={()=>choose(k)}>{k}</button>)}
 <button onClick={()=>show(false)}>Start with blank boards</button></aside>
 <section><button aria-label="Close gallery" onClick={()=>show(false)}><X size={18}/></button>
 <h3>Planning templates</h3>
 {templates.map((t,n)=>(category==='All'||category===kinds[n])&&[t.name,...t.ideas.flat()].join(' ').toLowerCase().includes(term.trim().toLowerCase())&&
 <article key={t.name}><LayoutGrid size={22}/><div><b>{t.name}</b><p>{t.ideas.flat().join(' · ')}</p></div>
 <button onClick={()=>{save([...cards,...t.groups.flatMap((g,i)=>t.ideas[i].map(title=>make(g,title)))]);select('');search('');show(false)}}>Add {t.name}</button></article>)}
 <p className="empty-templates">No matching templates</p></section></dialog>}
 </div>
}
