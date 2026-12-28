import {test, expect} from '@playwright/test';

test('scene search combines speaker, summary and note filters without editing the script', async ({page}) => {
 await page.goto('/');
 await page.getByRole('button',{name:'Explore a sample'}).click();
 const editor = page.getByRole('textbox',{name:'Screenplay editor'});
 const filter = page.getByRole('combobox',{name:'Filter navigator'});
 const rows = page.locator('.navigator .scene-row');
 await expect(rows).toHaveCount(2);
 const original = await editor.textContent();
 await page.getByRole('button',{name:'Hide navigator'}).click();
 await page.keyboard.press('Control+Shift+f');
 await expect(filter).toBeFocused();
 await filter.fill('trying to leave');
 await expect(rows).toHaveCount(1);
 await expect(rows).toContainText('HARBOR');
 await filter.fill('@eli');
 await expect(rows).toHaveCount(2);
 await page.getByRole('button',{name:'Scenes with open notes'}).click();
 await expect(rows).toHaveCount(1);
 await expect(rows).toContainText('HARBOR');
 await filter.fill('boathouse');
 await expect(page.getByText('No matching scenes.')).toBeVisible();
 await page.getByRole('button',{name:'Clear filters'}).click();
 await expect(rows).toHaveCount(2);
 await filter.press('ArrowDown');
 await filter.press('Enter');
 await expect(editor).toBeFocused();
 await expect(page.locator('.scene-row.selected')).toContainText('BOATHOUSE');
 expect(await editor.textContent()).toBe(original);
 await rows.first().click({button:'right'});
 await expect(page.getByRole('dialog',{name:'Scene background color'})).toBeVisible();
});

test('a numbered scene on page 200 remains visible after clearing the filter', async ({page}) => {
 await page.goto('/');
 const xml = '<FinalDraft><Content>'+Array.from({length:200}, (_,i) =>
  '<Paragraph Type="Scene Heading" Number="'+(i+1)+'A" StartsNewPage="Yes"><Text>EXT. PIER - DAY</Text></Paragraph>'
 ).join('')+'</Content></FinalDraft>';
 await page.locator('input[type=file]').first().setInputFiles({name:'Long.fdx',mimeType:'application/xml',buffer:Buffer.from(xml)});
 const filter = page.getByRole('combobox',{name:'Filter navigator'});
 await expect(page.locator('.scene-row')).toHaveCount(200);
 await filter.fill('#200a');
 await expect(page.locator('.scene-row')).toHaveCount(1);
 await expect(page.locator('.scene-row em')).toContainText('p. 200');
 await filter.press('Enter');
 await expect(page.locator('.statusbar')).toContainText('Page 200 of 200');
 await page.keyboard.press('Control+Shift+f');
 await expect(filter).toBeFocused();
 await filter.press('Escape');
 await expect(page.locator('.scene-row')).toHaveCount(200);
 await expect(page.locator('.scene-row.selected')).toBeInViewport();
 await expect(page.getByRole('textbox',{name:'Screenplay editor'})).toBeFocused();
});
