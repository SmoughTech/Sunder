'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('deepFiles', {
  open:()=>ipcRenderer.invoke('mine:open'),
  write:state=>ipcRenderer.invoke('mine:write',state),
  fresh:state=>ipcRenderer.invoke('mine:fresh',state),
  quit:()=>ipcRenderer.send('mine:quit'),
  onClose:fn=>ipcRenderer.once('mine:closing',()=>fn())
});
