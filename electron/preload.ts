import {contextBridge,ipcRenderer} from 'electron';
import type {DesktopAPI} from '../src/core/types';
const invoke=(channel:string,...args:unknown[])=>ipcRenderer.invoke(channel,...args);
const listen=(channel:string,callback:(value:any)=>void)=>{const listener=(_:unknown,value:unknown)=>callback(value);ipcRenderer.on(channel,listener);return()=>ipcRenderer.removeListener(channel,listener);};
const api:DesktopAPI={
 recentPreview:path=>invoke('recent:preview',path),
 checkWords:words=>invoke('spell:words',words),spellingMenu:word=>invoke('spell:menu',word),
 saveVersion:(id,t,xml)=>invoke('versions:save',id,t,xml),listVersions:(id)=>invoke('versions:list',id),readVersion:(id,n)=>invoke('versions:read',id,n),showVersions:()=>invoke('versions:folder'),
 editClipboard:(action:'cut'|'copy'|'paste')=>invoke('clipboard:edit',action),
 open:()=>invoke('file:open'),openPath:(p)=>invoke('file:open-path',p),save:(c,h,t,n)=>invoke('file:save',c,h,t,n),
 exportFile:(c,e,n)=>invoke('file:export',c,e,n),exportPdf:(h,n)=>invoke('print:pdf',h,n),print:(h)=>invoke('print:paper',h),
 recent:()=>invoke('recent:list'),recoveries:()=>invoke('recovery:list'),recover:(e)=>invoke('recovery:write',e),discardRecovery:(id)=>invoke('recovery:delete',id),licenses:()=>invoke('licenses:read'),
 onOpen:(cb)=>listen('file:opened',cb),onCommand:(cb)=>listen('command',cb)
};
contextBridge.exposeInMainWorld('desktop',api);
