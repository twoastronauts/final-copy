// SPDX-License-Identifier: GPL-3.0-only
import type {Paragraph} from './types';

export function dialoguePair(paragraphs:Paragraph[], selected:string) {
 const speeches:{start:number;end:number;paired:boolean}[]=[];
 for(let i=0;i<paragraphs.length;i++){
  if(paragraphs[i].kind!=='Character')continue;
  let end=i+1;
  while(end<paragraphs.length&&['Dialogue','Parenthetical'].includes(paragraphs[end].kind))end++;
  if(paragraphs.slice(i+1,end).some(p=>p.kind==='Dialogue'))speeches.push({start:i,end,paired:!!paragraphs[i].dualDialogue});
  i=end-1;
 }
 const caret=paragraphs.findIndex(p=>p.id===selected);
 const index=speeches.findIndex(s=>s.start<=caret&&caret<s.end);
 if(index<0)return;
 const current=speeches[index];
 let other=index+1;
 if(current.paired){
  let first=index;
  while(first>0&&speeches[first-1].paired&&speeches[first-1].end===speeches[first].start)first--;
  other=(index-first)%2?index-1:index+1;
 }else if(!speeches[other]||speeches[other].start!==current.end||speeches[other].paired)other=index-1;
 const partner=speeches[other];
 if(!partner||partner.paired!==current.paired||(other<index?partner.end!==current.start:current.end!==partner.start))return;
 return {start:Math.min(current.start,partner.start),end:Math.max(current.end,partner.end),enable:!current.paired};
}
