import {test,expect} from '@playwright/test';
test('keyboard-only writing, time-stamped autosave and non-destructive restore after reload',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'New screenplay',exact:true}).click();
 const editor=page.getByRole('textbox',{name:'Screenplay editor'});
 await expect(editor).toBeFocused();
 await page.keyboard.type('int. observatory - day');
 await page.keyboard.press('Enter');
 await page.keyboard.type('A lens turns.');
 await page.keyboard.press('Tab');
 await page.keyboard.type('rhea');
 await page.keyboard.press('Enter');
 await page.keyboard.type('We are early.');
 await expect(editor.locator('p').nth(2)).toHaveAttribute('data-kind','Character');
 await expect(editor.locator('p').nth(3)).toHaveAttribute('data-kind','Dialogue');
 await expect(page.locator('.status-message')).toHaveText(/Autosaved/,{timeout:8000});
 await page.keyboard.type(' Someone answers.');
 await expect.poll(()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('finalcopy.version.')).length),{timeout:8500}).toBe(2);
 await page.reload();await page.getByRole('button',{name:'Version history',exact:true}).click();
 const versions=page.getByRole('dialog').getByRole('button',{name:/Open copy/});
 await expect(versions).toHaveCount(2);await versions.last().click();
 await expect(editor).toContainText('We are early.');
 await expect(editor).not.toContainText('Someone answers.');
});

