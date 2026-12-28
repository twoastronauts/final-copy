import {it,expect} from 'vitest';
import {unzipSync,strFromU8} from 'fflate';
import {bookNodeHtml,defaultBook} from '../src/core/book';
import {bookEpub} from '../src/core/bookEpub';
import {pictureAttrs} from '../src/core/bookImage';
import {sampleDocument} from '../src/core/model';
import {importFdx,exportFdx} from '../src/core/fdx';

it('renders the same local image width, placement and escaped caption in FDX, print and EPUB',()=>{
 const doc=sampleDocument();
 const book=doc.settings.book=defaultBook();
 const attrs={src:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',caption:'River <dawn>',alt:'Boats & birds',width:43,align:'right'};
 book.content.content=[{type:'image',attrs},{type:'paragraph'}];
 const loaded=importFdx(exportFdx(doc)).document.settings.book!;
 expect(loaded.content.content?.[0].attrs).toEqual(attrs);
 const ebook=unzipSync(bookEpub(loaded,'Sample','Author'));
 expect(ebook['art0.png']).toBeDefined();
 for(const output of [bookNodeHtml(loaded.content),strFromU8(ebook['body.xhtml'])]){
  expect(output).toContain('text-align:right');
  expect(output).toContain('width:43%');
  expect(output).toContain('River &lt;dawn&gt;');
  expect(output).toContain('alt="Boats &amp; birds"');
 }
});

it('preserves intrinsic sizing for older images and sanitizes imported style values',()=>{
 expect(pictureAttrs({}).width).toBeNull();
 expect(pictureAttrs({width:999}).width).toBe(100);
 expect(pictureAttrs({align:'left;color:red'}).align).toBe('center');
 expect(bookNodeHtml({type:'image',attrs:{src:'https://invalid.example/image.png'}})).toBe('');
});
