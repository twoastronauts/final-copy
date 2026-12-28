import {test,expect,type Page} from '@playwright/test';

async function chooseArt(page:Page,button='Add illustration',type='image/png'){
 const data=await page.evaluate(mime=>{
  const c=document.createElement('canvas');
  c.width=240;c.height=480;
  c.getContext('2d')!.fillRect(0,0,c.width,c.height);
  return c.toDataURL(mime).split(',')[1];
 },type);
 const chooser=page.waitForEvent('filechooser');
 await page.getByRole('button',{name:button,exact:true}).click();
 await (await chooser).setFiles({name:'Art.'+type.split('/')[1],mimeType:type,buffer:Buffer.from(data,'base64')});
}

test('an illustration in an empty book can be edited, removed and undone without trapping the caret',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'New book',exact:true}).click();
 const editor=page.getByRole('textbox',{name:'Book text'});
 await chooseArt(page);
 await page.getByLabel('Image description').fill('Harbor at dawn');
 await page.getByLabel('Caption',{exact:true}).fill('The crossing');
 await page.getByRole('button',{name:'Insert',exact:true}).click();
 const img=editor.getByAltText('Harbor at dawn');
 await expect(img).toBeVisible();
 await page.keyboard.insertText('A ship reaches shore.');
 await expect(editor.locator('p').last()).toHaveText('A ship reaches shore.');
 await img.click();
 await page.getByLabel('Image width').press('Home');
 await page.getByRole('button',{name:'Align image right'}).click();
 await page.getByRole('button',{name:'Apply changes'}).click();
 await expect(img).toHaveAttribute('style',/width:\s*10%/);
 await expect(editor.locator('figure')).toHaveCSS('text-align','right');
 await page.keyboard.press('Control+z');
 await expect(img).toHaveAttribute('style',/width:\s*80%/);
 await expect(editor.locator('figcaption')).toHaveText('The crossing');
 await page.getByRole('button',{name:'Manuscript',exact:true}).click();
 await img.click();
 await page.getByRole('button',{name:'Remove image'}).click();
 await expect(img).toHaveCount(0);
 await page.keyboard.press('Control+z');
 await expect(img).toBeVisible();
 await expect(editor.locator('p').last()).toHaveText('A ship reaches shore.');
});

test('insert into a sentence, cancel a replacement and reject invalid image bytes safely',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'New book',exact:true}).click();
 const editor=page.getByRole('textbox',{name:'Book text'});
 await editor.click();await page.keyboard.insertText('OneTwo');
 for(let i=0;i<3;i++)await page.keyboard.press('ArrowLeft');
 await chooseArt(page,'Add illustration','image/webp');
 await page.getByRole('button',{name:'Insert',exact:true}).click();
 await expect(editor.locator('p')).toHaveText(['One','Two']);
 const img=editor.locator('figure img');
 await expect(img).toHaveAttribute('src',/^data:image\/png;base64,/);
 await img.click();
 const chooser=page.waitForEvent('filechooser');
 await page.getByRole('button',{name:'Replace image'}).click();
 await (await chooser).setFiles({name:'broken.png',mimeType:'image/png',buffer:Buffer.from('invalid')});
 await expect(page.getByRole('alert')).toHaveText(/JPEG/);
 await page.keyboard.press('Escape');
 await expect(page.getByRole('dialog')).toHaveCount(0);
 await expect(img).toBeVisible();
 await page.keyboard.press('Control+z');
 await expect(editor.locator('p')).toHaveText('OneTwo');
});
