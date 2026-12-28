import {elementKeys} from '../src/core/elementKeys';
import {app,BrowserWindow,dialog,ipcMain,Menu,session,shell} from 'electron';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import nspell from 'nspell';
import {pathToFileURL} from 'node:url';
import type {FileHandle,OpenedFile,RecoveryEntry} from '../src/core/types';
import {listVersions,readVersion,saveVersion} from './versions';
import {atomicWrite,fingerprint} from './storage';
import {recentPreview} from './library';

app.setName('Final Copy');
let main:BrowserWindow;const allowedFiles=new Set<string>();let pendingFiles:string[]=[];
const MAX=50*1024*1024;
const dataPath=(name:string)=>path.join(app.getPath('userData'),name);
const text=(v:unknown,max=MAX):string=>{if(typeof v!=='string'||Buffer.byteLength(v)>max)throw new Error('Invalid or oversized data');return v;};
const safeName=(v:string)=>path.basename(v).replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,180)||'Untitled';
async function recents():Promise<string[]>{
 try{
  const list:unknown=JSON.parse(await fs.readFile(dataPath('recent.json'),'utf8'));
  return Array.isArray(list)?list.filter((p):p is string=>typeof p==='string'&&path.isAbsolute(p)).slice(0,20):[];
 }catch{return [];}
}
async function remember(p:string){const list=[p,...(await recents()).filter(x=>x!==p)].slice(0,20);await atomicWrite(dataPath('recent.json'),JSON.stringify(list));}
async function readFile(p:string):Promise<OpenedFile>{
 const stat=await fs.stat(p);if(!stat.isFile()||stat.size>MAX)throw new Error('Choose a document smaller than 50 MB.');
 let format=path.extname(p).slice(1).toLowerCase();
 const office=format==='docx'||format==='odt';
 if(office&&stat.size>25*1024*1024)throw Error('Choose a draft under 25 MB.');
 const bytes=await fs.readFile(p);let content=office?'':bytes.toString('utf8');
 if(format==='pdf'){
  const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loading=pdfjs.getDocument({data:new Uint8Array(bytes),useSystemFonts:true});
  const pdf=await loading.promise;
  const pages:string[]=[];
  try{for(let n=1;n<=pdf.numPages;n++){const page=await pdf.getPage(n);const tc=await page.getTextContent();const lines=new Map<number,{x:number;text:string}[]>();for(const item of tc.items){if(!('str' in item))continue;const y=Math.round(item.transform[5]);const line=lines.get(y)||[];line.push({x:item.transform[4],text:item.str});lines.set(y,line);}pages.push([...lines].sort((a,b)=>b[0]-a[0]).map(([,parts])=>parts.sort((a,b)=>a.x-b.x).map(x=>x.text).join(' ')).join('\n'));}}finally{await loading.destroy();}
  content=pages.join('\n\n');if(!content.trim())throw new Error('This PDF contains no extractable text. Scanned PDFs need OCR before import.');format='pdf-text';
 }
 allowedFiles.add(p);await remember(p);return {documentKey:'local-'+fingerprint(path.resolve(p).toLowerCase()).slice(0,32),handle:{path:p,fingerprint:fingerprint(bytes)},name:path.basename(p),content,format,...(office?{bytes}: {})};
}
function handle(channel:string,handler:(...args:any[])=>unknown){ipcMain.handle(channel,(event,...args)=>{if(event.sender!==main.webContents||event.senderFrame!==main.webContents.mainFrame)throw new Error('Untrusted IPC sender');return handler(...args);});}
function setupIPC(){
 const archive=dataPath('Versions');
 let loaded:Promise<ReturnType<typeof nspell>>|undefined;
 const dictionary=()=>loaded??=Promise.all(['aff','dic'].map(ext=>fs.readFile(path.join(app.getAppPath(),'node_modules','dictionary-en','index.'+ext)))).then(async ([aff,dic])=>{
  const checker=nspell(aff,dic);
  for(const w of (await fs.readFile(dataPath('screenplay-dictionary.txt'),'utf8').catch(()=>'' )).split(/\r?\n/))if(w)checker.add(w);
  return checker;
 });
 handle('spell:words',async (words:unknown)=>{if(!Array.isArray(words)||words.length>1024)throw Error('Invalid words');const checker=await dictionary();return words.filter(w=>!checker.correct(text(w,512)));});
 handle('spell:menu',async(input:unknown)=>{const word=text(input,512);if(!/^[\p{L}\p{M}'’]+$/u.test(word))throw Error('Invalid word');const checker=await dictionary();return new Promise<string|null>(resolve=>{
  let choice:string|null=null;
  const items:Electron.MenuItemConstructorOptions[]=checker.suggest(word).slice(0,7).map(value=>text(value,512)).map(label=>({label,click:()=>{choice=label;}}));
  items.push({label:'Add to dictionary',click:()=>{checker.add(word);choice='';void fs.appendFile(dataPath('screenplay-dictionary.txt'),word+'\n').catch(()=>{});}});
  Menu.buildFromTemplate(items).popup({window:main,callback:()=>setTimeout(()=>resolve(choice),0)});
 });});
 handle('versions:list',(id?:unknown)=>listVersions(archive,id===undefined?undefined:text(id,100)));
 handle('versions:read',(id:unknown,n:unknown)=>readVersion(archive,text(id,100),text(n,220)));
 handle('versions:save',(id:unknown,title:unknown,xml:unknown)=>saveVersion(archive,text(id,100),text(title,2048),text(xml)));
 handle('versions:folder',async()=>{await fs.mkdir(archive,{recursive:true});const reason=await shell.openPath(archive);if(reason)throw Error(reason);});
 handle('clipboard:edit',(action:unknown)=>{switch(action){case 'copy':main.webContents.copy();break;case 'cut':main.webContents.cut();break;case 'paste':main.webContents.paste();break;default:throw new Error('Unsupported clipboard action');}});
 handle('file:open',async()=>{const r=await dialog.showOpenDialog(main,{title:'Open file',properties:['openFile'],filters:[{name:'Supported files',extensions:['docx','odt','fdx','fcx','fdxt','fdr','fdt','txt','fountain','rtf','fcf','pdf']},{name:'Word and OpenDocument',extensions:['docx','odt']},{name:'All files',extensions:['*']}]});return r.canceled?null:readFile(r.filePaths[0]);});
 handle('file:open-path',async(p:unknown)=>{const filename=path.resolve(text(p,32768));if(!allowedFiles.has(filename)&&!(await recents()).includes(filename))throw new Error('Use the Open dialog to select this file.');return readFile(filename);});
 handle('file:save',async(content:unknown,h?:FileHandle,template=false,name:unknown='Untitled')=>{
  try{const value=text(content);let filename:string;let expected:string|undefined;
   if(h){filename=path.resolve(text(h.path,32768));if(!allowedFiles.has(filename))throw new Error('Open this file before saving it.');expected=text(h.fingerprint,128);if(!['.fdx','.fcx','.fdxt'].includes(path.extname(filename).toLowerCase()))h=undefined;}
   if(!h){const result=await dialog.showSaveDialog(main,{title:template?'Save template':'Save Final Copy file',defaultPath:`${safeName(text(name,2048))}.${template?'fdxt':'fdx'}`,filters:[{name:template?'Final Draft XML template':'Final Draft XML',extensions:[template?'fdxt':'fdx']},...template?[]:[{name:'Final Copy screenplay',extensions:['fcx']}]]});if(result.canceled||!result.filePath)return {ok:false,cancelled:true};filename=result.filePath;expected=undefined;}
   const result=await atomicWrite(filename!,value,expected);if(result.conflict)return {ok:false,conflict:true};allowedFiles.add(filename!);await remember(filename!);return {ok:true,handle:{path:filename!,fingerprint:result.fingerprint}};
  }catch(e:any){return {ok:false,error:e.message};}
 });
 handle('file:export',async(content:unknown,extension:unknown,name:unknown)=>{const value=text(content);const ext=text(extension,12).toLowerCase();if(!['txt','rtf','html','fcf','sex','csv','fountain','json','fdx','fdxt'].includes(ext))throw new Error('Unsupported export format');const r=await dialog.showSaveDialog(main,{defaultPath:`${safeName(text(name,200))}.${ext}`,filters:[{name:ext.toUpperCase(),extensions:[ext]}]});if(r.canceled||!r.filePath)return false;await atomicWrite(r.filePath,value);return true;});
 handle('recent:list',recents);
 handle('recent:preview',async(p:unknown)=>recentPreview(p,await recents()));
 handle('recovery:write',async(entry:RecoveryEntry)=>{if(!entry||!entry.document||! /^[a-zA-Z0-9_-]{1,100}$/.test(entry.id))throw new Error('Invalid recovery ID');const json=text(JSON.stringify(entry));await atomicWrite(dataPath(`recovery/${entry.id}.json`),json);});
 handle('recovery:list',async()=>{const dir=dataPath('recovery');const files=await fs.readdir(dir).catch(()=>[]);const entries:RecoveryEntry[]=[];for(const name of files.filter(x=>x.endsWith('.json'))){try{entries.push(JSON.parse(await fs.readFile(path.join(dir,name),'utf8')));}catch{}}return entries.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));});
 handle('recovery:delete',async(id:unknown)=>{const key=text(id,100);if(!/^[a-zA-Z0-9_-]+$/.test(key))throw new Error('Invalid recovery ID');await fs.unlink(dataPath(`recovery/${key}.json`)).catch(()=>{});});
 handle('licenses:read',async()=>{const root=app.getAppPath();const [license,notices]=await Promise.all(['LICENSE','THIRD_PARTY_NOTICES.md'].map(f=>fs.readFile(path.join(root,f),'utf8').catch(()=>`${f}: see source distribution`)));return `${license}\n\n${notices}`;});
 handle('print:pdf',async(html:unknown,name:unknown)=>{const r=await dialog.showSaveDialog(main,{title:'Export PDF',defaultPath:safeName(text(name,200))+'.pdf',filters:[{name:'PDF',extensions:['pdf']}]});if(r.canceled||!r.filePath)return false;const print=await printWindow(text(html));try{const data=await print.webContents.printToPDF({printBackground:true,preferCSSPageSize:true,margins:{top:0,bottom:0,left:0,right:0}});await atomicWrite(r.filePath,data);return true;}finally{print.destroy();}});
 handle('print:paper',async(html:unknown)=>{const print=await printWindow(text(html));return new Promise<void>((resolve,reject)=>print.webContents.print({silent:false,printBackground:true},(success,reason)=>{print.destroy();if(success||reason==='cancelled')resolve();else reject(new Error(reason));}));});
}
async function printWindow(html:string){
 const win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,javascript:false}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());
 let fonts='';for(const [style,weight,file]of [['normal','400','Regular'],['normal','700','Bold'],['italic','400','Italic'],['italic','700','BoldItalic']]){const bytes=await fs.readFile(path.join(app.getAppPath(),'dist','fonts',`CourierPrime-${file}.ttf`)).catch(()=>null);if(bytes)fonts+=`@font-face{font-family:'Courier Prime';font-weight:${weight};font-style:${style};src:url(data:font/ttf;base64,${bytes.toString('base64')})}`;}
 const policy=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:">`;
 await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html.includes('<head>')?html.replace('<head>','<head>'+policy).replace('</head>','<style>'+fonts+'</style></head>'):policy+'<style>'+fonts+'</style>'+html));
 // Chromium's load event covers embedded font resources; PDF rendering also waits for fonts.
 return win;
}
function createWindow(){
 main=new BrowserWindow({width:1440,height:960,minWidth:960,minHeight:650,title:'Final Copy',icon:path.join(app.getAppPath(),'dist','icon.png'),backgroundColor:'#e7e9eb',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,spellcheck:true}});
 main.webContents.setWindowOpenHandler(()=>({action:'deny'}));main.webContents.on('will-navigate',e=>e.preventDefault());
 main.webContents.on('will-prevent-unload',e=>{const choice=dialog.showMessageBoxSync(main,{type:'question',buttons:['Keep writing','Close without saving'],defaultId:0,cancelId:0,title:'Unsaved screenplay',message:'Close Final Copy without saving your changes?'});if(choice===1)e.preventDefault();});
 main.webContents.on('context-menu',(_,params)=>{
  if(!params.isEditable)return;
  const items:Electron.MenuItemConstructorOptions[]=params.dictionarySuggestions.slice(0,7).map(word=>({label:word,click:()=>main.webContents.replaceMisspelling(word)}));
  if(params.misspelledWord){
   items.push({label:'Add to dictionary',click:()=>main.webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord)},{type:'separator'});
  }
  items.push(...([['Bold','bold','B'],['Italic','italic','I'],['Underline','underline','U']] as const).map(([label,id,key])=>({label,accelerator:'CommandOrControl+'+key,registerAccelerator:false,click:()=>main.webContents.send('command',id)})));
  items.push({label:'Strikeout',accelerator:'CommandOrControl+Shift+X',registerAccelerator:false,click:()=>main.webContents.send('command','strike')},{label:'Element',submenu:Object.entries(elementKeys).map(([name,key])=>({label:name,accelerator:key.replace('Ctrl','CommandOrControl'),registerAccelerator:false,click:()=>main.webContents.send('command','element:'+name)}))},{type:'separator'});
  items.push({role:'cut'},{role:'copy'},{role:'paste'},{type:'separator'},{role:'selectAll'});
  Menu.buildFromTemplate(items).popup({window:main});
 });
 const command=(id:string)=>()=>main.webContents.send('command',id);
 Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'File',submenu:[{label:'New',click:command('new')},{label:'Open…',click:command('open')},{label:'Save',click:command('save')},{label:'Save As…',click:command('save-as')},{label:'Print…',click:command('print')},{type:'separator'},{role:'quit'}]},{label:'Edit',submenu:[{label:'Undo',click:command('undo')},{label:'Redo',click:command('redo')},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'},{label:'Find…',click:command('find')}]},{label:'Help',submenu:[{label:'About Final Copy',click:command('about')},{label:'User guide',click:command('help')}]}]));
 const dev=process.env.FINAL_COPY_DEV_URL;if(dev&&/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(dev))void main.loadURL(dev);else void main.loadFile(path.join(__dirname,'../dist/index.html'));
 main.webContents.on('did-finish-load',()=>{for(const p of pendingFiles.splice(0)){void readFile(p).then(f=>main.webContents.send('file:opened',f)).catch(e=>dialog.showErrorBox('Unable to open screenplay',e.message));}});
}
if(!app.requestSingleInstanceLock())app.quit();else{
 pendingFiles=process.argv.slice(1).filter(p=>/\.(fdx|fcx|fdxt|fdr|fdt|fountain|txt|rtf|fcf|pdf|docx|odt)$/i.test(p)).map(p=>path.resolve(p));
 app.on('second-instance',(_,argv)=>{main?.show();main?.focus();for(const p of argv.filter(p=>/\.(fdx|fcx|fdxt|fdr|fdt|docx|odt)$/i.test(p)))void readFile(path.resolve(p)).then(f=>main.webContents.send('file:opened',f)).catch(e=>dialog.showErrorBox('Unable to open screenplay',e.message));});
 app.whenReady().then(()=>{session.defaultSession.setPermissionRequestHandler((contents,permission,callback,details)=>{
  callback(contents===main?.webContents&&details.isMainFrame&&permission==='media'&&'mediaTypes' in details&&details.mediaTypes?.length===1&&details.mediaTypes[0]==='audio');
 });setupIPC();createWindow();});
 app.on('window-all-closed',()=>app.quit());
}
