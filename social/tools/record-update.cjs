// Update video: records the address, 2-of-3 signature and reused-nonce puzzles being solved by hand, the phishing message and the vault.
//   node social/tools/record-update.cjs <framesDir> [baseUrl]
// Then: node social/tools/cut-update.cjs <framesDir> social/update-20s.mp4
// 960x540 at 2x = 1920x1080 with every game pixel exactly 4 screen pixels (k = 2 in src/pixel.js).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const dir = process.argv[2]; const BASE = (process.argv[3] || 'http://127.0.0.1:5840').replace(/\/$/, '');
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => {
      const c = document.createElement('div'); c.id = 'democursor';
      c.style.cssText = 'position:fixed;left:-40px;top:-40px;width:14px;height:20px;z-index:99999;pointer-events:none;background:#efe6c0;clip-path:polygon(0 0,0 100%,28% 76%,48% 100%,66% 92%,46% 68%,86% 68%);filter:drop-shadow(1px 1px 0 #000) drop-shadow(-1px 0 0 #000) drop-shadow(0 -1px 0 #000)';
      document.body.appendChild(c);
      addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
    });
  });
  const page = await ctx.newPage(); const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await page.goto(BASE + '/index.html?phish=off', { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  await page.waitForTimeout(2500);
  const G = (expr) => page.evaluate(`(() => { const g = window.__game; return ${expr}; })()`);
  const wait = (ms) => page.waitForTimeout(ms);

  // ---- frames ----
  const cdp = await ctx.newCDPSession(page); const frames = []; let lastTs = 0, n = 0;
  cdp.on('Page.screencastFrame', (f) => {
    const name = String(n++).padStart(6, '0') + '.jpg'; fs.writeFileSync(path.join(dir, name), Buffer.from(f.data, 'base64'));
    lastTs = f.metadata.timestamp; frames.push([name, lastTs]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  await wait(600);
  const shots = []; let open = null;
  const begin = (name) => { open = { name, t0: lastTs }; }; const end = () => { open.t1 = lastTs; shots.push(open); open = null; };

  // ---- hands ----
  let mx = 760, my = 470;
  const glide = async (x, y, ms = 420) => { const steps = Math.max(4, Math.round(ms / 33)); const x0 = mx, y0 = my;
    for (let i = 1; i <= steps; i++) { const t = i / steps, e = t * t * (3 - 2 * t); mx = x0 + (x - x0) * e; my = y0 + (y - y0) * e; await page.mouse.move(mx, my); await wait(30); } };
  const point = async (sel, ms) => { const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded(); await wait(120); const b = await el.boundingBox(); await glide(b.x + b.width * 0.5, b.y + b.height * 0.55, ms); };
  const click = async (sel, ms) => { await point(sel, ms); await wait(140); await page.mouse.down(); await wait(70); await page.mouse.up(); };
  const key = (k) => page.keyboard.press(k);
  const closeTalk = async () => { for (let i = 0; i < 14 && (await G("g.ui.modal === 'dialog'")); i++) { await key('KeyE'); await wait(240); } };
  const at = async (id) => { await G(`(() => { const t = g.W.terminals.find((t) => t.id === ${id}); g.tp(t.use.x, t.use.z); })()`); await wait(500); };
  const quiet = async (id) => { await at(id); await key('KeyE'); await wait(500); await G('g.solve()'); await wait(900);
    for (let i = 0; i < 6 && (await G("g.ui.modal === 'panel'")); i++) { const b = page.locator('#panel #take').first(); if (await b.count()) await b.click({ force: true }); await wait(350); } };
  const pos = () => G('[g.player.g.position.x, g.player.g.position.z]');

  const kinds = await page.evaluate(async () => { const a = await import('/src/puzzles2.js'); const b = await import('/src/puzzles.js');
    return { addr: a.addrCase(10).list.map((x) => x.kind), forged: a.multisigCase(9).rows.map((r) => !!r.forged), reuse: b.nonceCase(8).reuse }; });
  console.log('cases', JSON.stringify(kinds));

  // ---- shot A: the title ----
  await page.mouse.move(mx, my); begin('title'); await wait(1900);
  const sb = await page.locator('#go').first().boundingBox().catch(() => null);
  if (sb) await glide(sb.x + sb.width / 2, sb.y + sb.height / 2, 450); else await glide(480, 440, 450);
  await wait(150); await page.mouse.down(); await wait(70); await page.mouse.up(); await wait(450); end();
  await closeTalk(); await page.mouse.move(-30, -30); mx = 900; my = 500;

  // ---- off camera: one share already in hand ----
  await quiet(1); console.log('after quiet solve: shares', await G('g.humanShares.length'));

  // ---- shot B: the bad address. Check a typo, pay the look-alike (refused), pay June. ----
  const typoI = kinds.addr.indexOf('typo'), lookI = kinds.addr.indexOf('look'), goodI = kinds.addr.indexOf('good');
  await at(10); await key('KeyE'); await wait(60); begin('addr'); await wait(1200);
  await click(`#al .aud >> nth=${typoI} >> [data-do="check"]`, 460); await wait(1100);
  await click(`#al .aud >> nth=${lookI} >> [data-do="pay"]`, 460); await wait(1300);
  await click(`#al .aud >> nth=${goodI} >> [data-do="pay"]`, 460); await wait(1300);
  await click('#panel #take', 420); await wait(800); end(); console.log('after addr: shares', await G('g.humanShares.length'), 'modal', await G('g.ui.modal'));
  await page.mouse.move(-30, -30); mx = 880; my = 120;

  // ---- shot C: two of three. Verify all three, use the two real ones, turn the lock. ----
  await at(9); await key('KeyE'); await wait(60); begin('multisig'); await wait(1100);
  for (let i = 0; i < 3; i++) { await click(`#ml .aud >> nth=${i} >> [data-do="check"]`, 380); await wait(650); }
  for (let i = 0; i < 3; i++) if (!kinds.forged[i]) { await click(`#ml .aud >> nth=${i} >> [data-do="use"]`, 380); await wait(300); }
  await click('#mg', 420); await wait(1300);
  await click('#panel #take', 420); await wait(800); end(); console.log('after multisig: shares', await G('g.humanShares.length'), 'modal', await G('g.ui.modal'));
  await page.mouse.move(-30, -30); mx = 880; my = 120;

  // ---- shot D: reused nonce. Pick the matching pair, recover the key step by step. ----
  await at(8); await key('KeyE'); await wait(60); begin('nonce'); await wait(1200);
  for (const i of kinds.reuse) { await click(`#ns .pick >> nth=${i}`, 420); await wait(350); }
  await wait(700);
  for (let s = 0; s < 3; s++) { await click('#ng', 360); await wait(800); }
  await wait(600); await click('#panel #take', 420); await wait(800); end(); console.log('after nonce: shares', await G('g.humanShares.length'), 'modal', await G('g.ui.modal'));
  await page.mouse.move(-30, -30); mx = 880; my = 120;

  // ---- shot E: the phishing message ----
  await wait(400); await G('g.phish()'); await wait(80); begin('phish'); await wait(1900);
  await click('#phn', 520); await wait(1700); end(); await closeTalk(); console.log('after phish: shares', await G('g.humanShares.length'), 'modal', await G('g.ui.modal'));
  if (await page.locator('#phc').count()) await page.locator('#phc').click({ force: true }); await wait(300); await page.mouse.move(-30, -30);

  // ---- off camera: make sure four shares are in hand ----
  for (const id of [5, 3, 7, 6]) { if ((await G('g.humanShares.length')) >= 4) break; await quiet(id); console.log('quiet', id, 'shares', await G('g.humanShares.length')); }

  // ---- shot F: rebuild the key, open the vault ----
  await G('g.tp(g.W.vault.use.x, g.W.vault.use.z)'); await wait(700); mx = 860; my = 140; await key('KeyE'); await wait(60); begin('vault'); await wait(1000);
  await click('#vr', 450); await wait(1500); await click('#vopen', 420); await wait(2200); end();
  await wait(1700); begin('win'); await wait(2600); end();
  await cdp.send('Page.stopScreencast'); await wait(300);
  fs.writeFileSync(path.join(dir, 'frames.json'), JSON.stringify({ frames, shots }));
  console.log(frames.length, 'frames;', shots.map((s) => `${s.name} ${(s.t1 - s.t0).toFixed(2)}s`).join(', '), '; errors', errs.length, errs.slice(0, 3).join(' | '));
  await browser.close();
})();
