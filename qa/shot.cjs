// Headless screenshot on the real GPU. node qa/shot.cjs "<path?query>" <out.png> [width height] [waitMs]
// Prints console errors and any line that starts with SHEET / QA.
const { chromium } = require('playwright');
(async () => {
  const [url, out, w = 1280, h = 800, wait = 400] = process.argv.slice(2);
  const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error') errs.push(t); else if (/^(SHEET|QA) /.test(t)) console.log(t); });
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await page.goto('http://127.0.0.1:5840/' + url, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 60000 }).catch(() => errs.push('never became ready'));
  await page.waitForTimeout(+wait);
  await page.screenshot({ path: out });
  console.log('errors:', errs.length, errs.slice(0, 8).join(' | '));
  await browser.close();
})();
