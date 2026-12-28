import {expect,it} from 'vitest';
import {sampleDocument} from '../src/core/model';
import {importFdx,exportFdx} from '../src/core/fdx';
import {defaultBook,bookPrintHtml} from '../src/core/book';
it('retains private data only in the editable book',()=>{
 const doc=sampleDocument();
 const book=doc.settings.book=defaultBook();
 book.front='data:image/png;base64,AAAA';
 book.comments=[{id:'m',quote:'Hi',messages:['PRIVATE'],resolved:true}];
 book.cards=[{id:'p',title:'PRIVATE',board:'Research',body:'text'}];
 book.content={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Hi',marks:[{type:'comment',attrs:{id:'m'}}]}]}]};
 const reopened=importFdx(exportFdx(doc)).document;
 expect(reopened.settings.book).toEqual(book);
 expect(bookPrintHtml(reopened,true)).not.toContain('PRIVATE');
 expect(bookPrintHtml(reopened,true)).not.toContain('base64,AAAA');
 expect(bookPrintHtml(reopened)).toContain('base64,AAAA');
});