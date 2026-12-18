'use strict';
// Run the repository's server on its own event loop using Electron's Node runtime.
const fs = require('node:fs');
const path = require('node:path');
const server = require('./Races/server.cjs').load();
const [data, arg] = process.argv.slice(2);
const port = Number(arg);
const save = path.join(data, 'world.json');
const logPath = path.join(data, 'server.log');
const log = (...args) => fs.appendFileSync(logPath, new Date().toISOString() + ' ' +
  args.join(' ').replace('[object Object]', String(port)) + '\n');
let ready = false;
let closing = false;
let saveFailed = false;

function shutdown() {
  if (closing) return;
  closing = true;
  if (ready) {
    saveFailed = false;
    game.stop();
    log(saveFailed ? 'Could not save on shutdown.' : 'World saved. Server stopped.');
  }
  process.exit(saveFailed ? 1 : 0);
}
function fail(message) {
  closing = true;
  log(message);
  if (process.connected) process.send({error: message}, () => process.exit(1));
  else process.exit(1);
}
// ws can re-emit a listen failure before the HTTP server's error callback.
function fatal(err) {
  fail(err.code === 'EADDRINUSE'
    ? 'Local port ' + port + ' is already in use. No other server was joined.'
    : err.message || String(err));
}
process.once('uncaughtException', fatal);
process.on('disconnect', shutdown);
process.on('message', m => { if (m === 'stop') shutdown(); });
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

const existing = fs.existsSync(save);
// Snapshot the pre-expansion local world once, before accepting new ids.
// Never overwrite a previous snapshot or touch another host's data.
if (existing) for (const name of ['world.before-ascension.json','world.before-new-races.json', 'world.before-workings.json']) {
  const backup = path.join(data, name);
  try { fs.copyFileSync(save, backup, fs.constants.COPYFILE_EXCL); }
  catch (err) { if (err.code !== 'EEXIST') throw new Error('Could not back up the existing local world. ' + err.message); }
}
let loaded = false;
const game = server.start({
  name: 'Sunder Local',
  // server.start passes this object directly to http.Server.listen().
  port: {host: '127.0.0.1', port, exclusive: true},
  save,
  log(...args) {
    if (String(args[0]).startsWith('loaded world from ')) loaded = true;
    if (String(args[0]).startsWith('save failed')) saveFailed = true;
    log(...args);
  },
  onError: fatal,
  onListening() {
    if (existing && !loaded) return fail('Could not load world.json. The existing save was left intact.');
    if (!existing) {
      game.save();
      if (saveFailed || !fs.existsSync(save)) return fail('Unable to write the new world to ' + save);
    }
    ready = true;
    if (!process.connected) return shutdown();
    // Reuse the same survey in the desktop window. No changes to save data
    // or to the multiplayer protocol; this is the launcher's private IPC.
    const S = require('./Races/server.cjs').shared();
    process.send({ready: true, survey: {seed:S.terrain()?.seed, roads:S.trails.routes()}});
  }
});
