/* Renders the whole studio card (the words and the chase) to PNG frames, plus a list of footfall times.
   Usage: node tools/title-render.js <out-dir>     then tools/title-encode.sh <out-dir> makes game/video/title.webm with sound.
   The chase is the game's own characters (tools/title-live.js), stepped a frame at a time, so it is smooth however slow this machine is. */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const OUT = process.argv[2] || '/tmp/title-frames'; fs.mkdirSync(OUT, { recursive: true });
(async () => { const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 300)));
  await p.goto('file://' + path.resolve(__dirname, '../game/index.html')); await p.waitForTimeout(6000);
  await p.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'title-live.js'), 'utf8') + ';window.TitleCard=TitleCard;' });
  console.log(await p.evaluate(() => { try { renderWorld = function () { }; } catch (e) { } TitleCard.done = false; TitleCard.end = function () { }; window.__f = TitleCard.frame; TitleCard.frame = function () { }; TitleCard.start(true);
    const o = document.getElementById('kgCard'); o.style.background = '#000'; o.style.transition = 'none'; document.getElementById('kgText').style.transition = 'none'; document.getElementById('kgText').style.animation = 'none'; removeEventListener('keydown', TitleCard.skip, true);
    window.__prev = TitleCard.chars.map(() => [1, 1]); window.__steps = []; return 'cast ' + TitleCard.chars.length + ' strip ' + TitleCard.w + 'x' + TitleCard.h + ' span ' + TitleCard.span.toFixed(2); }));
  const FPS = 60, LEN = 6.3, CHASE0 = 0.7, N = Math.round(LEN * FPS); const t00 = Date.now();
  for (let n = 0; n < N; n++) { const t = n / FPS;
    await p.evaluate(([t, dt, CHASE0, LEN]) => { const C = TitleCard, T = 1.0 + Math.max(0, t - CHASE0), ease = x => x * x * (3 - 2 * x), fin = ease(Math.min(1, t / 1.5)), fout = 1 - ease(Math.min(1, Math.max(0, (t - (LEN - 0.75)) / 0.6)));
      document.getElementById('kgText').style.opacity = (fin * fout).toFixed(3); C.cv.style.opacity = fout.toFixed(3);
      if (t >= CHASE0) { G.time = T; window.__f.call(C, T, dt); C.chars.forEach((a, i) => { a.c.feet.forEach((ft, k) => { if (ft.t >= 1 && window.__prev[i][k] < 1 && Math.abs(a.c.pos.x) < C.span - 1.2 && a.c.vel.x > 1) window.__steps.push([+t.toFixed(3), i, +(a.c.pos.x / (C.span - 1.2)).toFixed(2)]); window.__prev[i][k] = ft.t; }); }); } }, [t, 1 / FPS, CHASE0, LEN]);
    await p.screenshot({ path: path.join(OUT, 'f' + String(n).padStart(4, '0') + '.png') });
    if (n % 30 === 0) console.log('frame', n, '/', N, Math.round((Date.now() - t00) / 1000) + 's'); }
  fs.writeFileSync(path.join(OUT, 'steps.json'), await p.evaluate(() => JSON.stringify(window.__steps)));
  console.log('DONE'); await b.close(); })();
