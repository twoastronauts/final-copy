import type {BookNode} from './types';

export const frontMatter = ['copyright', 'dedication', 'contents'] as const;
export const backMatter = ['acknowledgments', 'about'] as const;
export const matterLabels = {
 copyright:'Copyright', dedication:'Dedication', contents:'Table of Contents',
 acknowledgments:'Acknowledgments', about:'About the Author',
};
export type Matter = keyof typeof matterLabels;
export function asMatter(value:unknown):Matter|null {
 return typeof value==='string' && Object.hasOwn(matterLabels,value) ? value as Matter : null;
}

/** Derive links from the exact edition being exported, including chapter-only proofs.
 * Never list text from a section outside this document. */
export function editionContents(content:BookNode,escape:(value:string)=>string){
 const headings=(content.content??[]).filter(n=>n.type==='heading');
 const links:string[]=[];
 let matter:Matter|null=null;
 headings.forEach((node,i)=>{
  const sub=node.attrs?.level===2;
  if(!sub)matter=asMatter(node.attrs?.section);
  if(matter)return;
  const label=(node.content||[]).map(run=>run.type==='hard_break'?' ':run.text||'').join('').trim()||'Untitled';
  links.push('<li'+(sub?' class="toc-sub"':'')+'><a href="#section'+i+'">'+escape(label)+'</a></li>');
 });
 return links.length?'<nav class="book-contents"><ol>'+links.join('')+'</ol></nav>':'';
}
