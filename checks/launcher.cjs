'use strict';
// Run the actual launcher offline. The bridge records calls without opening a
// game, downloading a release, or changing the user's graphics preferences.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_EXE ? { executablePath:process.env.CHROME_EXE } : { channel:'chrome' }),
    args:['--disable-background-networking','--mute-audio']
  });
  try {
    const page = await browser.newPage({ offline:true, viewport:{width:980, height:580}, reducedMotion:'no-preference' });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.addInitScript(() => {
      window.calls = [];
      window.launcher = {
        getInfo:async () => ({ version:'1.2.3', status:{state:'latest'} }),
        getGraphics:async () => ({ choices:['d3d11','gl'], angle:'gl', screen:{w:2560,h:1440}, full:true }),
        setGraphics:value => calls.push(value),
        setDisplay:display => calls.push(display),
        play:opts => calls.push(opts),
        checkUpdates:() => calls.push('check'),
        installUpdate:() => calls.push('install'),
        onStatus:fn => { window.update = fn; }
      };
      window.frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../launcher/index.html')).href);
    const $ = selector => page.locator(selector);
    const settle = () => page.evaluate(() => frame());
    await $('#logoWord > g').first().waitFor();
    await settle();
    assert.equal(await $('#ver').textContent(), '1.2.3');
    assert.equal(await $('#gfxBackend').inputValue(), 'gl');
    const initial = await $('#notes li').count();
    assert.ok(initial > 0 && initial < 100);
    await page.evaluate(() => {
      window.firstNote = document.querySelector('#notes li');
      window.logoWrites = window.geometryReads = 0;
      const logo = document.getElementById('logo'), getMatrix = logo.getScreenCTM.bind(logo);
      logo.getScreenCTM = () => { geometryReads++; return getMatrix(); };
      new MutationObserver(entries => { logoWrites += entries.length; }).observe(logo,
        { attributes:true, subtree:true, childList:true });
    });
    const session = await page.context().newCDPSession(page);
    await session.send('Performance.enable');
    const layouts = async () => (await session.send('Performance.getMetrics')).metrics
      .find(m => m.name === 'LayoutCount').value;
    const before = await layouts();
    await page.waitForTimeout(250);
    await page.evaluate(() => {
      const hero = document.querySelector('.hero');
      for (let i = 0; i < 500; i++) hero.dispatchEvent(new PointerEvent('pointermove',
        { clientX:i, clientY:i % 2 ? 370 : 455, bubbles:true }));
      hero.dispatchEvent(new PointerEvent('pointerleave'));
    });
    await settle();
    assert.deepEqual(await page.evaluate(() => [logoWrites, geometryReads]), [0,0]);
    assert.ok((await layouts()) - before <= 2, 'Unexpected layout loop while idle or moving over controls');
    await session.detach();

    await $('#check').click();
    await page.evaluate(() => {
      const info = {version:'1.2.4',notes:'<p>Changes</p><li>Fix</li><img src=x>'};
      update({...info, state:'available'});
      update({state:'downloading',percent:42,transferred:42,total:100,bps:4});
      window.ready = () => update({...info,state:'ready'});
    });
    assert.equal(await $('#barFill').evaluate(el => el.style.width), '42%');
    await page.evaluate(() => ready());
    assert.match(await $('#notes pre').textContent(), /Changes\n.*Fix/);
    assert.equal(await $('#notes img').count(), 0);
    assert.equal(await $('#notes li').count(), initial);
    assert.equal(await page.evaluate(() => firstNote === document.querySelector('#notes li')), true);
    await $('#restart').click();
    await $('#join').click();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'paddr');
    await $('#paddr').fill('play.example.test');
    await $('#join').click();
    await $('#gameRes').selectOption('1920x1080');
    await $('#gameFull').uncheck();
    await $('#gfxBackend').selectOption('d3d11');
    assert.deepEqual(await page.evaluate(() => calls), ['check','install',{server:'ws://play.example.test:7777'},
      {full:true,res:'1920x1080'}, {full:false,res:'1920x1080'}, 'd3d11']);

    // Force the control rows to wrap. A fast stroke from outside either end
    // of the resized word must still hit all six letters, then clean up.
    await page.setViewportSize({width:820,height:504});
    await settle();
    await page.evaluate(() => {
      const hero = document.querySelector('.hero'), logo = document.querySelector('#logo');
      window.slash = (y, from = 0, to = 520) => {
        const rect = logo.getBoundingClientRect();
        hero.dispatchEvent(new PointerEvent('pointerleave'));
        for (const x of [from, (from + to)/2, to]) {
          hero.dispatchEvent(new PointerEvent('pointermove', {
            clientX:rect.left + rect.width*x/520, clientY:rect.top + rect.height*y/110, bubbles:true
          }));
        }
        return document.querySelectorAll('.fragment').length;
      };
    });
    const gap = await page.evaluate(() => document.querySelector('.fields').getBoundingClientRect().top
      - document.querySelector('#logo').getBoundingClientRect().bottom);
    assert.ok(gap >= 17);
    // All on the same frame. Reverse over the exact cut, shave a new strip
    // from the bases, then split the detached tops while they're in flight.
    const counts = await page.evaluate(() => [slash(55), slash(55,520,0), slash(70,520,0), slash(40)]);
    assert.deepEqual(counts, [6,6,12,18]);
    assert.equal(await $('#logoWord > g[clip-path]').count(), 6);
    assert.equal(await $('#logo clipPath').count(), 24);
    const strips = await page.evaluate(() => Array.from(document.querySelectorAll('.fragment'), layer => {
      const id = layer.querySelector('[clip-path]').getAttribute('clip-path').slice(5,-1);
      const ys = Array.from(document.getElementById(id).firstChild.points, p => Math.round(p.y));
      return [Math.min(...ys), Math.max(...ys)];
    }));
    assert.deepEqual(strips.slice(6,12), Array(6).fill([55,70]));
    assert.deepEqual(strips.slice(12), Array(6).fill([0,40]));

    // A recut during the fade must cancel just that letter's stale repair.
    await page.waitForFunction(() => document.querySelectorAll('#logoWord > g').length === 12);
    const recut = await page.evaluate(() => [slash(40), slash(79,0,88), document.querySelectorAll('#logoWord > g').length]);
    assert.deepEqual(recut, [0,1,11]);
    await page.waitForFunction(() => document.querySelectorAll('#logoWord > g').length === 6
      && !document.querySelector('.fragment'));
    assert.equal(await $('#logoWord > g[clip-path]').count(), 1);

    // Reach every release, keeping the original list and the update header.
    await page.evaluate(async () => {
      const panel = document.getElementById('notes');
      for (let i = 0; i < 80 && panel.lastElementChild.previousElementSibling.textContent !== 'v0.1.0'; i++) {
        panel.scrollTop = panel.scrollHeight;
        await frame();
      }
    });
    assert.equal(await $('#notes .v').last().textContent(), 'v0.1.0');
    assert.equal(await $('#notes pre').count(), 1);
    assert.equal(await page.evaluate(() => firstNote.isConnected), true);
    await page.waitForFunction(() => !document.querySelector('#logo clipPath, .fragment, #logoFx > *'), null, {timeout:8000});
    assert.equal(await $('#logoWord > g').count(), 6);
    await page.emulateMedia({ reducedMotion:'reduce' });
    await settle();
    assert.equal(await page.evaluate(() => slash(55)), 0);
    assert.ok(await page.evaluate(() => document.getAnimations().every(a => a.playState === 'paused')));
    await page.emulateMedia({ reducedMotion:'no-preference' });
    await settle();
    assert.ok(await page.evaluate(() => document.getAnimations().some(a => a.playState === 'running')));
    const visibility = hidden => page.evaluate(async hidden => {
      Object.defineProperty(document, 'hidden', { configurable:true, value:hidden });
      document.dispatchEvent(new Event('visibilitychange'));
      await frame();
      return document.getAnimations().every(a => a.playState === (hidden ? 'paused' : 'running'));
    }, hidden);
    assert.ok(await visibility(true));
    assert.equal(await page.evaluate(() => slash(55)), 0);
    assert.ok(await visibility(false));
    assert.deepEqual(errors, []);
    console.log('Launcher passed idle, pointer, update, join, graphics, resize, repeated cuts, moving fragments, mending, history and motion checks.');
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
