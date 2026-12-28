import {test,expect} from '@playwright/test';
test('chapter navigation, moves and undo share one editor',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'New book',exact:true}).click();
 const book=page.getByRole('textbox',{name:'Book text'});
 const click=(name:string)=>page.getByRole('button',{name,exact:true}).click();
 await book.click();await page.keyboard.insertText('Opening line');
 for(const text of ['First','Second']){
  await click('+ Chapter');await page.keyboard.insertText('Crossing');
  await page.keyboard.press('ArrowDown');await page.keyboard.press('Home');
  await page.keyboard.insertText(text);
 }
 const links=page.getByRole('button',{name:'Crossing',exact:true});
 await expect(links).toHaveCount(2);
 await links.first().click();
 await links.last().click();
 await click('Move up');
 await expect(book.locator('p').nth(1)).toHaveText('Second');
 await click('Pages');await click('Manuscript');
 await book.focus();await page.keyboard.press('Control+z');
 await expect(book.locator('p').nth(1)).toHaveText('First');
});

import {zipSync,strToU8,unzipSync,strFromU8} from 'fflate';
import {readFile} from 'node:fs/promises';
for(const odt of [false,true])test('imports '+(odt?'ODT':'DOCX')+' and exports a clean EPUB',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'New book',exact:true}).click();
 const file=odt?'content.xml':'word/document.xml';
 const xml=odt?'<doc><text><h>Harbor</h><p>Blue water</p></text></doc>':'<document><body><p><pPr><pStyle val="Heading1"/></pPr><r><t>Harbor</t></r></p><p><r><t>Blue water</t></r></p></body></document>';
 await page.getByRole('button',{name:'Book options'}).click();
 const picker=page.waitForEvent('filechooser');
 await page.getByRole('button',{name:'Import draft'}).click();
 await (await picker).setFiles({name:odt?'draft.odt':'draft.docx',mimeType:'application/zip',buffer:Buffer.from(zipSync({[file]:strToU8(xml)}))});
 await page.getByText('Open as new book').click();
 const book=page.getByRole('textbox',{name:'Book text'});
 await expect(book).toContainText('Blue water');
 await page.getByRole('button',{name:'Book options'}).click();await page.getByText('Boards, comments & EPUB').click();
 await book.click();await page.keyboard.press('Control+a');
 await page.getByPlaceholder('Select text and write a comment').fill('PRIVATE COMMENT');
 await page.getByRole('button',{name:'Comment',exact:true}).click();
 await expect(page.getByText('PRIVATE COMMENT')).toBeVisible();
 await page.getByText('+ Card').click();
 await page.getByPlaceholder('Card title').fill('PRIVATE BOARD');
 const desk=page.locator('.book-desk');
 await desk.getByLabel('Title',{exact:true}).fill('Harbor');
 await desk.getByLabel('Author').fill('Someone');
 const pending=page.waitForEvent('download');
 await page.getByText('Save EPUB').click();
 const zip=unzipSync(await readFile(await (await pending).path()));
 expect(strFromU8(zip.mimetype)).toBe('application/epub+zip');
 expect(strFromU8(zip['body.xhtml'])).toContain('Blue water');
 expect(strFromU8(zip['nav.xhtml'])).toContain('Harbor');
 for(const bytes of Object.values(zip))expect(strFromU8(bytes)).not.toContain('PRIVATE');
});
