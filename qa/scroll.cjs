// Phone check: a long puzzle panel scrolls under a thumb. node qa/scroll.cjs
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
  const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto('http://127.0.0.1:5840/index.html?auto=1&slow=40&phish=off'); await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  await page.evaluate(() => { const g = window.__game; const t = g.W.terminals.find((t) => t.id === 7); g.tp(t.use.x, t.use.z); }); await page.waitForTimeout(500); await page.tap('#act'); await page.waitForTimeout(400);
  const before = await page.evaluate(() => { const w = document.getElementById('pwin'); return [w.scrollTop, w.scrollHeight, w.clientHeight]; });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 215, y: 700, id: 1 }] });
  for (let y = 680; y >= 300; y -= 20) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 215, y, id: 1 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(400);
  const after = await page.evaluate(() => document.getElementById('pwin').scrollTop);
  await page.screenshot({ path: 'qa/shots/scroll-phone.png' });
  console.log(JSON.stringify({ before, after }), after > before[0] && after >= before[1] - before[2] - 2 ? 'ok   panel scrolls under a thumb' : 'FAIL panel did not scroll', 'errors:', errs.length);
  await browser.close();
})();
