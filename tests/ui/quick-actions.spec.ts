import {test,expect} from '@playwright/test';
import {zipSync,strToU8} from 'fflate';

test('quick actions creates documents and switches back to a live draft',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'New screenplay',exact:true}).click();
 const editor=page.getByRole('textbox',{name:'Screenplay editor'});
 await editor.click();await page.keyboard.insertText('INT. TOWER');
 await page.keyboard.press('Control+k');
 const search=page.getByRole('combobox',{name:'Search commands and tabs'});
 await search.fill('new doc');await search.press('Enter');
 await expect(page.getByLabel('Document mode')).toHaveValue('document');
 await page.getByRole('button',{name:'Quick actions'}).click();
 await search.fill('switch tab');await search.press('Enter');
 await expect(editor).toContainText('INT. TOWER');
});

test('Open imports a Word draft as a separate editable document',async({page})=>{
 await page.goto('/');
 const data=zipSync({'word/document.xml':strToU8('<w:document xmlns:w="urn:w"><w:body><w:p><w:r><w:t>Notes from the bridge.</w:t></w:r></w:p></w:body></w:document>')});
 const chooser=page.waitForEvent('filechooser');
 await page.getByRole('button',{name:'Open a script'}).click();
 await (await chooser).setFiles({name:'Bridge.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:Buffer.from(data)});
 await page.getByRole('button',{name:'Open as document'}).click();
 await expect(page.getByLabel('Document text',{exact:true})).toContainText('Notes from the bridge.');
 await page.getByLabel('Document mode').selectOption('book');
 await expect(page.getByLabel('Book text',{exact:true})).toContainText('Notes from the bridge.');
 await page.getByLabel('Document mode').selectOption('document');
 await expect(page.getByLabel('Document title',{exact:true})).toHaveValue('Bridge');
});
