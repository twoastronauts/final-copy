import React, {useState} from 'react';
import type {Beat, ScreenplayDocument} from '../core/types';
import {Dialog,Field} from './Dialog';
import {laneNames, pageStep, snapPage, type ChangeDocument} from './beat-goals';

export function BeatDialog({beat, doc, change, close}: {beat: Beat; doc: ScreenplayDocument; change: ChangeDocument; close: () => void}) {
  const [draft, set] = useState({...beat});
  const start = draft.pageStart ?? draft.pageGoal;
  return <Dialog title="Edit beat" onClose={close}><form onSubmit={e => {
    e.preventDefault();
    const saved = {...draft};
    if (start) { saved.pageStart = snapPage(start); saved.pageGoal = Math.max(saved.pageStart, snapPage(saved.pageGoal || start)); }
    change(d => { const index = d.beats.findIndex(b => b.id === saved.id); if (index < 0) d.beats.push(saved); else d.beats[index] = saved; });
    close();
  }}>
    <Field label="Title"><input required value={draft.title} onChange={e => set({...draft,title:e.target.value})}/></Field>
    <Field label="Story beat"><textarea rows={5} value={draft.body} onChange={e => set({...draft,body:e.target.value})}/></Field>
    <div className="form-grid">
      <Field label="Start page"><input type="number" min="1" max="10000" step={pageStep} value={start || ''} onChange={e => {
        const page = Number(e.target.value) || undefined;
        set({...draft, pageStart:page, pageGoal:page ? Math.max(page, draft.pageGoal || page) : undefined});
      }}/></Field>
      <Field label="End page"><input type="number" min={start || 1} max="10000" step={pageStep} value={draft.pageGoal || ''} onChange={e => set({...draft,pageGoal:Number(e.target.value)||undefined})}/></Field>
      <Field label="Outline lane"><select value={draft.lane || 0} onChange={e => set({...draft,lane:Number(e.target.value)})}>{Array.from({length:Math.max(3,(draft.lane||0)+1)},(_,i)=><option key={i} value={i}>{i+1} · {laneNames[i] || 'Outline'}</option>)}</select></Field>
      <Field label="Color"><input type="color" value={draft.color} onChange={e => set({...draft,color:e.target.value})}/></Field>
      <Field label="Width"><input type="number" required min="100" max="2400" value={draft.width} onChange={e => set({...draft,width:Number(e.target.value)})}/></Field>
      <Field label="Linked scene"><select value={draft.sceneId || ''} onChange={e => set({...draft,sceneId:e.target.value || undefined})}><option value="">No linked scene</option>{doc.paragraphs.filter(p=>p.kind==='Scene Heading').map(p=><option key={p.id} value={p.id}>{p.text}</option>)}</select></Field>
    </div>
    <div className="dialog-actions"><button type="button" onClick={close}>Cancel</button><button className="primary">Save beat</button></div>
  </form></Dialog>;
}
