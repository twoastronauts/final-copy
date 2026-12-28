import {test,expect} from '@playwright/test';

test('search, direct relocation, drag and undo work in a small outline',async({page})=>{
 await page.setViewportSize({width:1040,height:610});
 await page.goto('/');
 const click=(name:string)=>page.getByRole('button',{name,exact:true}).click();
 await click('New book');
 const book=page.getByRole('textbox',{name:'Book text'});
 const outline=page.getByRole('navigation',{name:'Manuscript outline'});
 await book.click();await page.keyboard.insertText('Opening words');
 for(const title of ['High tide','Blue water','Low tide']){
  await click('+ Chapter');await page.keyboard.insertText(title);
 }
 const filter=outline.getByLabel('Filter outline');
 await filter.fill('tide');
 await expect(outline.getByRole('status')).toHaveText('2 results');
 await filter.press('ArrowDown');await page.keyboard.press('Enter');
 await expect(book).toBeFocused();
 await expect(outline.locator('.chapter-context')).toContainText('Chapter 2 of 4');
 await expect(outline.locator('.chapter-context')).toContainText('2 words');
 await click('Move to position');
 await outline.getByRole('combobox').selectOption('3');
 await click('Move');
 await expect(book.locator('h1')).toHaveText(['Blue water','Low tide','High tide']);
 await page.keyboard.press('Control+z');
 await expect(book.locator('h1')).toHaveText(['High tide','Blue water','Low tide']);
 await filter.fill('#4');await filter.press('Enter');
 await expect(outline.locator('[aria-current=true]')).toContainText('Low tide');
 await outline.getByRole('button',{name:'Low tide'}).dragTo(outline.getByRole('button',{name:'Blue water'}));
 await expect(book.locator('h1')).toHaveText(['High tide','Low tide','Blue water']);
 await expect.poll(()=>outline.evaluate(el=>el.scrollWidth-el.clientWidth)).toBe(0);
});

test('contents follows chapter names and order, jumps, and survives undo',async({page})=>{
 await page.goto('/');
 const click=(name:string)=>page.getByRole('button',{name,exact:true}).click();
 await click('New book');
 const book=page.getByRole('textbox',{name:'Book text'});
 const outline=page.getByRole('navigation',{name:'Manuscript outline'});
 const contents=book.locator('.book-generated-contents');
 await book.click();await page.keyboard.insertText('A morning at sea.');
 await click('+ Chapter');await page.keyboard.insertText('The harbor');
 await click('Table of Contents');
 await expect(contents.locator('button')).toHaveText(['Chapter 1','The harbor']);
 await contents.getByText('The harbor').click();
 await expect(outline.locator('[aria-current=true]')).toContainText('The harbor');
 await click('Rename section');await page.keyboard.insertText('On shore');
 await expect(contents.locator('button')).toHaveText(['Chapter 1','On shore']);
 await click('Move up');
 await expect(contents.locator('button')).toHaveText(['On shore','Chapter 1']);
 await click('Remove section');await click('Remove');
 await expect(contents.locator('button')).toHaveText(['Chapter 1']);
 await book.focus();await page.keyboard.press('Control+z');
 await expect(contents.locator('button')).toHaveText(['On shore','Chapter 1']);
 await expect(book).toContainText('A morning at sea.');
});
