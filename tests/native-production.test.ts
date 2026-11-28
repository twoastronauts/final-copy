import {readFileSync} from 'node:fs';
import {DOMParser} from '@xmldom/xmldom';
import {describe,expect,it} from 'vitest';
import {captureNativeProduction,nativeScriptParagraphs,readNativeProduction,writeNativeProduction} from '../src/core/native-production';
import {newDocument,createParagraph} from '../src/core/model';

const fixture=readFileSync(new URL('./fixtures/native-production.fdx',import.meta.url),'utf8');
function read(xml=fixture) {
 const tree=new DOMParser().parseFromString(xml,'application/xml'),root=tree.documentElement;
 const nodes=nativeScriptParagraphs(root.getElementsByTagName('Content')[0]);
 const doc=newDocument();
 doc.paragraphs=nodes.map((el,i)=>{
  const run=Array.from(el.childNodes).find(n=>n.nodeName==='Text') as Element;
  const p=createParagraph(el.getAttribute('Type')!,run?.textContent||'');
  p.id='p'+i;
  if(el.hasAttribute('Number'))p.sceneNumber=el.getAttribute('Number')!;
  if(run?.hasAttribute('RevisionID'))p.marks=[{from:0,to:p.text.length,revisionId:run.getAttribute('RevisionID')!}];
  return p;
 });
 readNativeProduction(root,doc,nodes);
 const source=captureNativeProduction(root,doc.paragraphs.map(p=>p.id));
 return {root,doc,nodes,source};
}
describe('native FDX production metadata',()=>{
 it('reads numbered omitted scenes, archived body text, revision sets, summaries and ranged notes',()=>{
  const {doc}=read();
  expect(doc.paragraphs.map(p=>[p.kind,p.text])).toEqual([['Scene Heading','EXT. GATE'],['Action','A bell rings.'],['Scene Heading','INT. SHED'],['Action','Rain taps a tin roof.'],['Scene Heading','INT. CAB']]);
  expect(doc.paragraphs.slice(2,4).every(p=>p.omitted)).toBe(true);
  expect(doc.paragraphs[2].sceneNumber).toBe('4');
  expect(doc.paragraphs[0].summary).toBe('Reach the gate.');
  expect(doc.notes[0]).toMatchObject({id:'7',paragraphId:'p1',author:'Editor',color:'#113355'});
  expect(doc.revisionSets).toEqual([{id:'1',name:'Blue pass',symbol:'*',color:'#88AAFF',date:''}]);
  expect(doc.settings.revisionMode).toBe(true);
  expect(doc.paragraphs[1].revisionId).toBe('1');
 });
 it('moves native note ranges and preserves vendor and rich text metadata on a script edit',()=>{
  const {root,doc,nodes,source}=read();
  doc.paragraphs[0].text+=' AT DUSK';
  nodes[0].getElementsByTagName('Text')[1].textContent=doc.paragraphs[0].text;
  doc.paragraphs[0].summary='Reach the tower.';
  doc.revisionSets[0].symbol='+';
  writeNativeProduction(root,doc,nodes,source);
  expect(root.getElementsByTagName('ScriptNote')[0].getAttribute('Range')).toBe('20,24');
  expect(root.getElementsByTagName('TableColumnSettings')[0].getAttribute('custom')).toBe('preserve');
  expect(root.getElementsByTagName('OmittedScene')[0].getAttribute('VendorArchive')).toBe('keep');
  expect(root.getElementsByTagName('Summary')[0].getElementsByTagName('Text')[0].getAttribute('Style')).toBe('Italic');
  expect(root.getElementsByTagName('Revision')[0].getAttribute('Color')).toBe('#111122223333');
  expect(read(root.toString()).doc.paragraphs[0].summary).toBe('Reach the tower.');
 });
 it('restores archived paragraphs and exports a newly omitted scene in the native wrapper',()=>{
  const {root,doc,nodes,source}=read();
  doc.paragraphs[2].omitted=false;doc.paragraphs[3].omitted=false;
  doc.paragraphs[0].omitted=true;doc.paragraphs[1].omitted=true;
  writeNativeProduction(root,doc,nodes,source);
  const containers=root.getElementsByTagName('OmittedScene');
  expect(containers.length).toBe(1);
  expect((containers[0].parentNode as Element).getAttribute('Number')).toBe('3');
  expect(containers[0].getElementsByTagName('Paragraph').length).toBe(3); // includes the card summary paragraph
  expect(nodes[2].parentNode?.nodeName).toBe('Content');
  expect(read(root.toString()).doc.paragraphs.map(p=>!!p.omitted)).toEqual([true,true,false,false,false]);
 });
 it('writes new notes and revisions with numeric native identifiers and stable app identifiers',()=>{
  const {root,doc,nodes,source}=read();
  doc.notes=[{id:'editor-note',paragraphId:'p4',text:'Last scene',color:'#AFF900',author:'Pat',resolved:false}];
  doc.revisionSets.push({id:'pink-pass',name:'Pink',color:'#FFAABB',symbol:'++',date:'2026-04-03'});
  doc.settings.activeRevision='pink-pass';
  doc.paragraphs[1].revisionId='pink-pass';doc.paragraphs[1].marks=[];
  writeNativeProduction(root,doc,nodes,source);
  const note=root.getElementsByTagName('ScriptNote')[0];
  expect(note.getAttribute('Id')).toMatch(/^\d+$/);
  expect(note.getAttribute('FinalCopyID')).toBe('editor-note');
  const copy=read(root.toString()).doc;
  expect(copy.notes[0].paragraphId).toBe('p4');
  expect(copy.settings.activeRevision).toBe('pink-pass');
  expect(copy.paragraphs[1].revisionId).toBe('pink-pass');
 });
});
