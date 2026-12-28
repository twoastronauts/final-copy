import {expect,it} from 'vitest';
import {DOMParser} from '@xmldom/xmldom';
import {strFromU8,unzipSync} from 'fflate';
import {defaultBook,bookText,bookNodeHtml} from '../src/core/book';
import {bookDocx} from '../src/core/bookDocx';
import {bookEpub} from '../src/core/bookEpub';

it('exports editable Word styles, text, figures and page fields without private workspace content',()=>{
 const book=defaultBook();
 Object.assign(book,{documentMode:true,width:8.5,height:11,margin:1,font:'Calibri',header:'R&D',byline:'A <B>'});
 book.cards=[{id:'a',board:'Characters',title:'PRIVATE',body:'PRIVATE'}];
 book.comments=[{id:'n',quote:'Hello',messages:['PRIVATE'],resolved:false}];
 const image='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
 book.content.content=[
  {type:'heading',attrs:{level:1,align:'center'},content:[{type:'text',text:'A & B'}]},
  {type:'paragraph',attrs:{pageBreak:true,align:'justify'},content:[
   {type:'text',text:' Hello',marks:[{type:'bold'},{type:'italic'},{type:'strike'},{type:'underline'},{type:'comment',attrs:{id:'PRIVATE'}}]},
   {type:'hard_break'},{type:'text',text:'World\t✓'}]},
  {type:'image',attrs:{src:'data:image/png;base64,'+image,width:50,caption:'Boat <north>',alt:'Blue & gold'}}
 ];
 expect(bookText(book.content)).toContain('Hello\nWorld');
 const files=unzipSync(bookDocx(book,'A & B'));
 const read=(name:string)=>strFromU8(files[name]);
 const errors:string[]=[];
 for(const name of Object.keys(files)){
  if(!/\.(xml|rels)$/.test(name))continue;
  const xml=read(name);
  new DOMParser({errorHandler:(level,msg)=>errors.push(level+msg)}).parseFromString(xml,'application/xml');
  expect(xml).not.toContain('PRIVATE');
 }
 expect(errors).toEqual([]);
 const body=read('word/document.xml');
 for(const value of ['Heading1','A &amp; B','w:pageBreakBefore','w:val="both"','w:b/','w:i/','w:u ','w:strike/','w:br/','w:tab/','✓','w:w="12240" w:h="15840"','w:top="1440"','cx="2971800" cy="2971800"','Blue &amp; gold','Boat &lt;north&gt;'])expect(body).toContain(value);
 expect(read('word/styles.xml')).toContain('Calibri');
 expect(read('word/_rels/document.xml.rels')).toContain('media/image1.png');
 expect(Buffer.from(files['word/media/image1.png']).toString('base64')).toBe(image);
 expect(read('word/header.xml')).toContain('R&amp;D');
 expect(read('word/footer.xml')).toContain('w:instr="PAGE"');
 expect(read('docProps/core.xml')).toContain('A &lt;B&gt;');
});

it('groups contiguous list items and restarts numbering after a new paragraph',()=>{
 const book=defaultBook();
 book.content.content=['number','number','','number','bullet'].map((list,i)=>({type:'paragraph',attrs:{list},content:[{type:'text',text:'Item '+i}]}));
 const zip=unzipSync(bookDocx(book));
 expect(strFromU8(zip['word/numbering.xml']).match(/<w:num w:numId=/g)).toHaveLength(3);
 expect(strFromU8(zip['word/document.xml']).match(/<w:numId w:val="1"/g)).toHaveLength(2);
 const epub=unzipSync(bookEpub(book,'Notes','John'));
 for(const html of [bookNodeHtml(book.content),strFromU8(epub['body.xhtml'])]){
  expect(html.match(/<ol>/g)).toHaveLength(2);
  expect(html.match(/<li>/g)).toHaveLength(4);
  expect(html).toContain('<ul><li>');
 }
});
