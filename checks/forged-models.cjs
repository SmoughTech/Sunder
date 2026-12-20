'use strict';
// Check the packaged model factories, including loose parts and unusual grips.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_EXE ? { executablePath: process.env.CHROME_EXE } : { channel: 'chrome' }),
    args: ['--disable-background-networking', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ offline: true });
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.join(__dirname, '../game/index.html')).href);
    const counts = await page.evaluate(() => {
      const weapons = new Set(), heads = new Set(), grips = new Set();
      const totals = { weapons: 0, heads: 0, grips: 0 };
      const near = (a,b) => Math.abs(a-b) < .006;
      for (const [id,item] of Object.entries(SH.ITEMS)) {
        const assembly = item.assembly?.kind === 'weapon' && item.assembly;
        if (!item.head && !item.handle && !assembly) continue;
        const head = assembly ? SH.ITEMS[assembly.head].head : item.head;
        const handle = assembly ? SH.ITEMS[assembly.handle].handle : item.handle;
        const grip = SH.HANDLES[handle];
        const obj = buildItemModel(id), meta = obj.userData;
        const box = new THREE.Box3().setFromObject(obj);
        const check = (ok,what) => { if (!ok) throw Error(id + ' ' + what); };
        check(box.getSize(new V3()).toArray().every(n => n > 0 && Number.isFinite(n)), 'bad dimensions');
        check(meta.head === head && meta.handle === handle, 'wrong combination');
        if (head) {
          check(meta.metal === item.metal, 'wrong metal');
          check(near(box.max.y, (grip?.socket || 0) + SH.HEADS[head].length), 'tip misplaced');
        }
        if (handle) {
          check(near(box.min.y, grip.socket - grip.length), 'pommel misplaced');
          check(!!grip.twoH === Number.isFinite(meta.leftHand), 'support hand');
          for (const y of [meta.rightHand, ...(grip.twoH ? [meta.leftHand] : [])])
            check(y > box.min.y && y < grip.socket, 'hand outside grip');
        }
        if (assembly) {
          check(!!ITEMS[id].twoH === !!grip.twoH && meta.shape === item.base, 'combat profile');
          weapons.add(assembly.head + '/' + assembly.handle);
        } else if (head) heads.add(id);
        else grips.add(id);
        obj.traverse(o => o.geometry?.dispose());
      }
      totals.weapons = weapons.size; totals.heads = heads.size; totals.grips = grips.size;
      if (heads.size !== Object.keys(SH.METALS).length * Object.keys(SH.HEADS).length ||
          grips.size !== Object.keys(SH.HANDLES).length) throw Error('Incomplete component catalog');
      const samples = ['steel_head_greatsword','handle_axe_2h','steel_head_greatsword_axe_2h',
        'steel_head_spear_hilt_1h','steel_greatsword'];
      const icons = samples.map(id => makeIcon(id));
      if (new Set(icons).size !== samples.length || icons.some(i => !i.startsWith('data:image/png')))
        throw Error('Missing or duplicated weapon icon');
      return totals;
    });
    assert.equal(counts.grips, 7);
    assert.equal(counts.weapons, counts.heads * counts.grips);
    console.log('Forged models, grips and icons passed', counts);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
