// SPDX-License-Identifier: GPL-3.0-only
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {describe,it,expect} from 'vitest';
import {makeThesaurus} from '../src/core/thesaurus';

const dictionary=JSON.parse(gunzipSync(readFileSync(new URL('../src/data/thesaurus-en.gz',import.meta.url))).toString());
const lookup=makeThesaurus(dictionary);

describe('packaged offline English thesaurus',()=>{
 it('returns synonyms grouped by word sense and excludes the query',()=>{
  const matches=lookup('  RAPID  ');
  expect(matches.some(s=>s.part==='adj'&&s.words.includes('speedy'))).toBe(true);
  expect(matches.every(s=>s.definition&&s.words.every(word=>word.toLowerCase()!=='rapid'))).toBe(true);
 });
 it('resolves multiword entries and irregular inflections',()=>{
  expect(lookup('take a breath').some(s=>s.words.includes('breathe'))).toBe(true);
  expect(lookup('went').some(s=>s.part==='verb'&&s.lemma==='go')).toBe(true);
  expect(lookup('unfindablewordxyz')).toEqual([]);
 });
 it('ships the original WordNet copyright and license with the derived data',()=>{
  expect(dictionary.license).toContain('WordNet 3.0 Copyright 2006 by Princeton University');
  expect(dictionary.license).toContain('THIS SOFTWARE AND DATABASE IS PROVIDED "AS IS"');
 });
});
