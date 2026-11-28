// SPDX-License-Identifier: GPL-3.0-only
// Run with the extracted WordNet 3.0 directory from
// https://wordnetcode.princeton.edu/3.0/WordNet-3.0.tar.gz
// SHA-256 640db279c949a88f61f851dd54ebbb22d003f8b90b85267042ef85a3781d3a52.
import {readFile, writeFile, mkdir, copyFile} from 'node:fs/promises';
import path from 'node:path';
import {gzipSync} from 'node:zlib';

const source = process.argv[2];
if (!source) throw new Error('Usage: node scripts/build-thesaurus.mjs <WordNet-3.0 directory>');
const license = await readFile(path.join(source, 'LICENSE'), 'utf8');
if (!license.includes('WordNet 3.0 Copyright 2006 by Princeton University')) throw new Error('Expected WordNet 3.0');
const senses = [];
const exceptions = [];
for (const pos of ['noun', 'verb', 'adj', 'adv']) {
  const data = await readFile(path.join(source, 'dict', 'data.' + pos), 'utf8');
  for (const line of data.split(/\r?\n/)) {
    if (!/^\d/.test(line)) continue;
    const separator = line.indexOf(' | ');
    const fields = line.slice(0, separator).split(' ');
    const count = parseInt(fields[3], 16);
    if (count < 2) continue;
    const words = new Set();
    for (let i = 0; i < count; i++) {
      words.add(fields[4 + 2 * i].replaceAll('_', ' ').replace(/\((?:a|p|ip)\)$/, ''));
    }
    const definition = line.slice(separator + 3).split(/;\s*"/, 1)[0].trim();
    if (words.size > 1) senses.push([pos, definition, [...words]]);
  }
  const forms = await readFile(path.join(source, 'dict', pos + '.exc'), 'utf8');
  for (const line of forms.trim().split(/\r?\n/)) {
    exceptions.push([pos, ...line.trim().split(/ +/).map(word=>word.replaceAll('_', ' '))]);
  }
}
const data = gzipSync(JSON.stringify({license,senses,exceptions}), {level:9});
await mkdir('src/data', {recursive:true});
await writeFile('src/data/thesaurus-en.gz', data);
await copyFile(path.join(source,'LICENSE'),'licenses/WordNet-3.0-LICENSE.txt');
console.log('Bundled', senses.length, 'synonym sets in', data.length, 'bytes');
