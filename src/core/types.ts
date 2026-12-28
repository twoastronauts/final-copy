export const ELEMENTS = ['Scene Heading','Action','Character','Parenthetical','Dialogue','Transition','Shot','General','Act','Outline 1','Outline 2','Cast List','New Act','Sequence','End of Act','Summary','Outline 3','Outline 4','Outline Body','Note'] as const;
export type ElementKind = typeof ELEMENTS[number] | (string & {});
export interface TextMark { from:number; to:number; bold?:boolean; italic?:boolean; underline?:boolean; strike?:boolean; color?:string; font?:string; size?:number; revisionId?:string; }
export interface Paragraph { id:string; kind:ElementKind; text:string; marks:TextMark[]; sceneNumber?:string; omitted?:boolean; bookmark?:boolean; revisionId?:string; lockedPage?:string; pageBreakBefore?:boolean; dualDialogue?:boolean; alternate?:string[]; summary?:string; sceneColor?:string; image?:string; }
export interface ScriptNote { id:string; paragraphId:string; text:string; color:string; resolved:boolean; author:string; }
export interface Beat { indexCard?:boolean; height?:number; memo?:string; id:string; title:string; body:string; x:number; y:number; width:number; color:string; image?:string; sceneId?:string; lane?:number; pageStart?:number; pageGoal?:number; }
export interface BeatEdge { id:string; from:string; to:string; }
export interface RevisionSet { id:string; name:string; color:string; symbol:string; date:string; }
export interface ProductionTag { id:string; paragraphId:string; text:string; category:string; }
export interface TrackedChange { original?:Paragraph|null; latest?:Paragraph|null; index?:number; preceding?:string;  id:string; paragraphId:string; before:string; after:string; author:string; date:string; }
export interface ElementStyle { left:number; right:number; before:number; after:number; uppercase:boolean; next:string; tab?:string; alignment?:'Left'|'Center'|'Right'|'Full'; firstIndent?:number; startsNewPage?:boolean; bold?:boolean; italic?:boolean; underline?:boolean; font?:string; fontSize?:number; }
export interface TitleRun { text:string; font?:string; size?:number; bold?:boolean; italic?:boolean; underline?:boolean }
export interface TitleRow { align:'Left'|'Center'|'Right'; runs:TitleRun[] }
export interface BookNode {type:string;text?:string;attrs?:Record<string,any>;marks?:{type:string;attrs?:Record<string,any>}[];content?:BookNode[]}
export interface BookSettings extends DeskSettings {enabled:boolean;documentMode?:boolean;width:number;height:number;margin:number;gutter:number;font:string;fontSize:number;leading:number;indent:number;spacing:number;facing:boolean;pageNumbers:boolean;header:string;content:BookNode;front?:string;back?:string}
export interface DocumentSettings {book?:BookSettings; paper:'Letter'|'A4'; font:string; fontSize:number; lineHeight:number; marginTop:number; marginBottom:number; marginLeft:number; marginRight:number; header:string; footer:string; headerFirstPage?:boolean; footerFirstPage?:boolean; watermark:string; watermarkEnabled?:boolean; watermarkOpacity?:number; watermarkFont?:string; watermarkSize?:number; watermarkTitle?:boolean; includeTitle?:boolean; showSceneNumbers:boolean; mores:boolean; continueds:boolean; startPage:number; revisionMode:boolean; activeRevision:string; trackChanges:boolean; elements:Record<string,ElementStyle>; }
export interface ScreenplayDocument { id:string; title:string; paragraphs:Paragraph[]; titlePage:string; titleRows?:TitleRow[]; notes:ScriptNote[]; beats:Beat[]; edges:BeatEdge[]; revisionSets:RevisionSet[]; tags:ProductionTag[]; changes:TrackedChange[]; settings:DocumentSettings; sourceXml?:string; sourceParagraphIds?:string[]; createdAt:string; updatedAt:string; }
export interface CompatibilityIssue { code:string; severity:'info'|'warning'|'error'; message:string; }
export interface CompatibilityReport { issues:CompatibilityIssue[]; preservedUnknown:boolean; }
export interface ImportResult { document:ScreenplayDocument; report:CompatibilityReport; }
export interface LayoutLine { paragraphId:string; kind:string; text:string; from:number; to:number; x:number; y:number; width:number; continued?:boolean; revision?:string; }
export interface LayoutPage { number:number; label:string; lines:LayoutLine[]; }
export interface LayoutMap { pages:LayoutPage[]; width:number; height:number; lineHeight:number; paragraphPages:Record<string,string>; }
export interface FileHandle { path:string; fingerprint:string; }
export interface OpenedFile { bytes?:Uint8Array; documentKey?:string; handle:FileHandle; name:string; content:string; format:string; }
export interface RecoveryEntry { id:string; title:string; updatedAt:string; document:ScreenplayDocument; path?:string; }
export interface SaveResult { ok:boolean; cancelled?:boolean; conflict?:boolean; error?:string; handle?:FileHandle; }
export interface SavedVersion {documentId:string; filename:string; title:string; savedAt:string}
export interface RecentPreview {
 kind:'book'|'script'|'document'|'file';
 title?:string; byline?:string; modified?:number; cover?:string; ratio?:number;
 unavailable?:boolean;
}
export interface DesktopAPI {
 recentPreview(path:string):Promise<RecentPreview>;
 checkWords(words:string[]):Promise<string[]>;spellingMenu(word:string):Promise<string|null>;
 saveVersion(id:string,title:string,xml:string):Promise<SavedVersion>; listVersions(id?:string):Promise<SavedVersion[]>; readVersion(id:string,filename:string):Promise<string>; showVersions():Promise<void>;
 editClipboard(action:'cut'|'copy'|'paste'):Promise<void>;
 open():Promise<OpenedFile|null>; openPath(path:string):Promise<OpenedFile>; save(content:string,handle?:FileHandle,template?:boolean,name?:string):Promise<SaveResult>;
 exportFile(content:string,extension:string,name:string):Promise<boolean>; exportPdf(html:string,name:string):Promise<boolean>; print(html:string):Promise<void>;
 recent():Promise<string[]>; recoveries():Promise<RecoveryEntry[]>; recover(entry:RecoveryEntry):Promise<void>; discardRecovery(id:string):Promise<void>;
 licenses():Promise<string>; onOpen(callback:(file:OpenedFile)=>void):()=>void; onCommand(callback:(command:string)=>void):()=>void;
}
declare global { interface Window { desktop?:DesktopAPI; } }
export interface DeskSettings {
 byline?:string;bookTitle?:string;target?:number;deadline?:string;writingDays?:number[];
 comments?:{id:string;quote:string;suggestion?:string;messages:string[];resolved:boolean}[];
 cards?:{id:string;title:string;body:string;board:string}[];
}
