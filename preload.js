// Safe bridge between the launcher page and the desktop shell.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('launcher', {
  getInfo: () => ipcRenderer.invoke('get-info'),
  onStatus: cb => ipcRenderer.on('update-status', (_e, s) => cb(s)),
  play: q => ipcRenderer.send('play', q),
  host: opts => ipcRenderer.invoke('host', opts),
  checkUpdates: () => ipcRenderer.send('check-updates'),
  installUpdate: () => ipcRenderer.send('install-update'),
  openExternal: url => ipcRenderer.send('open-external', url),
  quit: () => ipcRenderer.send('quit')
});

// The game window uses this for the Esc menu: window size and leaving the server.
contextBridge.exposeInMainWorld('sunderShell', {
  setResolution: (w, h, full) => ipcRenderer.send('game-res', { w, h, full }),
  leave: () => ipcRenderer.send('game-leave')
});
