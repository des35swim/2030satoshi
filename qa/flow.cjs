// Plays the whole round with no hands: title, June's intro, one puzzle of each kind, a research board,
// the vault rebuild and the win screen; then a second load where the machines are sped up and win.
// node qa/flow.cjs <prefix> <w> <h>
const { chromium } = require('playwright');
(async () => {
  const [prefix = 'flow', w = 1280, h = 800] = process.argv.slice(2);
  const phone = +w < 600;
  const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: phone ? 3 : 1, hasTouch: phone, isMobile: phone });
  // BASE=<url> tests another copy (the publish folder or the live site); REQLOG=<file> lists every file the game asked for
  const BASE = (process.env.BASE || 'http://127.0.0.1:5840').replace(/\/$/, ''); const seen = new Set();
  const errs = []; const log = (...a) => console.log(...a); const fails = [];
  const check = (name, ok, extra = '') => { log((ok ? 'ok   ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!ok) fails.push(name); };
  const open = async (query) => {
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
    page.on('request', (r) => seen.add(r.url().split('?')[0]));
    await page.goto(BASE + '/index.html' + query, { waitUntil: 'load' });
    await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
    return page;
  };
  const shot = (page, n) => page.screenshot({ path: `qa/shots/${prefix}-${n}.png` });
  // on a phone the dialogue box itself is tapped; the USE button is hidden while someone is talking
  const act = async (page) => { if (!phone) await page.keyboard.press('KeyE'); else if (await page.evaluate("window.__game.ui.modal === 'dialog'")) await page.tap('#dialog'); else await page.tap('#act'); await page.waitForTimeout(260); };
  const G = (page, expr) => page.evaluate(`(() => { const g = window.__game; return ${expr}; })()`);
  const closeTalk = async (page) => { for (let i = 0; i < 12 && (await G(page, "g.ui.modal === 'dialog'")); i++) await act(page); };

  let page;
  const solveAtQuiet = async (id) => {
    await G(page, `(() => { const t = g.W.terminals.find((t) => t.id === ${id}); g.tp(t.use.x, t.use.z); })()`); await page.waitForTimeout(450); await act(page);
    await G(page, 'g.solve()'); await page.waitForTimeout(700);
    for (let i = 0; i < 6 && (await G(page, "g.ui.modal === 'panel'")); i++) { const b = page.locator('#panel #take').first(); if (await b.count()) await b.click({ force: true }); await page.waitForTimeout(400); }
  };
  // ---------- round one: the human wins ----------
  page = await open('?slow=40&phish=off');
  check('title shows', await G(page, "g.state === 'title' && !document.getElementById('title').classList.contains('hide')"));
  await page.waitForTimeout(600); await shot(page, '1-title');
  if (phone) await page.tap('#go'); else await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  check('round starts with the intro', await G(page, "g.state === 'play' && g.ui.modal === 'dialog'"));
  await shot(page, '2-intro');
  for (let i = 0; i < 12 && (await G(page, "g.ui.modal === 'dialog'")); i++) await act(page);
  check('intro can be read through', await G(page, 'g.ui.modal == null'));
  await page.waitForTimeout(500); await shot(page, '3-yard');

  // walking: hold a direction and see the hunter move
  const p0 = await G(page, '[g.player.g.position.x, g.player.g.position.z]');
  if (phone) {
    const box = await page.locator('#stickzone').boundingBox(); const cx = box.x + box.width * 0.5, cy = box.y + box.height * 0.5;
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + 50, y: cy - 30, id: 1 }] });
    await page.waitForTimeout(900); await shot(page, '3b-walking');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else { await page.keyboard.down('KeyD'); await page.waitForTimeout(900); await page.keyboard.up('KeyD'); }
  const p1 = await G(page, '[g.player.g.position.x, g.player.g.position.z]');
  check('the hunter walks', Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 1, `moved ${Math.hypot(p1[0] - p0[0], p1[1] - p0[1]).toFixed(1)} m`);

  // talk to June
  await G(page, 'g.tp(g.W.contact.x + 0.9, g.W.contact.z + 0.6)'); await page.waitForTimeout(400); await act(page);
  check('June answers', await G(page, "g.ui.modal === 'dialog'")); await closeTalk(page);

  // a research board
  await G(page, 'g.tp(g.W.boards[0].use.x, g.W.boards[0].use.z)'); await page.waitForTimeout(400); await act(page);
  check('research board opens', await G(page, "g.ui.modal === 'panel'")); await page.waitForTimeout(300); await shot(page, '4-board');
  if (phone) await page.tap('#pclose'); else await page.keyboard.press('Escape');
  await page.waitForTimeout(250); check('board closes', await G(page, 'g.ui.modal == null'));

  // three puzzles, the vault refusing three shares, then the three security puzzles
  const solveAt = async (kind, id) => {
    await G(page, `(() => { const t = g.W.terminals.find((t) => t.id === ${id}); g.tp(t.use.x, t.use.z); })()`); await page.waitForTimeout(450); await act(page);
    check(`${kind} puzzle opens`, await G(page, `g.ui.modal === 'panel' && g.W.terminals.find((t) => t.id === ${id}).kind === '${kind}'`)); await page.waitForTimeout(350); await shot(page, `5-${kind}`);
    const before = await G(page, 'g.humanShares.length'); await G(page, 'g.solve()'); await page.waitForTimeout(900); await shot(page, `5-${kind}-solved`);
    for (let i = 0; i < 6 && (await G(page, "g.ui.modal === 'panel'")); i++) { const b = page.locator('#panel #take').first(); if (await b.count()) await b.click({ force: true }); await page.waitForTimeout(400); }
    check(`${kind} puzzle gives a share`, (await G(page, 'g.humanShares.length')) === before + 1, `shares ${await G(page, 'g.humanShares.length')}`);
  };
  await solveAt('xor', 1); await solveAt('pow', 2); await solveAt('key', 5);
  await G(page, 'g.tp(g.W.vault.use.x, g.W.vault.use.z)'); await page.waitForTimeout(500); await act(page);
  check('vault refuses three shares', await G(page, "g.ui.modal === 'dialog'")); await shot(page, '6-vault-locked'); await closeTalk(page);
  // one puzzle by hand, not by the test hook: one wrong pick must be refused, the right ones accepted
  await G(page, '(() => { const t = g.W.terminals.find((t) => t.id === 3); g.tp(t.use.x, t.use.z); })()'); await page.waitForTimeout(450); await act(page);
  await page.waitForTimeout(350); await shot(page, '5-merkle');
  let wrongSeen = false;
  for (let step = 0; step < 3; step++) {
    const picks = page.locator('#mk .pick'); const texts = await picks.allTextContents();
    const agree = texts.map((tx) => { const m = tx.match(/mined ([0-9a-f]+)…\s*copy\s+([0-9a-f]+)…/); return m && m[1] === m[2]; });
    if (step === 0) { await picks.nth(agree.indexOf(true)).click({ force: true }); await page.waitForTimeout(150); wrongSeen = /agree/.test(await page.locator('#mm').textContent()); }
    await picks.nth(agree.indexOf(false)).click({ force: true }); await page.waitForTimeout(200);
  }
  check('tampered block: wrong half refused, right path ends at the forged payment', wrongSeen && (await page.locator('#panel #take').count()) === 1);
  await shot(page, '5-merkle-solved'); await page.locator('#panel #take').click({ force: true }); await page.waitForTimeout(400);
  await solveAt('nonce', 8); await solveAt('expose', 7);
  // the four newer puzzles: a wrong answer first (through the real buttons), then the right one
  const solveNew = async (kind, id) => {
    await G(page, `(() => { const t = g.W.terminals.find((t) => t.id === ${id}); g.tp(t.use.x, t.use.z); })()`); await page.waitForTimeout(450); await act(page);
    check(`${kind} puzzle opens`, await G(page, `g.ui.modal === 'panel' && g.W.terminals.find((t) => t.id === ${id}).kind === '${kind}'`)); await page.waitForTimeout(350); await shot(page, `5-${kind}`);
    const before = await G(page, 'g.humanShares.length');
    const refused = await G(page, 'g.wrongTry()'); await page.waitForTimeout(300);
    check(`${kind}: a wrong answer is refused and gives nothing`, refused === true && (await page.locator('#panel #take').count()) === 0 && (await G(page, 'g.humanShares.length')) === before, `refused ${refused}`);
    await shot(page, `5-${kind}-wrong`);
    await G(page, 'g.solve()'); await page.waitForTimeout(900); await shot(page, `5-${kind}-solved`);
    for (let i = 0; i < 6 && (await G(page, "g.ui.modal === 'panel'")); i++) { const b = page.locator('#panel #take').first(); if (await b.count()) await b.click({ force: true }); await page.waitForTimeout(400); }
    check(`${kind} puzzle gives a share`, (await G(page, 'g.humanShares.length')) === before + 1, `shares ${await G(page, 'g.humanShares.length')}`);
  };
  await solveNew('seed', 6); await solveNew('addr', 10); await solveNew('fee', 4); await solveNew('multisig', 9);
  check('shares so far', (await G(page, 'g.humanShares.length')) === 10, `shares ${await G(page, 'g.humanShares.length')}`);
  await shot(page, '7-four-shares');
  await G(page, 'g.tp(g.W.vault.use.x, g.W.vault.use.z)'); await page.waitForTimeout(500); await act(page);
  check('vault panel opens', await G(page, "g.ui.modal === 'panel'"));
  await page.click('#vr', { force: true }); await page.waitForTimeout(400); await shot(page, '8-vault-rebuild');
  check('rebuilt key matches the lock', (await page.locator('#vo .ok').count()) > 0);
  await page.click('#vopen', { force: true }); await page.waitForTimeout(1200); await shot(page, '9-door');
  await page.waitForTimeout(2600); check('win screen', await G(page, "g.state === 'end' && !document.getElementById('end').classList.contains('hide')")); await shot(page, '10-win');
  const again = page.locator('#end button').first(); await again.click({ force: true }); await page.waitForTimeout(600);
  check('play again resets the round', await G(page, "g.state === 'play' && g.humanShares.length === 0 && g.machineShares.length === 0"));
  // ---------- the phishing message ----------
  await G(page, 'g.phishOn = true');
  await solveAtQuiet(1); await solveAtQuiet(2);
  await page.waitForFunction("window.__game.ui.modal === 'panel' && document.getElementById('ptitle').textContent === 'INCOMING MESSAGE'", null, { timeout: 20000 }).catch(() => {});
  check('phishing message arrives by itself after two shares', await G(page, "g.ui.modal === 'panel' && document.getElementById('ptitle').textContent === 'INCOMING MESSAGE'")); await page.waitForTimeout(300); await shot(page, '10b-phish');
  await page.click('#phn', { force: true }); await page.waitForTimeout(300);
  check('ignoring it keeps both shares and June answers', (await G(page, 'g.humanShares.length')) === 2 && (await G(page, "g.ui.modal === 'dialog'"))); await closeTalk(page);
  await G(page, 'g.phish()'); await page.waitForTimeout(300); await page.click('#phy', { force: true }); await page.waitForTimeout(300); await shot(page, '10c-phish-lost');
  check('reading the share out hands it to the machines', (await G(page, 'g.humanShares.length')) === 1 && (await G(page, 'g.machineShares.length')) >= 1);
  await page.click('#phc', { force: true }); await page.waitForTimeout(300); check('message closes', await G(page, 'g.ui.modal == null'));
  const perf = await page.evaluate(async () => { const g = window.__game; const f0 = g.frames; await new Promise((r) => setTimeout(r, 3000)); return { fps: Math.round((g.frames - f0) / 3), ...g.px.stats }; });
  log('perf ' + JSON.stringify(perf));
  await page.close();

  // ---------- round two: the machines win ----------
  page = await open('?auto=1&slow=0.02');
  await page.waitForFunction("window.__game.machineShares.length >= 1", null, { timeout: 120000 }).catch(() => {});
  check('a machine takes a share', (await G(page, 'g.machineShares.length')) >= 1); await page.waitForTimeout(300); await shot(page, '11-machine-share');
  await page.waitForFunction("window.__game.state === 'end'", null, { timeout: 240000 }).catch(() => {});
  await page.waitForTimeout(3200);
  check('machines can win', await G(page, "g.state === 'end' && g.machineShares.length >= 4"), `machines ${await G(page, 'g.machineShares.length')}`); await shot(page, '12-machines-win');
  await page.close();

  log(`errors: ${errs.length} ${errs.slice(0, 6).join(' | ')}`);
  log(fails.length ? `FAILED: ${fails.join('; ')}` : 'ALL CHECKS PASSED');
  if (process.env.REQLOG) require('fs').writeFileSync(process.env.REQLOG, [...seen].filter((u) => u.startsWith(BASE + '/')).map((u) => decodeURIComponent(u.slice(BASE.length + 1))).sort().join('\n'));
  await browser.close();
})();
