'use strict';
/* The live server. It runs server.js with the expansion layers in Local/ applied (new races, Ascension, mine workings, roads),
   the same in-memory build the local dev launcher uses.

   WIPE: the first time this starts with a wipe id it has not seen, the existing world file (world, bases and every character)
   is moved aside to world.before-<id>.json and a new world is made. Bans are carried over. To wipe again, change WIPE. */
const fs = require('fs'), path = require('path');
const WIPE = '2026-12-ascension';
const save = process.env.SAVE || path.join(__dirname, 'data', 'world.json');
const dir = path.dirname(save), marker = path.join(dir, '.wipe-' + WIPE);
let bans = null;
fs.mkdirSync(dir, { recursive: true });
if (!fs.existsSync(marker)) {
  if (fs.existsSync(save)) {
    try { bans = JSON.parse(fs.readFileSync(save, 'utf8')).bans || null; } catch (e) { console.log('[sunder] could not read bans from the old world:', e.message); }
    const old = path.join(dir, 'world.before-' + WIPE + '.json');
    fs.renameSync(save, old); try { fs.unlinkSync(save + '.tmp'); } catch (e) { }
    console.log('[sunder] WIPE ' + WIPE + ': the old world and its characters were moved to ' + old + '. Starting a new world.');
  }
  fs.writeFileSync(marker, new Date().toISOString() + '\n');
}
const game = require('../Local/Races/server.cjs').load();
const srv = game.start({ port: +process.env.PORT || 7777, save });
if (bans && srv.world) { srv.world.bans = bans; console.log('[sunder] carried over ' + (Object.keys(bans.accts || {}).length + Object.keys(bans.ips || {}).length) + ' bans'); }
const quit = () => { console.log('[sunder] saving and shutting down'); srv.stop(); setTimeout(() => process.exit(0), 300); };
process.on('SIGINT', quit); process.on('SIGTERM', quit);
