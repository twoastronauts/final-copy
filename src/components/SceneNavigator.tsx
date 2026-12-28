// SPDX-License-Identifier: GPL-3.0-only
import {useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject} from 'react';
import {BarChart3, Search, StickyNote, X} from 'lucide-react';
import type {getScenes} from '../core/report';
import type {Paragraph, ScriptNote} from '../core/types';
import './sceneNavigator.css';

type Scene = ReturnType<typeof getScenes>[number];
type Details = {cast: Set<string>; notes: number};

// A cue or note belongs to the last heading above it, including on continuation pages.
function sceneDetails(paragraphs: Paragraph[], notes: ScriptNote[]) {
 const open = new Map<string, number>();
 for (const n of notes) if (!n.resolved) open.set(n.paragraphId, (open.get(n.paragraphId) || 0) + 1);
 const details = new Map<string, Details>();
 let current: Details | undefined;
 for (const p of paragraphs) {
  if (p.kind === 'Scene Heading') {
   current = {cast: new Set(), notes: 0};
   details.set(p.id, current);
  }
  if (!current) continue;
  current.notes += open.get(p.id) || 0;
  if (p.kind === 'Character') {
   const name = p.text.replace(/\s*\(.*\)\s*$/, '').trim().toUpperCase();
   if (name) current.cast.add(name);
  }
 }
 return details;
}

export function useSceneSearch(enabled: boolean, setNavigator: (visible:boolean)=>void, setNav: (tab:string)=>void) {
 const input = useRef<HTMLInputElement>(null);
 useEffect(() => {
  if (!enabled) return;
  function open(event: globalThis.KeyboardEvent) {
   if (event.defaultPrevented || event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey)
    || !event.shiftKey || event.key.toLowerCase() !== 'f' || document.querySelector('[role=dialog],dialog[open]')) return;
   event.preventDefault();
   setNavigator(true);
   setNav('Scenes');
   requestAnimationFrame(() => {
    input.current?.focus();
    input.current?.select();
   });
  }
  window.addEventListener('keydown', open);
  return () => window.removeEventListener('keydown', open);
 }, [enabled, setNavigator, setNav]);
 return input;
}

interface Props {
 scenes: Scene[];
 paragraphs: Paragraph[];
 notes: ScriptNote[];
 current: string;
 input: RefObject<HTMLInputElement | null>;
 select: (id: string) => void;
 editColor: (id: string, color: string) => void;
 sceneInk: (color: string) => string;
 report: () => void;
 dismiss: () => void;
}

export function SceneNavigator({scenes, paragraphs, notes, current, input, select, editColor, sceneInk, report, dismiss}: Props) {
 const [query, setQuery] = useState('');
 const [notesOnly, setNotesOnly] = useState(false);
 const [searching, setSearching] = useState(false);
 const [cursor, setCursor] = useState('');
 const listId = useId();
 const target = useRef<HTMLButtonElement>(null);
 const items = useMemo(() => {
  const details = sceneDetails(paragraphs, notes);
  return scenes.map(scene => {
   const info = details.get(scene.id)!;
   const names = [...info.cast].join(' · ');
   const text = [scene.text || 'Untitled scene', scene.summary, names].join(' ').toUpperCase();
   return {scene, names, text, notes: info.notes};
  });
 }, [scenes, paragraphs, notes]);
 const hasNotes = items.some(item => item.notes);
 const filterNotes = hasNotes && notesOnly;
 const matches = useMemo(() => {
  const term = query.trim().toUpperCase();
  const words = term.split(/\s+/);
  return items.filter(({scene, text, notes, names}) => {
   if (filterNotes && !notes) return false;
   if (!term) return true;
   if (term.startsWith('@')) return !!names && names.includes(term.slice(1).trim());
   const number = scene.number.toUpperCase();
   if (term.startsWith('#')) return number === term.slice(1).trim();
   return number === term || words.every(word => text.includes(word));
  });
 }, [items, query, filterNotes]);
 const index = Math.max(0, matches.findIndex(item => item.scene.id === cursor));
 const destination = searching ? matches[index]?.scene.id : current;
 useLayoutEffect(() => {
  target.current?.scrollIntoView({block:'nearest'});
 }, [destination, query, filterNotes, searching]);

 function clear() {
  setQuery('');
  setNotesOnly(false);
  setCursor(current);
  input.current?.focus();
 }
 function navigate(e: KeyboardEvent<HTMLInputElement>) {
  if (e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
  const steps: Record<string, number> = {ArrowDown:1, ArrowUp:-1, PageDown:8, PageUp:-8};
  if (e.key === 'Escape') {
   clear();
   dismiss();
  } else if (e.key === 'Enter') {
   if (matches[index]) select(matches[index].scene.id);
  } else if (steps[e.key] && matches.length) {
   const next = Math.min(matches.length - 1, Math.max(0, index + steps[e.key]));
   setCursor(matches[next].scene.id);
  } else return;
  e.preventDefault();
 }

 const hint = 'Search headings, summaries or speakers. Use # for a scene number or @ for a character.';
 const shortcut = /Mac/.test(navigator.platform) ? '⌘⇧F' : 'Ctrl+Shift+F';
 return <>
  <div className="scene-filters">
   <div className="navigator-search">
    <Search size={14}/>
    <input ref={input} role="combobox" aria-label="Filter navigator" aria-autocomplete="list"
     aria-expanded={true} aria-controls={listId} aria-activedescendant={searching && matches.length ? listId+'-'+index : undefined}
     aria-keyshortcuts="Control+Shift+F Meta+Shift+F" title={hint} placeholder="Scene, # or @character"
     value={query} onChange={e => {setQuery(e.target.value); setCursor('');}}
     onFocus={() => {setSearching(true); setCursor(current);}} onBlur={() => setSearching(false)} onKeyDown={navigate}/>
    {query && <button aria-label="Clear scene search" onClick={clear}><X size={14}/></button>}
   </div>
   {hasNotes && <button className="scene-notes-toggle" title="Scenes with open notes" aria-label="Scenes with open notes"
    aria-pressed={filterNotes} onClick={() => {setNotesOnly(!filterNotes); input.current?.focus();}}>
    <StickyNote size={15}/>
   </button>}
  </div>
  <div className="navigator-list scene-results" id={listId} role="listbox" aria-label="Scenes">
   {matches.map(({scene, names, notes}, i) => {
    const active = scene.id === current;
    const highlighted = searching && index === i;
    return <button className={'scene-row'+(active ? ' selected' : '')} key={scene.id}
     id={listId+'-'+i} role="option" tabIndex={-1} aria-selected={searching ? highlighted : active}
     aria-current={active || undefined} data-highlighted={highlighted} ref={scene.id === destination ? target : null}
     style={{background:scene.sceneColor, color:scene.sceneColor ? sceneInk(scene.sceneColor) : undefined}}
     onContextMenu={e => {e.preventDefault(); editColor(scene.id, scene.sceneColor || '#d5e8dc');}}
     onClick={() => select(scene.id)}>
     <span className="scene-index">{scene.number}</span>
     <span>
      <b>{scene.text || 'Untitled scene'}</b>
      {scene.summary && <small>{scene.summary}</small>}
      {names && <span className="scene-cast" title={names}>{names}</span>}
     </span>
     <em>p. {scene.page}
      {notes > 0 && <span className="scene-open-notes" title={notes+(notes === 1 ? ' open note' : ' open notes')}><StickyNote size={11}/>{notes}</span>}
     </em>
    </button>;
   })}
   {!scenes.length ? <p className="empty-panel">Scene headings will appear here as you write.</p>
    : !matches.length && <div className="empty-panel">No matching scenes.<button onClick={clear}>Clear filters</button></div>}
  </div>
  <div className="navigator-footer scene-footer">
   <span aria-live="polite">{matches.length}{query || filterNotes ? ' of '+items.length : ''} {items.length === 1 ? 'scene' : 'scenes'}</span>
   {searching ? <span>↑↓ Select · ↵ Go</span> : <button onClick={() => input.current?.focus()} title={hint}><kbd>{shortcut}</kbd></button>}
   <button onClick={report} title="Open report"><BarChart3 size={14}/></button>
  </div>
 </>;
}
