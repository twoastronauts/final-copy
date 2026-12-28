import {test,expect} from '@playwright/test';

test('book search selects the right text without altering screenplay content',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'New book',exact:true}).click();
 const book=page.getByRole('textbox',{name:'Book text'});
 await book.click();
 await page.keyboard.insertText('Moonlight. A second moonlight.');
 await page.keyboard.press('Control+f');
 const search=page.getByRole('search');
 await search.getByLabel('Find in book').fill('moonlight');
 await expect(search).toContainText('1 of 2');
 await page.keyboard.press('Enter');
 await expect(search).toContainText('2 of 2');
 await expect(book.locator('.book-match')).toHaveText('moonlight');
 await page.keyboard.press('Escape');
 await expect(search).toHaveCount(0);
 await page.keyboard.press('Control+g');
 await expect(page.getByLabel('Go to page',{exact:true})).toBeFocused();
 await page.getByTitle('Page design',{exact:true}).click();
 const width=page.getByLabel('Book width',{exact:true});
 await width.fill('');
 await width.pressSequentially('12');
 await width.blur();
 await expect(width).toHaveValue('12');
 const mode=page.getByLabel('Document mode');
 await mode.selectOption('script');
 await expect(page.getByRole('textbox',{name:'Screenplay editor'})).not.toContainText('Moonlight');
 await mode.selectOption('book');
 await expect(book).toHaveText('Moonlight. A second moonlight.');
});

test('switching documents and jumping to a page use the active script',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:/Explore a sample/}).click();
 await page.keyboard.press('Control+n');
 const editor=page.getByRole('textbox',{name:'Screenplay editor'});
 await expect(editor).not.toContainText('MARA');
 await page.keyboard.press('Control+Tab');
 await expect(editor).toContainText('MARA');
 await page.keyboard.press('Control+g');
 const jump=page.getByRole('dialog');
 await jump.getByLabel('Page number',{exact:true}).fill('1');
 await page.keyboard.press('Enter');
 await expect(jump).toHaveCount(0);
 await expect(editor).toBeFocused();
 await page.keyboard.press('Control+Shift+Tab');
 await expect(editor).not.toContainText('MARA');
});
