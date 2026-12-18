'use strict';
const { app, dialog, ipcMain, session } = require('electron');
const { fork } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

module.exports = function startLocal(data, port) {
  const profile = path.join(data, 'Profile');
  fs.mkdirSync(profile, {recursive: true});
  app.setPath('userData', profile);
  app.setPath('sessionData', profile);
  app.commandLine.appendSwitch('no-proxy-server');
  app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND, EXCLUDE 127.0.0.1');
  app.commandLine.appendSwitch('disable-background-networking');
  app.commandLine.appendSwitch('disable-component-update');
  const endpoint = 'ws://127.0.0.1:' + port;
  const launcher = pathToFileURL(path.resolve(__dirname, '../launcher/index.html')).href;
  const playable = pathToFileURL(path.resolve(__dirname, '../game/index.html')).href;
  const models = require('./HD/index.cjs');
  let host, menu, survey, ready = false, quitting = false, failure = '';

  function updateMenu() {
    if (!menu || menu.isDestroyed()) return;
    const prompt = ready ? 'Your local world is ready. Click Join to play.' : 'Starting your local world...';
    menu.executeJavaScript(`{
      const field = document.getElementById('paddr');
      field.value = ${JSON.stringify(endpoint)};
      field.readOnly = true;
      document.getElementById('join').disabled = ${!ready};
      document.getElementById('hostinfo').textContent = ${JSON.stringify(prompt)};
      document.getElementById('check').style.display = 'none';
    }`).catch(() => {});
  }
  function startHost() {
    host = fork(path.join(__dirname, 'host.cjs'), [data, String(port)], {
      execPath: process.execPath,
      execArgv: ['--preserve-symlinks', '--preserve-symlinks-main'],
      env: {...process.env, ELECTRON_RUN_AS_NODE: '1', NODE_OPTIONS: '', NODE_PATH: ''},
      windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc']
    });
    host.on('message', message => {
      if (message.error) failure = message.error;
      if (message.ready) { survey = message.survey; ready = true; updateMenu(); }
    });
    host.on('error', err => { failure = err.message; });
    host.once('close', code => {
      host = null;
      ready = false;
      if (!quitting || code !== 0) {
        dialog.showErrorBox('Sunder Local', failure || 'Local server stopped unexpectedly. Check ' + path.join(data, 'server.log'));
      }
      app.quit();
    });
  }
  app.on('will-quit', event => {
    if (!host) return;
    event.preventDefault();
    if (quitting) return;
    quitting = true;
    if (host.connected) host.send('stop');
  });
  app.once('ready', () => {
    // Local files and exactly this world's two WebSockets, including the s2 query.
    session.defaultSession.webRequest.onBeforeRequest((req, done) => {
      let allow = false;
      try {
        const url = new URL(req.url);
        allow = ['file:', 'blob:', 'data:', 'about:', 'devtools:'].includes(url.protocol)
          || (ready && url.origin === endpoint && url.protocol === 'ws:');
      } catch {}
      done({cancel: !allow});
    });
  });
  app.on('browser-window-created', (_, win) => {
    if (!host) startHost();
    const wc = win.webContents;
    wc.setWindowOpenHandler(() => ({action: 'deny'}));
    wc.on('will-navigate', (event, url) => { if (!url.startsWith('file:')) event.preventDefault(); });
    wc.on('did-finish-load', () => {
      if (wc.getURL() === launcher) {
        menu = wc;
        wc.executeJavaScript(models.launcher).catch(err => console.warn('Character options', err.message));
        updateMenu();
      } else if (wc.getURL().split('?')[0] === playable) {
        wc.executeJavaScript("document.getElementById('cServer').readOnly = true").catch(() => {});
        models.install(wc, menu).catch(err => console.warn('Character models', err.message));
        try {
          wc.executeJavaScript(require('./Environment/index.cjs').build(survey))
            .catch(err => console.warn('Local environment', err.message));
        } catch (err) { console.warn('Local environment', err.message); }
        try {
          wc.executeJavaScript(require('./Lighting/index.cjs').build())
            .catch(err => console.warn('Local lighting', err.message));
        } catch (err) { console.warn('Local lighting', err.message); }
        try {
          wc.executeJavaScript(require('./Depth/index.cjs').build())
            .catch(err => console.warn('Mine workings', err.message));
        } catch (err) { console.warn('Mine workings', err.message); }
      }
    });
  });
  // Keep Sunder's native launcher, preload bridge, game windows and controls.
  // In unpackaged mode Sunder skips its updater.
  if (app.isPackaged) throw new Error('Use the local development launcher.');
  require('../main.js');
  for (const channel of ['open-external', 'check-updates', 'install-update']) ipcMain.removeAllListeners(channel);
};
