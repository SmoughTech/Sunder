'use strict';
// An offline, isolated viewer. It has no access to the game's session or saves.
const {app, BrowserWindow, session, dialog, screen} = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const {fileURLToPath} = require('node:url');
const profile = path.resolve(__dirname, '../../work/wild/bestiary');
fs.mkdirSync(profile, {recursive:true});
app.setPath('userData', profile);
app.setPath('sessionData', profile);
app.setName('Sunder Bestiary');
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('no-first-run');
const files = [
  'index.html',
  '../../node_modules/three/build/three.min.js',
  '../Environment/Dread/forge.js',
  '../Environment/Dread/rig.js',
  '../Environment/Dread/bull.js',
  '../Environment/Dread/giant.js',
  '../Environment/Dread/warlord.js',
  '../Environment/Dread/treant.js',
  '../Environment/Dread/eye.js',
  '../Environment/Dread/crab.js',
  'camps.js',
  'view.js'
]
  .map(n => path.resolve(__dirname, n));
let win;
function open() {
  const missing = files.find(p => !fs.existsSync(p));
  if (missing) throw new Error('Missing local file\n' + missing);
  const ses = session.fromPartition('sunder-bestiary', {cache:false});
  ses.webRequest.onBeforeRequest((r, done)=>{
    let allowed = false;
    try {
      allowed = r.url.startsWith('file:') &&
        files.some(p => p.toLowerCase() === path.resolve(fileURLToPath(r.url)).toLowerCase());
    } catch {}
    done({cancel:!allowed});
  });
  ses.setPermissionRequestHandler((_contents, _permission, done)=>done(false));
  ses.setPermissionCheckHandler(()=>false);
  const {width, height} = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width:Math.min(1512, width), height:Math.min(936, height),
    minWidth:Math.min(895,width), minHeight:Math.min(592,height),
    title:'Sunder Bestiary', backgroundColor:'#0c131a', autoHideMenuBar:true,
    webPreferences:{session:ses, sandbox:true, contextIsolation:true, nodeIntegration:false,
      webSecurity:true, allowRunningInsecureContent:false, spellcheck:false, webviewTag:false}
  });
  win.removeMenu();
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate', event=>event.preventDefault());
  win.on('closed', ()=>{win=null});
  if(width<1300||height<800)win.maximize();
  return win.loadFile(files[0]);
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', ()=>{
    if (win) { if(win.isMinimized())win.restore(); win.show(); win.focus(); }
  });
  app.on('window-all-closed', ()=>app.quit());
  app.whenReady().then(open).catch(err=>{
    dialog.showErrorBox('Sunder Bestiary', err.message || String(err));
    app.quit();
  });
}
