// Which models cost the most triangles. node qa/by.cjs [w h]
const { chromium } = require('playwright');
(async () => {
  const [w = 1280, h = 800] = process.argv.slice(2); const phone = +w < 600;
  const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, hasTouch: phone, isMobile: phone });
  await page.goto('http://127.0.0.1:5840/index.html?auto=1'); await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  const by = await page.evaluate(() => window.__game.W.stats.by);
  const rows = Object.entries(by || {}).sort((a, b) => b[1] - a[1]); let sum = 0; for (const r of rows) sum += r[1];
  console.log('total', Math.round(sum)); for (const [k, v] of rows.slice(0, 22)) console.log(String(Math.round(v)).padStart(9), k);
  await browser.close();
})();
