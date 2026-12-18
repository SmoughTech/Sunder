// Safe bridge between the launcher page and the desktop shell.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('launcher', {
  getInfo: () => ipcRenderer.invoke('get-info'),
  onStatus: cb => ipcRenderer.on('update-status', (_e, s) => cb(s)),
  play: q => ipcRenderer.send('play', q),
  checkUpdates: () => ipcRenderer.send('check-updates'),
  installUpdate: () => ipcRenderer.send('install-update'),
  openExternal: url => ipcRenderer.send('open-external', url),
  quit: () => ipcRenderer.send('quit'),
  getGraphics: () => ipcRenderer.invoke('get-graphics'),
  setGraphics: v => ipcRenderer.send('set-graphics', v),
  setDisplay: v => ipcRenderer.send('set-display', v)
});

// The game window uses this for the Esc menu: window size and leaving the server.
contextBridge.exposeInMainWorld('sunderShell', {
  setResolution: (w, h, full) => ipcRenderer.send('game-res', { w, h, full }),
  leave: () => ipcRenderer.send('game-leave')
});
