import {expect,it} from 'vitest';
import {Schema} from 'prosemirror-model';
import {EditorState,TextSelection} from 'prosemirror-state';
import {history,undo} from 'prosemirror-history';
import {strFromU8,unzipSync} from 'fflate';
import {bookContentsPlugin,bookOutline,moveChapter} from '../src/core/bookOutline';
import {bookNodeHtml,defaultBook} from '../src/core/book';
import {bookEpub} from '../src/core/bookEpub';
import type {BookNode} from '../src/core/types';

const schema=new Schema({nodes:{
 doc:{content:'block+'},text:{group:'inline'},paragraph:{group:'block',content:'inline*'},hard_break:{group:'inline',inline:true},
 heading:{group:'block',content:'inline*',attrs:{level:{default:1},section:{default:null},chapterId:{default:null}}}
}});
const p=(t:string)=>schema.nodes.paragraph.create(null,schema.text(t));
const h=(t:string,level=1,section:string|null=null)=>schema.nodes.heading.create({level,section},schema.text(t));

it('counts headings and hard breaks, rolls up subsections and ignores matter for numbering',()=>{
 const block=schema.nodes.heading.create({level:2},[schema.text('Waves'),schema.nodes.hard_break.create(),schema.text('return')]);
 const doc=schema.nodes.doc.create(null,[h('Contents',1,'contents'),h('First'),p('A line'),block,p('At sea'),h('Second')]);
 const rows=bookOutline(doc);
 expect(rows.map(r=>[r.label,r.number,r.words])).toEqual([
  ['Contents',0,1],['First',1,7],['Waves return',1,4],['Second',2,1]
 ]);
 const state=EditorState.create({doc});
 expect(bookOutline(state.tr.insertText('High ',rows[2].from+1).doc)[1].words).toBe(8);
 expect(rows[1].words).toBe(7);
});

it('moves a selected passage with the chapter and restores it on undo',()=>{
 const doc=schema.nodes.doc.create(null,[h('First'),h('Mid',2),p('At sea'),h('Last'),p('Closing')]);
 const start=bookOutline(doc)[1].to-p('At sea').nodeSize+4;
 let state=EditorState.create({doc,selection:TextSelection.create(doc,start+3,start),plugins:[history()]});
 state=state.apply(moveChapter(state.tr,0,1));
 expect(bookOutline(state.doc).map(r=>r.label)).toEqual(['Last','First','Mid']);
 expect(state.doc.textBetween(state.selection.from,state.selection.to)).toBe('sea');
 expect(state.selection.anchor).toBeGreaterThan(state.selection.head);
 undo(state,tr=>{state=state.apply(tr)});
 expect(state.doc.eq(doc)).toBe(true);
});

it('retains unheaded openings and gives duplicate titles distinct ranges',()=>{
 const nodes=[p('Opening'),h('Crossing'),p('First'),h('Second level',2),h('Crossing'),p('Second')];
 const doc=schema.nodes.doc.create(null,nodes);
 const rows=bookOutline(doc);
 expect(rows.map(r=>r.label)).toEqual(['Chapter 1','Crossing','Second level','Crossing']);
 expect(rows[1].to).toBe(rows[3].from);
 expect(doc.slice(rows[1].from,rows[1].to).content.toJSON()).toEqual(nodes.slice(1,4).map(n=>n.toJSON()));
 expect(rows[1].id).not.toBe(rows[3].id);
});

it('issues unique IDs on first edit and preserves them on rename',()=>{
 const doc=schema.nodes.doc.create(null,[h('Copyright'),p('Opening'),h('Copyright')]);
 let state=EditorState.create({doc,plugins:[bookContentsPlugin()]});
 expect(state.doc.firstChild?.attrs.chapterId).toBeNull();
 state=state.apply(state.tr.insertText('A',1));
 const rows=bookOutline(state.doc);
 expect(rows[0].id).not.toEqual(rows[1].id);
 expect(rows[1].section).toBeNull();
 state=state.apply(state.tr.insertText('B',1));
 expect(bookOutline(state.doc)[0].id).toBe(rows[0].id);
});

it('links same-named chapters and subheads without listing front matter in print or EPUB',()=>{
 const content:BookNode=schema.nodes.doc.create(null,[
  h('Copyright',1,'copyright'),h('Contents',1,'contents'),h('Copyright'),p('First'),
  h('A & B',2),h('Copyright'),p('Last'),h('Thanks',1,'acknowledgments')
 ]).toJSON();
 const epub=bookEpub({...defaultBook(),content},'Book','Author');
 for(const html of [bookNodeHtml(content),strFromU8(unzipSync(epub)['body.xhtml'])]){
  const nav=html.slice(html.indexOf('<nav'),html.indexOf('</nav>'));
  expect(nav).toContain('href="#section2">Copyright');
  expect(nav).toContain('href="#section3">A &amp; B');
  expect(nav).toContain('href="#section4">Copyright');
  expect(nav).not.toContain('#section0');
  expect(nav).not.toContain('Thanks');
  expect(html).toContain('id="section4"');
 }
});
