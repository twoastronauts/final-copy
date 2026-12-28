import {test, expect} from '@playwright/test';

test.beforeEach(async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'New book',exact:true}).click();
});

test('books open on the right, then show successive even and odd spreads',async({page})=>{
 const book=page.getByLabel('Book text',{exact:true}),go=page.getByLabel('Go to page');
 await expect(page.getByTitle('Facing pages')).toHaveAttribute('aria-pressed','true');
 const sides=()=>page.locator('.book-window').evaluate(window=>{
  const box=window.getBoundingClientRect();
  return Array.from(window.querySelectorAll('.book-page-number'),number=>[
   number.textContent,number.getBoundingClientRect().left<box.left+box.width/2?'left':'right'
  ]);
 });
 await expect.poll(sides).toEqual([['1','right']]);
 await book.click();
 await page.keyboard.insertText('The ship sets sail again. '.repeat(650));
 await expect.poll(async()=>Number(await go.getAttribute('max'))).toBeGreaterThanOrEqual(5);
 await go.fill('1');await go.press('Enter');
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await expect.poll(sides).toEqual([['2','left'],['3','right']]);
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await expect.poll(sides).toEqual([['4','left'],['5','right']]);
 await go.fill('3');await go.press('Enter');
 await expect(go).toHaveValue('3');
 await page.getByTitle('Single page').click();
 await expect(page.locator('.book-page-number')).toHaveText('3');
 await page.getByTitle('Facing pages').click();
 await expect.poll(sides).toEqual([['2','left'],['3','right']]);
});

test('page-first design, zoom and page turns preserve live text flow',async({page})=>{
 const book=page.getByLabel('Book text',{exact:true}),go=page.getByLabel('Go to page');
 await expect(page.getByRole('button',{name:'Layout',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(page.getByText('Table of Contents',{exact:true})).toBeVisible();
 await page.getByTitle('Single page').click();
 await book.click();
 await page.keyboard.insertText('The moon came up over the Atlantic. '.repeat(250));
 await expect.poll(async()=>Number(await go.inputValue())).toBeGreaterThan(2);
 await page.getByTitle('Page design',{exact:true}).click();
 await page.getByLabel('Book trim preset').selectOption('6x9');
 await page.getByRole('button',{name:'Rulers'}).click();
 await expect(page.locator('.page-rule')).toHaveCount(2);
 const count=await go.getAttribute('max');
 await page.getByTitle('Zoom in',{exact:true}).click();
 await page.getByTitle('Fit to window').click();
 await expect(go).toHaveAttribute('max',count!);
 await go.fill('1');await go.press('Enter');
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await expect(go).toHaveValue('2');
 await page.keyboard.insertText('SUNRISE');
 await expect(book).toContainText('SUNRISE');
 await expect(go).toHaveValue('2');
 await page.getByTitle('Facing pages').click();
 await expect(page.locator('.book-sheet')).toHaveCount(2);
 await page.getByRole('button',{name:'Previous',exact:true}).click();
 await expect(go).toHaveValue('1');
 await expect(page.locator('.book-sheet')).toHaveCount(1);
});

test('library can be closed without losing draft and bulk replacement undoes together',async({page})=>{
 const book=page.getByLabel('Book text',{exact:true});
 await book.click();await page.keyboard.insertText('Clouds move. Clouds clear.');
 await page.getByRole('button',{name:'Open library'}).click();
 await page.getByRole('button',{name:'Close library'}).click();
 await expect(book).toHaveText('Clouds move. Clouds clear.');
 await page.keyboard.press('Control+h');
 await page.getByRole('textbox',{name:'Find in book'}).fill('clouds');
 await page.getByLabel('Replace with').fill('Waves');
 await page.getByRole('button',{name:'Replace all'}).click();
 await expect(book).toHaveText('Waves move. Waves clear.');
 await page.getByLabel('Close search').click();
 await page.keyboard.press('Control+z');
 await expect(book).toHaveText('Clouds move. Clouds clear.');
});
