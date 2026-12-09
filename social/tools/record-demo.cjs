// Records real gameplay with no window on screen, as numbered frames + times, in five marked shots.
//   node social/tools/record-demo.cjs <framesDir> [baseUrl]
// Then: node social/tools/cut-demo.cjs <framesDir> social/demo-20s.mp4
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

  // ---- shot A: the title ----
  await page.mouse.move(mx, my); begin('title'); await wait(1900);
  const sb = await page.locator('#go').first().boundingBox().catch(() => null);
  if (sb) await glide(sb.x + sb.width / 2, sb.y + sb.height / 2, 450); else await glide(480, 440, 450);
  await wait(150); await page.mouse.down(); await wait(70); await page.mouse.up(); await wait(450); end();
  await closeTalk(); await page.mouse.move(-30, -30); mx = 900; my = 500;

  // ---- off camera: two shares already in hand ----
  await quiet(1); await quiet(5); console.log('after two quiet solves: shares', await G('g.humanShares.length'));

  // ---- shot B: a walk to an unclaimed terminal. Try the eight directions and keep the one that arrives.
  const T = 3000; const tgt = await G('(() => { const t = g.W.terminals.find((t) => t.id === 2); return [t.use.x, t.use.z]; })()');
  const combos = [['w'], ['d'], ['s'], ['a'], ['w', 'd'], ['w', 'a'], ['s', 'd'], ['s', 'a']]; let best = null;
  const walk = async (keys, ms) => { for (const k of keys) await page.keyboard.down(k); await wait(ms); for (const k of keys) await page.keyboard.up(k); };
  for (const keys of combos) {
    await G(`g.tp(${tgt[0]}, ${tgt[1]})`); await wait(250); await walk(keys, 500); const p = await pos(); const v = [(p[0] - tgt[0]) / 0.5, (p[1] - tgt[1]) / 0.5];
    if (Math.hypot(v[0], v[1]) < 1) continue;
    const s = [tgt[0] - v[0] * T / 1000, tgt[1] - v[1] * T / 1000]; await G(`g.tp(${s[0]}, ${s[1]})`); await wait(250); await walk(keys, T); const q = await pos();
    const miss = Math.hypot(q[0] - tgt[0], q[1] - tgt[1]); if (!best || miss < best.miss) best = { keys, s, miss };
  }
  console.log('walk', JSON.stringify(best));
  await G(`g.tp(${best.s[0]}, ${best.s[1]})`); await wait(900); begin('walk'); await walk(best.keys, T); await wait(500); end();

  // ---- shot C: the last seed word, wrong word first ----
  await at(6); await key('KeyE'); await wait(60); begin('seed'); await wait(1300);
  const words = await page.locator('#so button').allTextContents(); const right = 'couple'; const wrongI = words.findIndex((w) => w.trim() !== right), rightI = words.findIndex((w) => w.trim() === right);
  await click(`#so button >> nth=${wrongI}`, 480); await wait(1000);
  await click(`#so button >> nth=${rightI}`, 420); await wait(1500);
  await click('#panel #take', 420); await wait(900); end(); console.log('after seed: shares', await G('g.humanShares.length'), 'modal', await G('g.ui.modal'));
  await page.mouse.move(-30, -30); mx = 880; my = 120;

  // ---- shot D: the phishing message ----
  await wait(400); await G('g.phish()'); await wait(80); begin('phish'); await wait(1900);
  await click('#phn', 520); await wait(1700); end(); await closeTalk(); console.log('after phish: shares', await G('g.humanShares.length'), 'modal', await G('g.ui.modal'));
  if (await page.locator('#phc').count()) await page.locator('#phc').click({ force: true }); await wait(300); await page.mouse.move(-30, -30);

  // ---- off camera: the fourth share ----
  for (const id of [8, 3, 7, 10]) { if ((await G('g.humanShares.length')) >= 4) break; await quiet(id); console.log('quiet', id, 'shares', await G('g.humanShares.length'), 'modal', await G('g.ui.modal')); }

  // ---- shot E: rebuild the key, open the vault ----
  await G('g.tp(g.W.vault.use.x, g.W.vault.use.z)'); await wait(700); mx = 860; my = 140; await key('KeyE'); await wait(60); begin('vault'); await wait(1000);
  await click('#vr', 450); await wait(1500); await click('#vopen', 420); await wait(2200); end();
  await wait(1700); begin('win'); await wait(2600); end();

  await cdp.send('Page.stopScreencast'); await wait(300);
  fs.writeFileSync(path.join(dir, 'frames.json'), JSON.stringify({ frames, shots }));
  console.log(frames.length, 'frames;', shots.map((s) => `${s.name} ${(s.t1 - s.t0).toFixed(2)}s`).join(', '), '; errors', errs.length, errs.slice(0, 3).join(' | '));
  await browser.close();
})();
