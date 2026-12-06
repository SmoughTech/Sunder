// Safe bridge between the launcher page and the desktop shell.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('launcher', {
  getInfo: () => ipcRenderer.invoke('get-info'),
  onStatus: cb => ipcRenderer.on('update-status', (_e, s) => cb(s)),
  play: () => ipcRenderer.send('play'),
  checkUpdates: () => ipcRenderer.send('check-updates'),
  installUpdate: () => ipcRenderer.send('install-update'),
  openExternal: url => ipcRenderer.send('open-external', url),
  quit: () => ipcRenderer.send('quit')
});
