// SPDX-License-Identifier: GPL-3.0-only
import React,{useEffect,useState} from 'react';
import {loadThesaurus,type Synonyms} from '../core/thesaurus';
import {Field} from './Dialog';
import './Thesaurus.css';

const parts={noun:'Noun',verb:'Verb',adj:'Adjective',adv:'Adverb'};

export function Thesaurus({initialWord='',onInsert}:{initialWord?:string;onInsert:(word:string)=>void}) {
 const [word,setWord]=useState(initialWord);
 const [lookup,setLookup]=useState<((query:string)=>Synonyms[])>();
 const [failed,setFailed]=useState(false);
 const [attempt,setAttempt]=useState(0);
 const [limit,setLimit]=useState(8);
 useEffect(()=>{
  let active=true;
  setFailed(false);
  loadThesaurus().then(search=>{if(active)setLookup(()=>search);}).catch(()=>{if(active)setFailed(true);});
  return ()=>{active=false;};
 },[attempt]);
 const results=lookup?.(word)||[];
 return <div className="thesaurus">
  <Field label="Word or phrase"><input value={word} onChange={event=>{setWord(event.target.value);setLimit(8);}}/></Field>
  {failed?<div role="alert">The English thesaurus could not be loaded. <button onClick={()=>setAttempt(n=>n+1)}>Retry</button></div>:
   !lookup?<p role="status">Opening the offline thesaurus…</p>:
   word.trim()&&<p role="status">{results.length?results.length+' matching '+(results.length===1?'meaning':'meanings'):'No synonyms found.'}</p>}
  <div className="thesaurus-senses">{results.slice(0,limit).map((sense,index)=><section key={index}>
   <h3>{parts[sense.part]} · {sense.lemma}</h3><p>{sense.definition}</p>
   <div className="thesaurus-words">{sense.words.map(term=><button key={term} onClick={()=>onInsert(term)}>{term}</button>)}</div>
  </section>)}</div>
  {results.length>limit&&<button onClick={()=>setLimit(n=>n+8)}>More meanings</button>}
 </div>;
}
