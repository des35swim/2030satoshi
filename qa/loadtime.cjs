// node qa/loadtime.cjs <url>  : how long a fresh phone-sized visit takes to be playable, and how much it downloads
const { chromium } = require('playwright');
(async () => {
  const url = process.argv[2] || 'http://127.0.0.1:5840/';
  const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
  const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); let bytes = 0, n = 0;
  page.on('response', async (r) => { try { const s = await r.request().sizes(); bytes += s.responseBodySize; n++; } catch (e) {} });
  const t = Date.now(); await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  const ready = Date.now() - t; await page.waitForTimeout(1500);
  await page.screenshot({ path: 'qa/shots/live-title-phone.png' });
  console.log(JSON.stringify({ url, files: n, MB: +(bytes / 1e6).toFixed(1), secondsToPlayable: +(ready / 1000).toFixed(1) }));
  await browser.close();
})();
