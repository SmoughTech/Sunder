// Sunder — desktop shell: launcher window, auto-updater, game window.
const { app, BrowserWindow, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const { autoUpdater } = require('electron-updater');

// Graphics backend. On Windows the default (Direct3D 11) compiles the game's shaders very slowly on some PCs, which shows up
// as multi-second freezes the first time anything new is drawn. OpenGL uses the graphics driver's own compiler instead. The
// choice is made on the launcher and kept in graphics.json; it has to be applied here, before the app is ready.
const fs = require('fs');
const GFX_FILE = () => path.join(app.getPath('userData'), 'graphics.json');
const GFX_OK = ['d3d11', 'gl'];
function readAll() { try { const o = JSON.parse(fs.readFileSync(GFX_FILE(), 'utf8')); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
function writeAll(patch) { const o = Object.assign(readAll(), patch); try { fs.mkdirSync(path.dirname(GFX_FILE()), { recursive: true }); fs.writeFileSync(GFX_FILE(), JSON.stringify(o)); return true; } catch (e) { return false; } }
function readGfx() { const v = readAll().angle; return GFX_OK.includes(v) ? v : 'd3d11'; }
// How the game window opens: fullscreen unless the launcher's box is unticked, at the resolution picked there ('native' = the screen's own).
function readDisplay() { const o = readAll(); return { full: o.full !== false, res: /^\d+x\d+$/.test(o.res || '') ? o.res : 'native' }; }
const GFX = process.platform === 'win32' ? readGfx() : 'default';
if (GFX === 'gl') app.commandLine.appendSwitch('use-angle', 'gl');
ipcMain.handle('get-graphics', () => { const { screen } = require('electron'), D = screen.getPrimaryDisplay(), sf = D.scaleFactor || 1; return Object.assign({ angle: GFX, choices: process.platform === 'win32' ? GFX_OK : [], screen: { w: Math.round(D.size.width * sf), h: Math.round(D.size.height * sf) } }, readDisplay()); });
ipcMain.on('set-display', (_e, v) => { if (!v) return; writeAll({ full: v.full !== false, res: /^\d+x\d+$/.test(v.res || '') ? v.res : 'native' }); });
ipcMain.on('set-graphics', (_e, v) => { if (!GFX_OK.includes(v) || v === GFX) return; if (!writeAll({ angle: v })) return; app.relaunch(); app.exit(0); });

// Let the game's synthesized audio start without an extra click.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let launcherWin = null;
let gameWin = null;
let lastStatus = { state: 'idle' };
let updateReady = false;

function sendStatus(status) {
  lastStatus = status;
  if (launcherWin && !launcherWin.isDestroyed()) launcherWin.webContents.send('update-status', status);
}

function notesToText(notes) {
  if (!notes) return '';
  if (Array.isArray(notes)) return notes.map(n => `v${n.version}\n${n.note || ''}`).join('\n\n');
  return String(notes);
}

function createLauncher() {
  launcherWin = new BrowserWindow({
    width: 980, height: 620, minWidth: 820, minHeight: 540,
    backgroundColor: '#14110d', show: false, autoHideMenuBar: true, title: 'Sunder',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  launcherWin.loadFile(path.join(__dirname, 'launcher', 'index.html'));
  launcherWin.once('ready-to-show', () => launcherWin.show());
  launcherWin.on('closed', () => { launcherWin = null; if (!gameWin) app.quit(); });
}

function createGame(query) {
  if (gameWin) { gameWin.focus(); return; }
  const DSP = readDisplay(), PD = require('electron').screen.getPrimaryDisplay(), SF = PD.scaleFactor || 1; let ww = 1600, wh = 900;
  if (DSP.res !== 'native') { const [rw, rh] = DSP.res.split('x').map(Number); ww = Math.max(960, Math.min(PD.workAreaSize.width, Math.round(rw / SF))); wh = Math.max(600, Math.min(PD.workAreaSize.height, Math.round(rh / SF))); }
  query = Object.assign({}, query, { full: DSP.full ? '1' : '0', res: DSP.res });
  gameWin = new BrowserWindow({
    width: ww, height: wh, minWidth: 960, minHeight: 600, fullscreen: DSP.full, useContentSize: true,
    backgroundColor: '#000000', autoHideMenuBar: true, title: 'Sunder',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, preload: path.join(__dirname, 'preload.js') }
  });
  // the studio card plays first, on a page of its own, and then hands over to the game with the same query
  gameWin.loadFile(path.join(__dirname, 'game', 'intro.html'), { query: query || {} });
  // F11 toggles fullscreen; Ctrl+Shift+I opens devtools for debugging.
  gameWin.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { gameWin.setFullScreen(!gameWin.isFullScreen()); e.preventDefault(); }
    if (input.control && input.shift && input.key.toLowerCase() === 'i') gameWin.webContents.toggleDevTools();
  });
  gameWin.on('closed', () => {
    gameWin = null;
    if (launcherWin) launcherWin.show(); else app.quit();
  });
  if (launcherWin) launcherWin.hide();
}

function setupUpdater() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => sendStatus({ state: 'checking' }));
  autoUpdater.on('update-available', info => sendStatus({ state: 'available', version: info.version, notes: notesToText(info.releaseNotes) }));
  autoUpdater.on('update-not-available', () => sendStatus({ state: 'latest', version: app.getVersion() }));
  autoUpdater.on('download-progress', p => sendStatus({ state: 'downloading', percent: p.percent, bps: p.bytesPerSecond, transferred: p.transferred, total: p.total }));
  autoUpdater.on('update-downloaded', info => { updateReady = true; sendStatus({ state: 'ready', version: info.version, notes: notesToText(info.releaseNotes) }); });
  autoUpdater.on('error', err => sendStatus({ state: 'error', message: (err && err.message) ? err.message.split('\n')[0] : String(err) }));

  if (!app.isPackaged) { sendStatus({ state: 'dev', version: app.getVersion() }); return; }
  autoUpdater.checkForUpdates().catch(err => sendStatus({ state: 'error', message: String(err.message || err) }));
}

ipcMain.handle('get-info', () => ({ version: app.getVersion(), status: lastStatus, packaged: app.isPackaged }));
ipcMain.on('play', (e, q) => createGame({ server: String((q && q.server) || ''), launch: '1' }));
ipcMain.on('check-updates', () => { if (app.isPackaged) autoUpdater.checkForUpdates().catch(() => {}); });
ipcMain.on('install-update', () => { if (updateReady) autoUpdater.quitAndInstall(false, true); });
ipcMain.on('open-external', (e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
ipcMain.on('quit', () => app.quit());
ipcMain.on('game-res', (e, o) => {
  if (!gameWin || !o) return;
  if (o.full) { gameWin.setFullScreen(true); return; }
  const w = Math.max(960, Math.min(7680, o.w | 0)), h = Math.max(600, Math.min(4320, o.h | 0));
  if (gameWin.isFullScreen()) gameWin.setFullScreen(false);
  gameWin.setContentSize(w, h); gameWin.center();
});
ipcMain.on('game-leave', () => { if (gameWin) gameWin.close(); });

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else {
  app.on('second-instance', () => { const w = gameWin || launcherWin; if (w) { if (w.isMinimized()) w.restore(); w.show(); w.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    createLauncher();
    launcherWin.webContents.once('did-finish-load', () => setupUpdater());
  });
  app.on('window-all-closed', () => app.quit());
}
