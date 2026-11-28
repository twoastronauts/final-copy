// SPDX-License-Identifier: GPL-3.0-only
export type PartOfSpeech='noun'|'verb'|'adj'|'adv';
type Sense=[PartOfSpeech,string,string[]];
interface Dictionary {senses:Sense[]; exceptions:[PartOfSpeech,string,...string[]][]}
export interface Synonyms {part:PartOfSpeech; definition:string; words:string[]; lemma:string}

function canonical(word:string) {
 return word.trim().replace(/[_\s]+/g,' ').replace(/[’‘]/g,"'").toLowerCase();
}

const rules:Record<PartOfSpeech,[string,string][]> = {
 noun:[['s',''],['ses','s'],['xes','x'],['zes','z'],['ches','ch'],['shes','sh'],['men','man'],['ies','y']],
 verb:[['s',''],['ies','y'],['es','e'],['es',''],['ed','e'],['ed',''],['ing','e'],['ing','']],
 adj:[['er',''],['est',''],['er','e'],['est','e']],adv:[]
};

export function makeThesaurus(dictionary:Dictionary) {
 const byWord=new Map<string,number[]>();
 const exceptions=new Map<string,string[]>();
 for(const [index,sense] of dictionary.senses.entries()) {
  for(const word of new Set(sense[2].map(canonical))) {
   const ids=byWord.get(word);
   if(ids)ids.push(index);
   else byWord.set(word,[index]);
  }
 }
 for(const [part,inflected,...bases] of dictionary.exceptions)exceptions.set(part+'/'+canonical(inflected),bases);
 return function lookup(query:string):Synonyms[] {
  const term=canonical(query);
  if(!term)return [];
  const result:Synonyms[]=[];
  const seen=new Set<number>();
  function add(lemma:string,requiredPart?:PartOfSpeech) {
   for(const index of byWord.get(lemma)||[]) {
    const [part,definition,entries]=dictionary.senses[index];
    if(seen.has(index)||(requiredPart&&part!==requiredPart))continue;
    const words=entries.filter(word=>canonical(word)!==term&&canonical(word)!==lemma);
    if(words.length)result.push({part,definition,words,lemma});
    seen.add(index);
   }
  }
  add(term);
  for(const part of Object.keys(rules) as PartOfSpeech[]) {
   const irregular=exceptions.get(part+'/'+term);
   if(irregular)for(const base of irregular)add(canonical(base),part);
   else for(const [suffix,replacement] of rules[part]) {
    if(term.length>suffix.length&&term.endsWith(suffix))add(term.slice(0,-suffix.length)+replacement,part);
   }
  }
  return result;
 };
}

let loading:Promise<ReturnType<typeof makeThesaurus>>|undefined;

export function loadThesaurus() {
 if(!loading)loading=(async()=>{
  // Vite places the inlined data in a lazy local chunk. No requests to a service
  // or fetch(file:) permissions are needed in the installed Electron renderer.
  const {default:url}=await import('../data/thesaurus-en.gz?url&inline');
  const binary=atob(url.slice(url.indexOf(',')+1));
  const bytes=Uint8Array.from(binary,char=>char.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return makeThesaurus(await new Response(stream).json());
 })().catch(error=>{loading=undefined;throw error;});
 return loading;
}
