import {createPortal} from 'react-dom';
import {useEffect,useRef,useState} from 'react';
import {ChevronDown} from 'lucide-react';
import {elementKeys} from '../core/elementKeys';
export function ElementPicker({value,choices,onChange}:{value:string;choices:string[];onChange:(v:string)=>void}){
 const [anchor,setAnchor]=useState({left:0,top:0});
 const [open,setOpen]=useState(false),[index,setIndex]=useState(0);
 const root=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null),list=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!open)return;
  list.current?.focus();
  const dismiss=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node)&&!list.current?.contains(e.target as Node))setOpen(false)};
  document.addEventListener('pointerdown',dismiss);return()=>document.removeEventListener('pointerdown',dismiss);
 },[open]);
 useEffect(()=>{const item=list.current?.children[index] as HTMLElement|undefined;if(item&&list.current){const l=list.current;if(item.offsetTop<l.scrollTop)l.scrollTop=item.offsetTop;else if(item.offsetTop+item.offsetHeight>l.scrollTop+l.clientHeight)l.scrollTop=item.offsetTop+item.offsetHeight-l.clientHeight;}},[index,open]);
 const choose=(i:number)=>{setOpen(false);onChange(choices[i])};
 return <div ref={root} className="element-picker">
 <button ref={button} type="button" aria-label="Script element" aria-haspopup="listbox" aria-expanded={open} onClick={()=>{const r=button.current!.getBoundingClientRect();setAnchor({left:Math.min(r.left,innerWidth-305),top:r.bottom+5});setIndex(Math.max(0,choices.indexOf(value)));setOpen(!open)}}><strong>{value}</strong><ChevronDown size={13}/></button>
 {open&&createPortal(<div className="element-options" style={anchor} ref={list} role="listbox" aria-label="Script elements" tabIndex={-1} onKeyDown={e=>{
  if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();setIndex(e.key==='Home'?0:e.key==='End'?choices.length-1:(index+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length)}
  else if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(index)}
  else if(e.key==='Escape'||e.key==='Tab'){setOpen(false);if(e.key==='Escape'){e.preventDefault();button.current?.focus()}}
 }}>
 {choices.map((k,i)=><div key={k} role="option" aria-selected={value===k} className={index===i?'highlighted':''} onMouseEnter={()=>setIndex(i)} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(i)}><strong>{k}</strong><kbd>{elementKeys[k]||''}</kbd></div>)}
 </div>,document.body)}
 </div>;
}
