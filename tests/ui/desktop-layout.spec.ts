import {test,expect} from '@playwright/test';
for(const scale of [1,1.25,1.5])test('Letter first-line and cue geometry at device scale '+scale,async({browser})=>{
 const context=await browser.newContext({viewport:{width:1440,height:960},deviceScaleFactor:scale});const page=await context.newPage();
 try{
 await page.goto('http://127.0.0.1:4173/');
 await page.getByRole('button',{name:/Explore a sample/}).click();await page.evaluate(()=>document.fonts.ready);
 const values=await page.evaluate(()=>{
  const paper=document.querySelector('.editor-paper')!,first=document.querySelector('.screenplay-text p')!,cue=document.querySelector('.screenplay-text p[data-kind=Character]')!;
  const a=paper.getBoundingClientRect(),b=first.getBoundingClientRect(),c=cue.getBoundingClientRect();
  return {width:a.width,left:b.left-a.left,top:b.top-a.top,cue:c.left-a.left,zoom:Number((paper.parentElement as HTMLElement).style.zoom)};
 });
 const unit=values.zoom*96/72;
 expect(Math.abs(values.width/unit-612)).toBeLessThan(2);expect(Math.abs(values.left/unit-108)).toBeLessThan(2);expect(Math.abs(values.top/unit-72)).toBeLessThan(2);expect(Math.abs(values.cue/unit-252)).toBeLessThan(2);
 }finally{await context.close();}
});
test('keyboard chooser, parentheses, selection and Undo survive switching documents',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'New screenplay',exact:true}).click();
 const editor=page.getByRole('textbox',{name:'Screenplay editor'});
 await page.keyboard.press('Enter');await expect(page.getByRole('listbox',{name:'Elements'})).toBeVisible();
 await page.keyboard.press('c');await page.keyboard.type('ada');await page.keyboard.press('Tab');await page.keyboard.type('quietly');await page.keyboard.press('Enter');await page.keyboard.type('Listen.');
 await expect(editor.locator('p')).toHaveText(['ADA','(quietly)','Listen.']);
 await page.keyboard.press('Control+n');await page.keyboard.type('ext. pier');await page.locator('.document-tabs > div').first().getByRole('button').first().click();
 await expect(editor).toContainText('Listen.');await page.keyboard.press('Control+z');await expect(editor).not.toContainText('Listen.');
});
test('editing and navigation at the end of a 200-page script',async({page})=>{
 test.setTimeout(60000);await page.goto('/');
 const xml='<FinalDraft><Content>'+Array.from({length:220},(_,i)=>'<Paragraph Type="Action" StartsNewPage="Yes"><Text>Page '+(i+1)+' begins.</Text></Paragraph>').join('')+'</Content></FinalDraft>';
 await page.locator('input[type=file]').first().setInputFiles({name:'Long.fdx',mimeType:'application/xml',buffer:Buffer.from(xml)});
 const editor=page.getByRole('textbox',{name:'Screenplay editor'});await expect(editor.locator('p')).toHaveCount(220);
 await page.keyboard.press('Control+End');const started=Date.now();await page.keyboard.type(' The end.');
 await expect(editor.locator('p').last()).toHaveText('Page 220 begins. The end.');
 expect(Date.now()-started).toBeLessThan(5000);await expect(page.locator('.statusbar')).toContainText('Page 220 of 220');
});

