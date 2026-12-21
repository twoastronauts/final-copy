import {test,expect} from '@playwright/test';

test('reader PDF preparation is explicit and isolated to the script',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'New screenplay',exact:true}).click();
 const editor=page.getByRole('textbox',{name:'Screenplay editor'});
 await editor.click();
 await page.keyboard.type('INT. PUBLIC ROOM - DAY');
 await page.keyboard.press('Enter');
 await page.keyboard.type('Visible reader text.');
 await page.getByRole('button',{name:'File',exact:true}).click();
 await page.getByRole('button',{name:'Prepare reader PDF',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'Prepare reader PDF'})).toBeVisible();
 await expect(page.getByText('Private project data stays out of this copy.')).toBeVisible();
 await expect(page.frameLocator('iframe[title="Reader PDF preview"]').locator('body')).toContainText('Visible reader text.');
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'Prepare reader PDF'})).toHaveCount(0);
});
