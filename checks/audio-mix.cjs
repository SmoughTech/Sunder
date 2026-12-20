'use strict';
// Play the real Ogg files through the packaged client. Keep the test browser
// muted while checking playback clocks, fades and the settings controls.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_EXE ? { executablePath:process.env.CHROME_EXE } : { channel:'chrome' }),
    args:['--mute-audio', '--disable-background-networking', '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
  });
  try {
    const page = await browser.newPage({ offline:true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.join(__dirname, '../game/index.html')).href);
    await page.evaluate(() => {
      window.check = (ok, what) => { if (!ok) throw Error(what); };
      check($('sMusic').previousElementSibling.textContent === 'Music' &&
        $('sAmb').previousElementSibling.textContent === 'Surroundings', 'slider labels');
      const defaults = { ...Settings.d }, old = { av:3, music:2, amb:8, master:80, fx:50, steps:35 };
      check(+$('sMusic').value === defaults.music && defaults.music > 2, 'new installation volume');
      for (const [changes, expected] of [[{},defaults.music], [{ music:0 },0], [{ music:45 },45],
        [{ amb:20 },2], [{ av:4 },2]]) {
        Object.assign(Settings.d, defaults);
        localStorage.setItem('sunder.settings', JSON.stringify({ ...old, ...changes }));
        Settings.load();
        const saved = JSON.parse(localStorage.getItem('sunder.settings'));
        check(saved.av === 4 && saved.music === expected && SFX.vols.music === expected / 100,
          'saved volume ' + JSON.stringify(changes));
      }
      Object.assign(Settings.d, defaults); Settings.apply();
      check(Music.pools.explore.join() === 'mus_explore1,mus_explore2,mus_explore4', 'water in exploration pool');
      Net.myId = 1; Net.you = { hp:100 };
      Net.chars.set(1, { c:{ pos:new V3(0,0,SH.HALF+100) } });
      G.night = 0;
      // Sea in the south, a freshwater strip in the north, dry land between.
      SH.waterDepth = (x,z) => z > SH.HALF || z < -100 ? 2 : 0;
      SFX.init(); Music.step(4); Amb.step(4);
      check(Music.ctx === 'explore' && Music.cur && Amb.water?.name === 'amb_ocean', 'sea playback');
    });
    const wait = { polling:50, timeout:10000 };
    await page.waitForFunction(() => [Music.cur, Amb.water].every(e =>
      e.el.currentTime > 0 && !e.el.paused && !e.el.error && e.el.volume > 0), null, wait);
    await page.evaluate(() => {
      const slide = (id,value) => {
        $(id).value = value;
        $(id).dispatchEvent(new Event('input'));
        Music.step(.01); Amb.step(.01);
      };
      const waves = Amb.water.el, song = Music.cur.el;
      const oceanLevel = waves.volume;
      slide('sMusic', 0);
      check(!song.volume && waves.volume === oceanLevel, 'muting music changed waves');
      slide('sMusic', 100);
      check(song.volume === .8 && waves.volume === oceanLevel, 'full music changed waves');
      slide('sAmb', 0);
      check(!waves.volume && !Amb.base.el.volume && song.volume === .8, 'muting surroundings changed music');
      slide('sAmb', 100);
      check(waves.volume > oceanLevel && song.volume === .8, 'louder waves changed music');
      slide('sMaster', 0);
      check(!waves.volume && !song.volume, 'master mute');
      slide('sMaster', 80);
      me().pos.z = -150; Amb.step(.6);
      check(Amb.water.name === 'amb_stream' && waves.volume > 0, 'coast to river crossfade');
      slide('sAmb', 0);
      check(!waves.volume && !Amb.water.el.volume && song.volume === .8, 'fading ocean ignored surroundings');
      Amb.step(4); check(waves.paused && !Amb.old.length, 'surf kept playing');
      me().pos.z = 120; Amb.step(4);
      check(!Amb.water && !Amb.old.length, 'water inland');
      song.currentTime = song.duration - .15;
    });
    await page.waitForFunction(() => Music.cur.el.ended, null, wait);
    await page.evaluate(() => {
      const previous = Music.cur.name;
      Music.step(.05);
      check(!Music.cur && Music.gapUntil - performance.now()/1000 <= 8, 'long silence after a song');
      Music.gapUntil = 0; Music.step(4);
      check(Music.cur && Music.cur.name !== previous, 'failed to advance soundtrack');
    });
    assert.deepEqual(errors, []);
    console.log('Music defaults and migration, real playback, independent sliders, shore fades and song rotation passed.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
