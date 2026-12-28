// SPDX-License-Identifier: GPL-3.0-only
import * as Y from 'yjs';
import type {ScreenplayDocument, Paragraph} from '../core/types';

export const LOCAL_ORIGIN = 'final-copy-local';
const collections = ['notes','beats','edges','revisionSets','tags','changes'] as const;
const rootFields = ['id','title','titlePage','titleRows','createdAt'] as const;
const clone = <T,>(v:T):T => JSON.parse(JSON.stringify(v));
const equal = (a:unknown,b:unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Single-span patch: unchanged characters retain their CRDT identities. */
export function patchText(target:Y.Text, before:string, after:string) {
  if(before===after)return;
  let start=0;
  while(start<before.length && start<after.length && before[start]===after[start])start++;
  let tail=0;
  while(tail<before.length-start && tail<after.length-start && before[before.length-1-tail]===after[after.length-1-tail])tail++;
  if(before.length-start-tail)target.delete(start,before.length-start-tail);
  if(after.length-start-tail)target.insert(start,after.slice(start,after.length-tail));
}

function syncRecord(map:Y.Map<unknown>, next:Record<string,unknown>, textFields:string[] = []) {
  for(const key of Array.from(map.keys()))if(!(key in next))map.delete(key);
  for(const [key,value] of Object.entries(next)){
    if(value===undefined){map.delete(key);continue;}
    if(textFields.includes(key) && typeof value==='string'){
      let text=map.get(key);
      if(!(text instanceof Y.Text)){text=new Y.Text();map.set(key,text);}
      patchText(text as Y.Text,(text as Y.Text).toString(),value);
    } else if(!equal(map.get(key),value))map.set(key,clone(value));
  }
}

function readRecord(map:Y.Map<unknown>):Record<string,unknown>{
  return Object.fromEntries(Array.from(map.entries()).map(([key,value])=>[key,value instanceof Y.Text?value.toString():value]));
}

export function writeDocument(shared:Y.Doc, next:ScreenplayDocument) {
  shared.transact(()=>{
    const root=shared.getMap<unknown>('document');
    for(const key of rootFields){const value=next[key];if(value===undefined)root.delete(key);else if(!equal(root.get(key),value))root.set(key,clone(value));}
    // updatedAt is transport/local state, never generates an endless collaboration echo.
    const settings=shared.getMap<unknown>('settings');
    const {book,...script}=next.settings;
    syncRecord(settings,script);
    const paragraphs=shared.getMap<Y.Map<unknown>>('paragraphs');
    const ids=new Set(next.paragraphs.map(p=>p.id));
    for(const id of Array.from(paragraphs.keys()))if(!ids.has(id))paragraphs.delete(id);
    for(const paragraph of next.paragraphs){let entry=paragraphs.get(paragraph.id);if(!entry){entry=new Y.Map();paragraphs.set(paragraph.id,entry);}syncRecord(entry,paragraph as unknown as Record<string,unknown>,['text']);}
    const order=shared.getArray<string>('order');
    const before=order.toArray(), after=next.paragraphs.map(p=>p.id);
    if(!equal(before,after)){
      let head=0,tail=0;
      while(head<before.length&&head<after.length&&before[head]===after[head])head++;
      while(tail<before.length-head&&tail<after.length-head&&before[before.length-1-tail]===after[after.length-1-tail])tail++;
      if(before.length-head-tail)order.delete(head,before.length-head-tail);
      if(after.length-head-tail)order.insert(head,after.slice(head,after.length-tail));
    }
    for(const name of collections){
      const map=shared.getMap<Y.Map<unknown>>(name);
      const wanted=new Set(next[name].map(item=>item.id));
      for(const id of Array.from(map.keys()))if(!wanted.has(id))map.delete(id);
      for(const item of next[name]){let entry=map.get(item.id);if(!entry){entry=new Y.Map();map.set(item.id,entry);}syncRecord(entry,item as unknown as Record<string,unknown>,['body','text','title']);}
    }
  },LOCAL_ORIGIN);
}

export function readDocument(shared:Y.Doc):ScreenplayDocument|null {
  const root=shared.getMap<unknown>('document');
  if(!root.get('id'))return null;
  const paragraphMap=shared.getMap<Y.Map<unknown>>('paragraphs');
  const order=[...new Set([...shared.getArray<string>('order').toArray(),...Array.from(paragraphMap.keys()).sort()])];
  const paragraphs=order.map(id=>paragraphMap.get(id)).filter((p):p is Y.Map<unknown>=>!!p).map(readRecord) as unknown as Paragraph[];
  const doc={...root.toJSON(),paragraphs,settings:shared.getMap('settings').toJSON(),updatedAt:new Date().toISOString()} as unknown as ScreenplayDocument;
  for(const name of collections)(doc[name] as unknown)=Array.from(shared.getMap<Y.Map<unknown>>(name).values()).map(readRecord);
  delete doc.settings.book;
  delete doc.sourceXml;
  delete doc.sourceParagraphIds;
  return clone(doc);
}

export function sharedUndo(shared:Y.Doc){
  return new Y.UndoManager([shared.getMap('document'),shared.getMap('settings'),shared.getMap('paragraphs'),shared.getArray('order'),...collections.map(name=>shared.getMap(name))],{trackedOrigins:new Set([LOCAL_ORIGIN]),captureTimeout:350});
}

export function encodeUpdate(update:Uint8Array):string {
  let binary='';for(let i=0;i<update.length;i++)binary+=String.fromCharCode(update[i]);return btoa(binary);
}
export function decodeUpdate(base64:string):Uint8Array {
  const binary=atob(base64);return Uint8Array.from(binary,c=>c.charCodeAt(0));
}

export interface Participant {id:string;name:string;color:string;host:boolean;online:boolean;}
export interface PendingParticipant {id:string;name:string;}
export interface ChatMessage {id:string;name:string;text:string;at:string;}
export type ConnectionStatus='disconnected'|'connecting'|'waiting'|'connected'|'reconnecting'|'ended'|'error';
export interface CollaborationState {status:ConnectionStatus;sessionId:string;isHost:boolean;participants:Participant[];pending:PendingParticipant[];chat:ChatMessage[];error:string;}
