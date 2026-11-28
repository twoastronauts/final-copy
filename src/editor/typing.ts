import {TextSelection, type EditorState, type Transaction} from 'prosemirror-state';
import type {Node as PMNode} from 'prosemirror-model';
import type {DocumentSettings} from '../core/types';
import {uid} from '../core/model';

const shortcuts = [
  ['General', 'g', '0'], ['Scene Heading', 's', '1'], ['Action', 'a', '2'],
  ['Character', 'c', '3'], ['Parenthetical', 'p', '4'], ['Dialogue', 'd', '5'],
  ['Transition', 't', '6'], ['Shot', 'h', '7'], ['Cast List', 'l', '8'],
  ['New Act', 'n', '9'], ['Sequence', 'q', 'Shift+8'], ['End of Act', 'e', 'Shift+9'],
  ['Summary', 'o', 'Shift+0'], ['Outline 1', '1', 'Shift+1'], ['Outline 2', '2', 'Shift+2'],
  ['Outline 3', '3', 'Shift+3'], ['Note', '4', 'Shift+4']
];
export function elementChoices(settings:DocumentSettings) {
  const items = shortcuts.map(([kind, letter, chord]) => ({
    kind: kind === 'New Act' && !settings.elements[kind] ? 'Act' : kind, letter, chord
  })).filter(item => settings.elements[item.kind]);
  for (const kind of Object.keys(settings.elements)) {
    if (!items.some(item => item.kind === kind)) items.push({kind, letter:'', chord:''});
  }
  return items;
}

const forward:Record<string,string> = {
  'Scene Heading':'Action', Action:'Character', Character:'Parenthetical', Dialogue:'Parenthetical',
  Parenthetical:'Dialogue', Transition:'Scene Heading', 'Outline 1':'Outline 2',
  'Outline 2':'Outline 3', 'Outline 3':'Note', Note:'Note'
};
const reverse:Record<string,string> = {
  Action:'Scene Heading', Character:'Action', Transition:'Character', 'Scene Heading':'Transition',
  Dialogue:'Parenthetical', Parenthetical:'Dialogue', 'Outline 2':'Outline 1', 'Outline 3':'Outline 2', Note:'Outline 3'
};
export const blank = (p:PMNode) => !p.content.size || (p.attrs.kind === 'Parenthetical' && p.textContent === '()');
export function tabTarget(p:PMNode, settings:DocumentSettings, backwards=false) {
  const kind = p.attrs.kind;
  const override = (settings.elements[kind] as {tab?:string}|undefined)?.tab;
  const characterTab = kind === 'Character' && !blank(p) && (!override || override==='Transition');
  const next = backwards ? reverse[kind] : characterTab ? 'Parenthetical' : override || (kind === 'Character' && blank(p) ? 'Transition' : forward[kind]);
  return next && settings.elements[next] ? next : settings.elements[kind]?.next || 'Action';
}
function caret(tr:Transaction,pos:number) {
  tr.setSelection(TextSelection.create(tr.doc,pos));
}
function finishParenthetical(tr:Transaction) {
  const {$from} = tr.selection;
  if ($from.parent.attrs.kind === 'Parenthetical' && $from.parent.textContent.slice($from.parentOffset) === ')') caret(tr,$from.end());
}
function wrapParenthetical(tr:Transaction) {
  const {$from} = tr.selection;
  if ($from.parent.attrs.kind !== 'Parenthetical') return;
  const {textContent} = $from.parent;
  const start = $from.start();
  if (!textContent.endsWith(')')) tr.insertText(')', $from.end());
  if (!textContent.startsWith('(')) tr.insertText('(',start);
  if (!textContent) caret(tr,start+1);
}
export function reformat(tr:Transaction,kind:string) {
  // Each affected paragraph retains its own ID and production metadata.
  const {from,to,empty,$from} = tr.selection;
  const positions:number[] = [];
  if (empty) positions.push($from.before());
  else tr.doc.nodesBetween(from,to,(node,pos) => {
    if (node.isTextblock) positions.push(pos);
    return !node.isTextblock;
  });
  for (const pos of positions.reverse()) {
    const node = tr.doc.nodeAt(pos)!;
    tr.setNodeMarkup(pos,undefined,{...node.attrs,kind});
    if (node.attrs.kind === 'Parenthetical' && node.textContent === '()' && kind !== 'Parenthetical') tr.delete(pos+1,pos+3);
  }
  if (empty) wrapParenthetical(tr);
  return tr;
}
export function addElement(tr:Transaction,kind:string) {
  if (!tr.selection.empty) tr.deleteSelection();
  if (blank(tr.selection.$from.parent)) return reformat(tr,kind);
  finishParenthetical(tr);
  const {$from} = tr.selection;
  const start = $from.before(), pos = $from.pos, original = $from.parent;
  const attrs = {id:uid(),kind,meta:{}};
  // A split at the beginning leaves links and scene numbering with the existing text.
  if ($from.parentOffset === 0) {
    tr.insert(start,original.type.create(attrs));
    caret(tr,start+1);
  } else {
    tr.split(pos,1,[{type:original.type,attrs}]);
    caret(tr,pos+2);
  }
  wrapParenthetical(tr);
  tr.setStoredMarks(null);
  return tr;
}
export function enterElement(tr:Transaction, settings:DocumentSettings) {
  if (!tr.selection.empty) tr.deleteSelection();
  finishParenthetical(tr);
  const {$from} = tr.selection;
  const next = $from.parentOffset === $from.parent.content.size ? settings.elements[$from.parent.attrs.kind]?.next || 'Action' : $from.parent.attrs.kind;
  return addElement(tr,next);
}

const intros = ['INT','I/E','EXT','INT./EXT','EXT./INT'];
const times = ['DAY','NIGHT','AFTERNOON','MORNING','EVENING','LATER','MOMENTS LATER','CONTINUOUS','THE NEXT DAY','MAGIC HOUR','DAWN','DUSK','SAME','SAME TIME'];
const transitions = ['CUT TO:', 'DISSOLVE TO:', 'FADE IN:', 'FADE OUT.', 'FADE TO BLACK.', 'MATCH CUT TO:', 'SMASH CUT TO:'];
const extensions = ['(V.O.)','(O.S.)','(O.C.)',"(CONT'D)",'(SUBTITLE)','(TEXT)'];
function sceneField(text:string) {
  const intro = /^(?:INT\.\/EXT|EXT\.\/INT|INT|EXT|I\/E)\.\s*/i.exec(text);
  if (!intro) return {group:'Scene intro',offset:0};
  const location = text.slice(intro[0].length);
  const separator = /\s+[-–—]\s*/.exec(location);
  if (!separator) return {group:'Location',offset:intro[0].length};
  return {group:'Time',offset:intro[0].length+separator.index+separator[0].length};
}
export interface Matches {group:string; from:number; prefix:string; options:string[]}
export function smartMatches(state:EditorState, allowEmpty=false):Matches|null {
  const {$from,empty} = state.selection;
  const p = $from.parent, text = p.textContent;
  if (!empty || !p.isTextblock || $from.parentOffset !== p.content.size) return null;
  let group = p.attrs.kind, offset = 0, defaults:string[] = [];
  if (group === 'Scene Heading') {
    ({group,offset} = sceneField(text));
    defaults = group === 'Scene intro' ? intros : group === 'Time' ? times : [];
  } else if (group === 'Character') {
    const opening = text.lastIndexOf('(');
    if (opening >= 0 && !text.slice(opening).includes(')')) {
      group = 'Extension'; offset = opening; defaults = extensions;
    }
  } else if (group === 'Transition') defaults = transitions;
  else return null;
  const prefix = text.slice(offset);
  if (!allowEmpty && !prefix) return null;
  const values = new Set(defaults);
  state.doc.forEach(node => {
    if (node === p) return;
    const value = node.textContent.trim().toUpperCase();
    if (node.attrs.kind === 'Character') {
      if (group === 'Character') values.add(value.replace(/\s*\([^)]*\)\s*$/,''));
      if (group === 'Extension') {
        const ext = value.match(/\([^)]*\)$/);
        if (ext) values.add(ext[0]);
      }
    }
    if (node.attrs.kind === 'Transition' && group === 'Transition') values.add(value);
    if (node.attrs.kind === 'Scene Heading' && (group === 'Location' || group === 'Time')) {
      const parts = value.match(/^(?:INT\.\/EXT|EXT\.\/INT|INT|EXT|I\/E)\.\s*(.*?)(?:\s+[-–—]\s*(.*))?$/);
      if (parts) values.add(parts[group === 'Location' ? 1 : 2] || '');
    }
  });
  const options = [...values].filter(v => v && v.startsWith(prefix.toUpperCase()));
  if (!options.length || options.includes(prefix.toUpperCase())) return null;
  return {group,from:$from.start()+offset,prefix,options};
}
export function tabElement(tr:Transaction,settings:DocumentSettings) {
  const {$from} = tr.selection, p = $from.parent;
  if (tr.selection.empty && p.attrs.kind === 'Scene Heading' && p.content.size && $from.parentOffset === p.content.size) {
    const {group,offset} = sceneField(p.textContent);
    if (group === 'Scene intro' && intros.includes(p.textContent.toUpperCase())) return tr.insertText('. ');
    if (group === 'Location' && p.textContent.slice(offset).trim()) return tr.insertText(' - ');
  }
  return addElement(tr,tabTarget(p,settings));
}
export function typingHint(state:EditorState,settings:DocumentSettings) {
  const {$head,empty} = state.selection;
  const p = $head.parent;
  if (!empty || !p.isTextblock) return 'Ready';
  if ($head.parentOffset !== p.content.size && !(p.attrs.kind === 'Parenthetical' && p.textContent.slice($head.parentOffset) === ')')) return 'Ready';
  let nextTab = tabTarget(p,settings);
  if (p.attrs.kind === 'Scene Heading' && p.content.size) {
    const {group,offset} = sceneField(p.textContent);
    if (group === 'Scene intro') nextTab = 'Location';
    if (group === 'Location') nextTab = p.textContent.slice(offset).trim() ? 'Time' : 'Locations';
  }
  return 'Tab → '+nextTab+'   Enter → '+(blank(p) ? 'Elements' : settings.elements[p.attrs.kind]?.next || 'Action');
}

