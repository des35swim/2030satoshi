// Screenshots of several spots in one browser. node qa/tour.cjs <prefix> <w> <h> [spot ...]
const { chromium } = require('playwright');
const SPOTS = { b4: [4.7, -14.6], b5: [-6, 3.2], start: [-15, 26], mine: [15, -17], dish: [-20, -20], vault: [0, -32], rail: [31, 12], road: [0, 8], lot: [26, 24] };
(async () => {
  const [prefix, w = 1280, h = 800, ...names] = process.argv.slice(2);
  const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: +w < 600, isMobile: +w < 600 });
  const errs = []; page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); else if (/^QA /.test(m.text())) console.log(m.text()); }); page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await page.goto('http://127.0.0.1:5840/index.html?auto=1', { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
  for (const n of (names.length ? names : Object.keys(SPOTS))) {
    const [x, z] = SPOTS[n]; await page.evaluate(([x, z]) => window.__game.tp(x, z), [x, z]); await page.waitForTimeout(700);
    await page.screenshot({ path: `qa/shots/${prefix}-${n}.png` });
  }
  const fps = await page.evaluate(async () => { const g = window.__game; const f0 = g.frames; await new Promise((r) => setTimeout(r, 3000)); return { fps: Math.round((g.frames - f0) / 3), ...g.px.stats }; });
  console.log('QA perf', JSON.stringify(fps), 'errors:', errs.length, errs.slice(0, 6).join(' | '));
  await browser.close();
})();
