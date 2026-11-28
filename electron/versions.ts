import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fingerprint } from './storage';
import type { SavedVersion } from '../src/core/types';

const documentKey = /^[a-zA-Z0-9_-]{1,100}$/;
const versionName = /^(.+) -- (\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z) -- ([a-f0-9]{16}) -- [a-f0-9]{8}\.fdx$/;

function folder(root: string, id: string) {
  if (!documentKey.test(id)) throw new Error('Invalid document identifier');
  return path.join(root, id);
}

function decode(id: string, name: string): SavedVersion | undefined {
  const match = versionName.exec(name);
  if (!match) return;
  const time = match[2].replace(/T(\d{2})-(\d{2})-(\d{2})/, 'T$1:$2:$3');
  return { documentId: id, filename: name, title: match[1], savedAt: time };
}

async function entries(dir: string) {
  try { return await fs.readdir(dir, { withFileTypes: true }); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []; throw error; }
}

export async function listVersions(root: string, id?: string): Promise<SavedVersion[]> {
  const ids = id ? [id] : (await entries(root)).filter(e => e.isDirectory() && documentKey.test(e.name)).map(e => e.name);
  const groups = await Promise.all(ids.map(async key => (await entries(folder(root, key)))
    .filter(e => e.isFile()).map(e => decode(key, e.name)).filter((x): x is SavedVersion => !!x)));
  return groups.flat().sort((a, b) => b.savedAt.localeCompare(a.savedAt) || b.filename.localeCompare(a.filename));
}

export async function readVersion(root: string, id: string, name: string) {
  if (name !== path.basename(name) || !decode(id, name)) throw new Error('Invalid version name');
  return fs.readFile(path.join(folder(root, id), name), 'utf8');
}

// Serialize writes per document so overlapping timer, Save, and window-close requests agree on the latest version.
const queues = new Map<string, Promise<unknown>>();
export function saveVersion(root: string, id: string, title: string, xml: string) {
  const dir = folder(root, id);
  const work = (queues.get(dir) || Promise.resolve()).catch(() => {}).then(async () => {
    const digest = fingerprint(xml).slice(0, 16);
    const latest = (await listVersions(root, id))[0];
    if (latest && versionName.exec(latest.filename)?.[3] === digest) return latest;
    const slug = title.normalize('NFC').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 64).trim() || 'Untitled';
    const now = new Date(Math.max(Date.now(), latest ? Date.parse(latest.savedAt) + 1 : 0));
    const name = slug + ' -- ' + now.toISOString().replace(/:/g, '-') + ' -- ' + digest + ' -- ' + randomUUID().slice(0,8) + '.fdx';
    await fs.mkdir(dir, { recursive: true });
    const temp = path.join(dir, randomUUID() + '.tmp');
    const file = await fs.open(temp, 'wx', 0o600);
    try {
      try { await file.writeFile(xml, 'utf8'); await file.sync(); } finally { await file.close(); }
      // A hard link publishes an already-flushed file and fails if a destination exists.
      await fs.link(temp, path.join(dir, name));
    } finally { await fs.unlink(temp).catch(() => {}); }
    return decode(id, name)!;
  });
  queues.set(dir, work);
  return work.finally(() => { if (queues.get(dir) === work) queues.delete(dir); });
}
