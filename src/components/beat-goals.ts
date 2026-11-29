import type { Beat, ScreenplayDocument } from '../core/types';
import { uid } from '../core/model';

export type ChangeDocument = (recipe: (doc: ScreenplayDocument) => void) => void;
export const beatType = 'application/x-final-copy-beat';
export const sceneType = 'application/x-final-copy-scene';
export const laneNames = ['Acts', 'Sequences', 'Scenes'];
export const pageStep = 0.125;
export const snapPage = (page: number) => Math.max(1, Math.round(page / pageStep) * pageStep);

export function goal(beat: Beat) {
  // Earlier documents stored a single target page.
  const start = snapPage(beat.pageStart || beat.pageGoal || 1);
  return { start, end: Math.max(start, beat.pageGoal || start) };
}
export function goalLabel(beat: Beat) {
  if (!beat.pageGoal && !beat.pageStart) return '';
  const { start, end } = goal(beat);
  return start === end ? String(start) : start + ' – ' + end;
}
export function newBeat(doc: ScreenplayDocument): Beat {
  const count = doc.beats.length;
  return { id: uid(), title: 'New beat', body: '', x: 40 + count % 4 * 270,
    y: 40 + Math.floor(count / 4) * 200, width: 240,
    color: ['#e8d49a','#9bc9ba','#b39cdd','#e5ae7a','#84b1e9','#a2c67e'][count % 6] };
}
export function place(beat: Beat, page: number, lane = beat.lane || 0) {
  const { start, end } = goal(beat);
  beat.pageStart = snapPage(page);
  beat.pageGoal = beat.pageStart + end - start;
  beat.lane = lane;
}
interface DragItem { doc: string; id: string; x?: number; y?: number; inset?: number }
export function beginDrag(data: DataTransfer, type: string, item: DragItem) {
  data.setData(type, JSON.stringify(item));
  data.effectAllowed = 'copyMove';
}
export function dragItem(data: DataTransfer, type: string, doc: string): DragItem | undefined {
  try {
    const item = JSON.parse(data.getData(type));
    if (item.doc === doc && typeof item.id === 'string') return item;
  } catch { /* A drag from a different application has no Final Copy payload. */ }
}
export function allowBeatDrop(event: React.DragEvent, scenes = false) {
  if (event.dataTransfer.types.includes(beatType) || (scenes && event.dataTransfer.types.includes(sceneType))) {
    event.preventDefault();
    event.dataTransfer.dropEffect = event.dataTransfer.types.includes(sceneType) ? 'copy' : 'move';
  }
}
export function dropOnPaper(event: React.DragEvent<HTMLDivElement>, doc: ScreenplayDocument, change: ChangeDocument) {
  const item = dragItem(event.dataTransfer, beatType, doc.id);
  if (!item) return;
  event.preventDefault();
  event.stopPropagation();
  const pages = Array.from(event.currentTarget.querySelectorAll('.paper-page'));
  const index = pages.findIndex(p => {
    const r = p.getBoundingClientRect();
    return event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom;
  });
  if (index < 0) return;
  let sceneId: string | undefined;
  const headings = event.currentTarget.querySelectorAll<HTMLElement>('.screenplay-text p[data-kind="Scene Heading"]');
  for (const heading of headings) {
    if (heading.getBoundingClientRect().top > event.clientY) break;
    sceneId = heading.dataset.id;
  }
  change(d => {
    const beat = d.beats.find(b => b.id === item.id);
    if (beat) { place(beat, index + 1); beat.sceneId = sceneId; }
  });
}
