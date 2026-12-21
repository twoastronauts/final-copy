import {describe,it,expect} from 'vitest';
import {readerDraft,readerFilename} from '../src/core/publishing/readerDraft';
import {sampleDocument} from '../src/core/model';

describe('reader publishing snapshot',()=>{
 it('keeps visible screenplay text and removes private project data',()=>{
  const source=sampleDocument();
  source.paragraphs[0].text='PUBLIC LINE';
  source.paragraphs[0].alternate=['PRIVATE ALTERNATE'];
  source.paragraphs[0].bookmark=true;
  source.notes=[{id:'n',paragraphId:source.paragraphs[0].id,text:'PRIVATE NOTE',color:'#fff',resolved:false,author:'a'}];
  source.beats=[{id:'b',title:'PRIVATE BEAT',body:'PRIVATE BOARD',x:0,y:0,width:1,color:'#fff'}];
  source.sourceXml='<PrivateSource>SECRET</PrivateSource>';
  const copy=readerDraft(source);
  expect(copy.paragraphs[0].text).toBe('PUBLIC LINE');
  expect(copy.paragraphs[0].alternate).toBeUndefined();
  expect(copy.notes).toHaveLength(0);
  expect(copy.beats).toHaveLength(0);
  expect(copy.sourceXml).toBeUndefined();
  expect(copy.id).not.toBe(source.id);
 });
 it('creates a safe dated reader filename',()=>{
  expect(readerFilename('A:/Bad? Title*',{toISOString:()=> '2026-12-21T14:23:05.000Z'} as Date)).toBe('A Bad Title - Reader - 20261221-142305.pdf');
 });
});
