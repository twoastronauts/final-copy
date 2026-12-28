import path from 'node:path';
import {it,expect} from 'vitest';
import {defaultBook} from '../src/core/book';
import {newDocument,sampleDocument} from '../src/core/model';
import {importFdx,exportFdx} from '../src/core/fdx';
import {checkedRecentPath,previewFields,validCoverSize} from '../electron/recentPreview';

it('rejects files not on the recent list and non-absolute paths',()=>{
 const filename=path.resolve('Example.fdx');
 expect(checkedRecentPath(filename,[filename])).toBe(filename);
 expect(()=>checkedRecentPath('Example.fdx',['Example.fdx'])).toThrow();
 expect(()=>checkedRecentPath(filename,[])).toThrow();
 expect(()=>checkedRecentPath(filename+'.other',[filename])).toThrow();
 expect(()=>checkedRecentPath(null,[filename])).toThrow();
});

it('keeps script text, contact information and hidden books out of title previews',()=>{
 const doc=sampleDocument();
 doc.titlePage='THE HARBOR\n\nWritten by\nA. Smith\n\nPrivate contact details';
 doc.settings.book={...defaultBook(),enabled:false,bookTitle:'Private draft'};
 const {document}=importFdx(exportFdx(doc));
 expect(previewFields(document)).toEqual({kind:'script',title:'THE HARBOR',byline:'A. Smith'});
});

it('shows the enabled book metadata with no manuscript, comments, or back cover',()=>{
 const doc=newDocument();
 doc.settings.book={...defaultBook(),bookTitle:'Winter',byline:'J. West',front:'data:image/png;base64,AAAA',back:'data:image/png;base64,BBBB'};
 const {document}=importFdx(exportFdx(doc));
 expect(previewFields(document)).toEqual({kind:'book',title:'Winter',byline:'J. West',ratio:1,cover:doc.settings.book.front});
 doc.settings.book.front='https://example.org/cover.png';
 expect(previewFields(doc).cover).toBeUndefined();
});

it('limits dimensions before decoding thumbnails',()=>{
 const png=Buffer.from('89504e470d0a1a0a0000000d4948445200000140000001e0','hex');
 expect(validCoverSize(png)).toBe(true);
 png.writeUInt32BE(75000,16);
 expect(validCoverSize(png)).toBe(false);
 expect(validCoverSize(Buffer.from('Not an image'))).toBe(false);
});
