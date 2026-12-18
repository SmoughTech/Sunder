/* Renders the studio card's chase to PNG frames and a list of footfall times. Usage: node tools/title-render.js <out-dir>
   then: ffmpeg -framerate 60 -i <out-dir>/f%04d.png -c:v libvpx-vp9 -b:v 0 -crf 26 -pix_fmt yuv420p -g 60 -an game/video/title.webm
   and paste steps.json into the steps list in client/head.html. */
const { chromium } = require('playwright'); const fs = require('fs'); const OUT = process.argv[2] || '/tmp/title-frames'; fs.mkdirSync(OUT, { recursive: true });
(async () => { const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  p.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 300)));
  await p.goto('file://' + require('path').resolve(__dirname, '../game/index.html')); await p.waitForTimeout(6000); await p.addScriptTag({ content: fs.readFileSync(require('path').join(__dirname, 'title-live.js'), 'utf8') + ';window.TitleCard=TitleCard;' });
  console.log(await p.evaluate(() => { try { renderWorld = function () { }; } catch (e) { } TitleCard.done = false; TitleCard.end = function () { }; window.__f = TitleCard.frame; TitleCard.frame = function () { }; TitleCard.start(true); window.__prev = TitleCard.chars.map(() => [1, 1]); window.__steps = []; return 'cast ' + TitleCard.chars.length + ' size ' + TitleCard.w + 'x' + TitleCard.h + ' span ' + TitleCard.span.toFixed(2); }));
  const FPS = 60, T0 = 1.0, N = Math.round((5.35 - T0) * FPS); const t00 = Date.now();
  for (let n = 0; n < N; n++) { const T = T0 + n / FPS;
    const url = await p.evaluate(([T, dt, n]) => { const C = TitleCard; G.time = T; window.__f.call(C, T, dt); C.chars.forEach((a, i) => { a.c.feet.forEach((ft, k) => { if (ft.t >= 1 && window.__prev[i][k] < 1 && Math.abs(a.c.pos.x) < C.span - 1.2 && a.c.vel.x > 1) window.__steps.push([+(n / 60).toFixed(3), i, +(a.c.pos.x / (C.span - 1.2)).toFixed(2)]); window.__prev[i][k] = ft.t; }); });
      const cv = document.createElement('canvas'); cv.width = C.w; cv.height = C.h; const x = cv.getContext('2d'); x.fillStyle = '#050403'; x.fillRect(0, 0, C.w, C.h); x.drawImage(dollRenderer.domElement, 0, 0, C.w, C.h); return cv.toDataURL('image/png'); }, [T, 1 / FPS, n]);
    fs.writeFileSync('' + OUT + '/f' + String(n).padStart(4, '0') + '.png', Buffer.from(url.split(',')[1], 'base64'));
    if (n % 5 === 0) console.log('frame', n, '/', N, Math.round((Date.now() - t00) / 1000) + 's'); }
  fs.writeFileSync('' + OUT + '/steps.json', await p.evaluate(() => JSON.stringify(window.__steps)));
  console.log('DONE'); await b.close(); })();
