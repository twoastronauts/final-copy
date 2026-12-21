import {it,expect} from 'vitest';
import {bookSettings,defaultBook} from '../src/core/book';
import {importFdx} from '../src/core/fdx';
import {selectionStats} from '../src/core/selectionStats';

it('keeps a writable column on small custom paper with a wide binding',()=>{
 const book=bookSettings({...defaultBook(),width:3,height:3,margin:1.25,gutter:.5});
 expect(book.width-2*book.margin-book.gutter).toBeGreaterThanOrEqual(1);
 expect(book.height-2*book.margin).toBeGreaterThanOrEqual(1);
});

it('warns about extra FDX data without warning on plain screenplay text',()=>{
 const warning=(extra:string,run='')=>importFdx('<FinalDraft><Content><Paragraph Type="Action"><Text '+run+'>Wind.</Text></Paragraph></Content>'+extra+'</FinalDraft>').report.issues.some(i=>i.code==='FDX_METADATA');
 expect(warning('')).toBe(false);
 expect(warning('<BeatBoard/>')).toBe(true);
 expect(warning('<CustomSection/>')).toBe(true);
 expect(warning('','RevisionID="1"')).toBe(true);
});

it('counts overlapping phrases and treats typographic apostrophes as equivalent',()=>{
 expect(selectionStats('one one','One one one')).toEqual({words:2,uses:2});
 expect(selectionStats("can't","CAN’T, can't, cant")).toEqual({words:1,uses:2});
});
