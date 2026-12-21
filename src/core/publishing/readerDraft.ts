import type {ScreenplayDocument} from '../types';

/** Build the smallest safe snapshot used by reader exports. Private project data is omitted. */
export function readerDraft(source: ScreenplayDocument): ScreenplayDocument {
  const paragraphs = source.paragraphs
    .filter(p => !p.omitted)
    .map(p => ({...p, alternate: undefined, bookmark: undefined, lockedPage: undefined, revisionId: undefined}));
  return {
    ...source,
    id: `reader-${source.id}`,
    paragraphs,
    notes: [], beats: [], edges: [], revisionSets: [], tags: [], changes: [],
    titleRows: source.titleRows?.map(row => ({...row, runs: row.runs.map(run => ({...run}))})),
    sourceXml: undefined, sourceParagraphIds: paragraphs.map(p => p.id),
    settings: {...source.settings, book: undefined, trackChanges: false}
  };
}

export function readerFilename(title: string, now = new Date()): string {
  const safe = title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim() || 'Untitled screenplay';
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z').replace('T', '-').slice(0, 15);
  return `${safe} - Reader - ${stamp}.pdf`;
}
