// SPDX-License-Identifier: GPL-3.0-only
import type {DocumentSettings, ElementKind, ElementStyle, Paragraph, ScreenplayDocument} from './types';

export const uid = ():string => globalThis.crypto?.randomUUID?.() ?? `fc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const style = (left:number,right:number,before:number,uppercase:boolean,next:string,tab:string,extra:Partial<ElementStyle>={}):ElementStyle =>
 ({left,right,before,after:0,uppercase,next,tab,...extra});

export function defaultSettings():DocumentSettings {
 const actStyle=style(-36,0,12,true,'Scene Heading','Scene Heading',{alignment:'Center',bold:true,underline:true,startsNewPage:true});
 return {paper:'Letter',font:'Courier Prime',fontSize:12,lineHeight:12,marginTop:72,marginBottom:72,marginLeft:108,marginRight:72,header:'{page}.',footer:'',headerFirstPage:false,footerFirstPage:true,watermark:'',showSceneNumbers:false,mores:true,continueds:true,startPage:1,revisionMode:false,activeRevision:'blue',trackChanges:false,elements:{
  'Scene Heading':style(0,0,24,true,'Action','Action'),
  Action:style(0,0,12,false,'Action','Character'),
  Character:style(144,18,12,true,'Dialogue','Transition'),
  Parenthetical:style(108,144,0,false,'Dialogue','Dialogue',{firstIndent:-7.2}),
  Dialogue:style(72,108,0,false,'Action','Parenthetical'),
  Transition:style(288,28.8,12,true,'Scene Heading','Scene Heading',{alignment:'Right'}),
  Shot:style(0,0,12,true,'Action','Action'),
  General:style(0,0,0,false,'General','General'),
  'Cast List':style(0,0,0,true,'Action','Action'), 'New Act':actStyle, Act:{...actStyle},
  Sequence:style(-18,0,24,true,'Scene Heading','Scene Heading',{bold:true,underline:true}),
  'End of Act':style(-36,0,24,true,'New Act','New Act',{alignment:'Center',bold:true,underline:true}),
  'Outline Body':style(-18,0,0,false,'Outline Body','Outline 1'),
  'Outline 4':style(8.64,0,12,false,'Outline Body','Outline Body'),
  Summary:style(-45,0,12,false,'Summary','Outline 1'),
  'Outline 1':style(-45,0,16,false,'Summary','Outline 2',{bold:true,fontSize:16}),
  'Outline 2':style(-27,0,14,false,'Summary','Outline 3',{bold:true,fontSize:14}),
  'Outline 3':style(-9,0,12,false,'Summary','Note',{bold:true}),
  Note:style(8.64,0,12,false,'Summary','Summary',{italic:true})
 }};
}
export function createParagraph(kind:ElementKind='Action',text=''):Paragraph { return {id:uid(),kind,text,marks:[]}; }
export function newDocument(template='Screenplay'):ScreenplayDocument {
 const now=new Date().toISOString();
 const doc:ScreenplayDocument={id:uid(),title:'Untitled Screenplay',paragraphs:[createParagraph('Scene Heading','')],titlePage:'',notes:[],beats:[],edges:[],revisionSets:Object.entries({Blue:'#91bdfa',Pink:'#ffc4d6',Yellow:'#fff398',Green:'#a9dfaa',Goldenrod:'#efbf57',Buff:'#efcf9f',Salmon:'#ffa88e',Cherry:'#e66580',Tan:'#d5b38f'}).map(([name,color])=>({id:name.toLowerCase(),name:name+' Revision',color,symbol:'*',date:now.slice(0,10)})),tags:[],changes:[],settings:defaultSettings(),createdAt:now,updatedAt:now};
 if(/television|tv|sitcom/i.test(template)){doc.title='Untitled Episode';doc.paragraphs=[createParagraph('Act','TEASER'),createParagraph('Scene Heading','')];}
 else if(/stage/i.test(template)){doc.title='Untitled Stageplay';doc.paragraphs=[createParagraph('Act','ACT I'),createParagraph('Scene Heading','SCENE 1'),createParagraph('Action','')];}
 else if(/beat|outline/i.test(template)){doc.title='Untitled Outline';doc.beats=[{id:uid(),title:'Act One',body:'Set up the world, the character, and what they want.',x:40,y:40,width:240,color:'#e3c462',lane:0,pageGoal:25},{id:uid(),title:'Act Two',body:'Complicate the pursuit. Make every choice matter.',x:340,y:40,width:240,color:'#9cc6c3',lane:1,pageGoal:85},{id:uid(),title:'Act Three',body:'Bring the central question to its resolution.',x:640,y:40,width:240,color:'#b3a3d7',lane:2,pageGoal:110}];}
 return doc;
}
export function sampleDocument():ScreenplayDocument {
 const doc=newDocument();doc.title='The Last Light';doc.titlePage='THE LAST LIGHT\n\nWritten by\nFinal Copy contributors\n\nAn original demonstration screenplay\nOctober 2026';
 doc.paragraphs=[
  createParagraph('Scene Heading','EXT. HARBOR — DAWN'),
  createParagraph('Action','A pale line of light opens over the water. Fishing boats rock against their ropes. Somewhere, a radio searches for a signal.'),
  createParagraph('Action','MARA, 30s, carries a battered lantern down the empty pier. She stops at the last boat.'),
  createParagraph('Character','MARA'),createParagraph('Dialogue','You said you would be gone before sunrise.'),
  createParagraph('Action','ELI looks up from an engine that has seen better mornings.'),createParagraph('Character','ELI'),createParagraph('Parenthetical','(without looking up)'),createParagraph('Dialogue','I was counting on a later sunrise.'),
  createParagraph('Action','She puts the lantern beside him. Its flame is still burning.'),createParagraph('Character','MARA'),createParagraph('Dialogue','Then we have a little time.'),
  createParagraph('Transition','CUT TO:'),createParagraph('Scene Heading','INT. BOATHOUSE — MOMENTS LATER'),
  createParagraph('Action','Charts cover the table. One small island is circled in red. Mara opens a drawer and takes out a compass.'),createParagraph('Character','ELI'),createParagraph('Dialogue','Does that thing still point north?'),createParagraph('Character','MARA'),createParagraph('Dialogue','Only when it matters.'),createParagraph('Action','Outside, the first boat horn sounds. They both look toward the door.')
 ];
 const scene=doc.paragraphs[0];scene.summary='Mara finds Eli at the harbor, still trying to leave.';
 doc.beats=[{id:uid(),title:'A promise at dawn',body:'Mara arrives with the last light. Eli has not left.',x:40,y:40,width:240,color:'#e3c462',sceneId:scene.id,lane:0,pageGoal:3},{id:uid(),title:'The island',body:'The chart reveals where they need to go.',x:340,y:80,width:240,color:'#9cc6c3',sceneId:doc.paragraphs[13].id,lane:1,pageGoal:8}];
 doc.edges=[{id:uid(),from:doc.beats[0].id,to:doc.beats[1].id}];
 doc.notes=[{id:uid(),paragraphId:doc.paragraphs[4].id,text:'What promise brought Mara back to the harbor?',color:'#e3c462',resolved:false,author:'Writer'}];
 return doc;
}

/** Validate persisted extension data before allowing it into editor state. */
export function normalizeDocument(value:Partial<ScreenplayDocument>):ScreenplayDocument {
 const base=newDocument();
 return {...base,...value,settings:{...base.settings,...value.settings,elements:{...base.settings.elements,...value.settings?.elements}},paragraphs:Array.isArray(value.paragraphs)&&value.paragraphs.length ? value.paragraphs.map(p=>({...createParagraph(),...p,text:String(p.text??''),marks:Array.isArray(p.marks)?p.marks:[]})) : base.paragraphs,
 notes:Array.isArray(value.notes)?value.notes:[],beats:Array.isArray(value.beats)?value.beats:[],edges:Array.isArray(value.edges)?value.edges:[],revisionSets:Array.isArray(value.revisionSets)?value.revisionSets:base.revisionSets,tags:Array.isArray(value.tags)?value.tags:[],changes:Array.isArray(value.changes)?value.changes:[]};
}
