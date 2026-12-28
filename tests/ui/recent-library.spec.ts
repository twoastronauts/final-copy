import {test,expect} from '@playwright/test';

test('recent files switch between library and list, preserve view, and open the matching path',async({page})=>{
 await page.addInitScript(()=>{
  const files=['C:\\Samples\\Winter.fcx','C:\\Samples\\Harbor.fdx'];
  Object.assign(window,{desktop:{
   onOpen:()=>()=>{},onCommand:()=>()=>{},recent:async()=>files,recoveries:async()=>[],
   recentPreview:async(path:string)=>path===files[0]
    ?{kind:'book',title:'Winter Solstice',byline:'Ellen',ratio:1,cover:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='}
    :{kind:'script',title:'Harbor',byline:'Robin'},
   openPath:async(path:string)=>{
    sessionStorage.setItem('selectedFile',path);
    return {name:'Harbor.fdx',content:'<FinalDraft><Content><Paragraph Type="Action"><Text>Moonlight</Text></Paragraph></Content></FinalDraft>',handle:{path,fingerprint:'test'},format:'fdx'};
   }
  }});
 });
 await page.goto('/');
 const recent=page.getByRole('region',{name:'Recent files'});
 await expect(recent.locator('.book-mini img')).toBeVisible();
 await expect(recent.locator('.script-mini')).toContainText('Robin');
 await recent.getByRole('button',{name:'List',exact:true}).click();
 await expect(recent.locator('.recent-file')).toHaveCount(2);
 await page.reload();
 await expect(recent.getByRole('button',{name:'List',exact:true})).toHaveAttribute('aria-pressed','true');
 await recent.getByLabel('Filter recent files').fill('Robin');
 await expect(recent.locator('.recent-file')).toHaveCount(1);
 await recent.getByRole('button',{name:'Library',exact:true}).click();
 await expect(recent.locator('.library-card')).toHaveCount(1);
 await recent.locator('.library-card').click();
 await expect(page.getByRole('textbox',{name:'Screenplay editor'})).toContainText('Moonlight');
 expect(await page.evaluate(()=>sessionStorage.getItem('selectedFile'))).toBe('C:\\Samples\\Harbor.fdx');
});
