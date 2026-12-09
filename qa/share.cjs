// Makes assets/share.jpg, the 1200x630 picture link previews show: a real screenshot of the title screen.
const { chromium } = require('playwright'); const { execFileSync } = require('child_process');
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
  await page.goto('http://127.0.0.1:5840/index.html', { waitUntil: 'load' }); await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  await page.waitForTimeout(4000); await page.evaluate("document.getElementById('gfoot').style.visibility = 'hidden'");
  await page.screenshot({ path: 'qa/shots/share.png' }); await browser.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'qa/shots/share.png', '-q:v', '3', 'assets/share.jpg']); console.log('assets/share.jpg');
})();
