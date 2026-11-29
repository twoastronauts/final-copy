// SPDX-License-Identifier: GPL-3.0-only
import {createParagraph,newDocument} from './model';
import type {ImportResult,ScreenplayDocument} from './types';
import {importFdx} from './fdx';
export {importFdx,exportFdx} from './fdx';

export function importText(content:string):ImportResult{
 const doc=newDocument();let previous='Action';doc.paragraphs=[];
 for(const raw of content.replace(/\r/g,'').split('\n')){const text=raw.trim();if(!text)continue;let kind='Action';if(/^(INT\.?|EXT\.?|INT\.\/EXT\.?|I\/E\.?)[ .]/i.test(text))kind='Scene Heading';else if(/^(CUT TO:|FADE (IN|OUT)[.:]|DISSOLVE TO:|SMASH CUT TO:)/.test(text)||/^>.*:$/.test(text))kind='Transition';else if(/^\(.+\)$/.test(text))kind='Parenthetical';else if(text===text.toUpperCase()&&/[A-Z]/.test(text)&&text.length<40&&!/[.!?]$/.test(text))kind='Character';else if(previous==='Character'||previous==='Parenthetical')kind='Dialogue';else if(raw.startsWith('@'))kind='Character';else if(raw.startsWith('!'))kind='Action';else if(raw.startsWith('#'))kind='Outline 1';doc.paragraphs.push(createParagraph(kind,text.replace(/^[@!#>]\s?/,'')));previous=kind;}
 if(!doc.paragraphs.length)doc.paragraphs=[createParagraph()];return {document:doc,report:{preservedUnknown:false,issues:[{code:'TEXT_INFERENCE',severity:'info',message:'Paragraph types were inferred from text. Review the formatting before saving.'}]}};
}
function rtfText(content:string){let out='',skip=0,uc=1,fallback=0;const stack:{skip:number;uc:number}[]=[];for(let i=0;i<content.length;i++){const c=content[i];if(c==='{'){stack.push({skip,uc});continue;}if(c==='}'){const state=stack.pop();if(state){skip=state.skip;uc=state.uc;}continue;}if(c==='\\'){if(content[i+1]==='*'){skip=1;i++;continue;}if(/[\\{}]/.test(content[i+1]||'')){if(!skip)out+=content[++i];else i++;continue;}if(content[i+1]==="'"){if(!skip)out+=String.fromCharCode(parseInt(content.slice(i+2,i+4),16));i+=3;continue;}const m=/^\\([a-z]+)(-?\d+)? ?/i.exec(content.slice(i));if(m){i+=m[0].length-1;const word=m[1],n=Number(m[2]);if(['fonttbl','colortbl','stylesheet','info','pict','object'].includes(word))skip=1;if(word==='uc')uc=n;if(!skip){if(word==='par'||word==='line')out+='\n';if(word==='tab')out+='\t';if(word==='u'){out+=String.fromCharCode(n<0?n+65536:n);fallback=uc;}}}continue;}if(fallback){fallback--;continue;}if(!skip&&c!=='\r'&&c!=='\n')out+=c;}return out;}
export function importDocument(content:string,format:string):ImportResult{
 const ext=format.replace(/^\./,'').toLowerCase();if(['fdx','fcx','fdxt'].includes(ext)||/^\s*(<\?xml[^>]*>\s*)?<FinalDraft\b/.test(content))return importFdx(content);
 if(['fdr','fdt'].includes(ext))throw new Error('Legacy binary FDR/FDT import is not yet implemented. Open the file in Final Draft and save it as FDX; changing the extension will not convert it.');
 if(ext==='fcf')throw new Error('FCF conversion is not yet validated. Export FDX, RTF, or plain text from the original application.');
 if(!['txt','fountain','pdf-text','rtf','text',''].includes(ext))throw new Error(`Unsupported import format: ${ext}`);
 const result=importText(ext==='rtf'?rtfText(content):content);if(ext==='pdf-text'||ext==='rtf')result.report.issues.push({code:'FORMAT_RECONSTRUCTION',severity:'warning',message:'Formatting was reconstructed from extracted text. Review dialogue, page breaks, and paragraph types.'});return result;
}
export const escapeHtml=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
export function exportText(doc:ScreenplayDocument){return doc.paragraphs.map(p=>p.text).join('\n\n');}
export function exportFountain(doc:ScreenplayDocument){return doc.paragraphs.map(p=>p.kind==='Scene Heading'?'.'+p.text:p.kind==='Character'?'@'+p.text:p.kind==='Transition'?'>'+p.text:p.kind.startsWith('Outline')?'# '+p.text:p.text).join('\n\n');}
export function exportRtf(doc:ScreenplayDocument){const esc=(s:string)=>s.split('').map(c=>/[\\{}]/.test(c)?'\\'+c:c.charCodeAt(0)>127?'\\u'+(c.charCodeAt(0)>32767?c.charCodeAt(0)-65536:c.charCodeAt(0))+'?':c).join('');return '{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Courier Prime;}}\\f0\\fs24\n'+doc.paragraphs.map(p=>{const style=doc.settings.elements[p.kind];return `\\pard\\li${Math.round((style?.left||0)*20)}\\ri${Math.round((style?.right||0)*20)}\\sb${Math.round((style?.before||0)*20)} `+esc(p.text)+'\\par\n';}).join('')+'}';}
export function exportHtml(doc:ScreenplayDocument){return '<!doctype html><html><head><meta charset="UTF-8"><title>'+escapeHtml(doc.title)+'</title></head><body>'+doc.paragraphs.map(p=>`<p data-kind="${escapeHtml(p.kind)}">${escapeHtml(p.text)}</p>`).join('\n')+'</body></html>';}
export function exportScheduling(doc:ScreenplayDocument){return doc.paragraphs.filter(p=>p.kind==='Scene Heading').map((p,i)=>`${p.sceneNumber||i+1}\t${p.text}\t${p.omitted?'OMITTED':''}`).join('\n');}
export function exportDialogue(doc:ScreenplayDocument){
 const cell=(v:string)=>v.replace(/[\t\r\n]+/g,' ');
 const rows=['File\tDate\tCharacter\tDialogue number\tScene number\tDialogue'];
 let name='',scene='',number=0,block=0;
 for(const p of doc.paragraphs){if(p.kind==='Scene Heading'){scene=p.sceneNumber||String(number+1);number++;}if(p.kind==='Character')name=p.text;
 if(p.kind==='Dialogue')rows.push([doc.title,doc.updatedAt.slice(0,10),name,String(++block),scene,p.text].map(cell).join('\t'));}
 return rows.join('\r\n');
}
