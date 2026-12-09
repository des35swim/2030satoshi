// Four more terminal puzzles: a seed phrase's last word, a look-alike address, a 2-of-3 signature lock
// and a fee auction. Same rule as puzzles.js: the real thing runs underneath (see btc.js).
import { sha256, ascii, ToyCurve } from './crypto.js';
import { WORDS } from './bip39_words.js';
import { mnemonicFromEntropy, checkMnemonic, addressFrom, checkAddress, B58, toyZ, toySign, toyVerify, fillBlock, modn } from './btc.js';
import { SEED_PUZZLES, ADDR_PUZZLES, MULTISIG_PUZZLES, FEE_PUZZLES } from './data.js';
import { h, esc, takeButton } from './kit.js';

// ---------- seed phrase: only one last word fits the checksum ----------
export function seedCase(id) {
  const cfg = SEED_PUZZLES[id]; const ent = sha256(ascii(cfg.seed)).slice(0, 16); const words = mnemonicFromEntropy(ent);
  const first = words.slice(0, 11), last = words[11], decoys = []; let i = (ent[0] * 7 + 13) % 2048;
  while (decoys.length < 5) { i = (i + 331) % 2048; const w = WORDS[i]; if (w !== last && !decoys.includes(w) && !checkMnemonic([...first, w]).ok) decoys.push(w); }
  return { first, last, options: [last, ...decoys].sort() };
}
export function seed(body, t, onSolved, sfx) {
  const { first, last, options } = seedCase(t.id); let done = false;
  body.appendChild(h(`
    <p>Twelve words like these are a whole wallet. The twelfth is not free: its last 4 bits must equal the first 4 bits of the SHA-256 of everything before them. This card lost its last word. Six words were found near it. Only one fits.</p>
    <div class="chips">${first.map((w, i) => `<span><i>${i + 1}</i>${w}</span>`).join('')}<span class="gap" id="sg"><i>12</i>?</span></div>
    <div class="lab">TRY A WORD</div><div class="opts" id="so">${options.map((w) => `<button data-w="${w}">${w}</button>`).join('')}</div>
    <div class="box mono" id="sl">nothing tried yet</div>`));
  const q = (id) => body.querySelector('#' + id); const btns = [...q('so').children];
  const tryWord = (w) => {
    if (done) return false; const c = checkMnemonic([...first, w]); const btn = btns.find((b) => b.dataset.w === w);
    q('sl').innerHTML = `"${esc(w)}" carries <b>${c.got}</b> · the hash asks for <b>${c.want}</b> · <span class="${c.ok ? 'ok' : 'bad'}">${c.ok ? 'CHECKSUM FITS' : 'does not fit'}</span>`;
    if (!c.ok) { btn.disabled = true; if (sfx) sfx('bad'); return false; }
    done = true; if (sfx) sfx('solve'); btns.forEach((b) => { b.disabled = b !== btn; }); btn.classList.add('on');
    q('sg').innerHTML = `<i>12</i>${esc(w)}`; q('sg').classList.add('ok');
    body.appendChild(h(`<div class="fact"><p class="ok">Only 1 word in 16 fits, so the checksum catches most slips of the pen.</p>
      <p>It is not a lock. Anyone who reads all twelve words owns the coins. Never type a seed phrase into a website, a chat or a "verification" form.</p>
      <small>Source: BIP-39. These twelve words were printed in a game: never use them for real coins.</small></div>`));
    takeButton(body, 'TAKE THE SHARE', onSolved); return true;
  };
  q('so').addEventListener('click', (e) => { if (e.target.dataset.w && !e.target.disabled) tryWord(e.target.dataset.w); });
  return { update() {}, stop() {}, auto() { tryWord(last); }, wrong() { btns.find((b) => b.dataset.w !== last).click(); return !done && /does not fit/.test(q('sl').textContent); } };
}

// ---------- address: a typo fails its checksum, a look-alike does not ----------
export function addrCase(id) {
  const cfg = ADDR_PUZZLES[id]; const h20 = (s) => sha256(ascii(s)).slice(0, 20);
  const good = addressFrom(h20(cfg.seed)), look = addressFrom(h20(cfg.lookSeed));
  const typo = (pos) => good.slice(0, pos) + B58[(B58.indexOf(good[pos]) + cfg.shift) % 58] + good.slice(pos + 1);
  const list = [{ a: typo(cfg.typos[0]), kind: 'typo' }, { a: look, kind: 'look' }, { a: good, kind: 'good' }, { a: typo(cfg.typos[1]), kind: 'typo' }];
  return { good, look, list: cfg.order.map((i) => list[i]) };
}
function addr(body, t, onSolved, sfx) {
  const { good, list } = addrCase(t.id); let done = false;
  body.appendChild(h(`
    <p>The terminal will release its share once June is paid. This is her address, from the card she gave you:</p>
    <div class="box mono big2">${good}</div>
    <p>It lists four destinations. Three are wrong. Check them, then pay June.</p>
    <div id="al">${list.map((x, i) => `<div class="aud" data-i="${i}"><span class="mono adr">${x.a}</span>
      <div class="tog"><button data-do="check">CHECK IT</button><button data-do="pay">PAY THIS ONE</button></div><small class="why hide"></small></div>`).join('')}</div>
    <p class="dim" id="am"></p>`));
  const q = (id) => body.querySelector('#' + id); const cards = [...q('al').children];
  const say = (i, text, cls = '') => { const w = cards[i].querySelector('.why'); w.textContent = text; w.className = 'why ' + cls; };
  const check = (i) => { const c = checkAddress(list[i].a); if (sfx) sfx('tick');
    say(i, c.ok ? `Checksum fits (${c.got}). A wallet would accept this address.` : c.want ? `Checksum wants ${c.want}, the address carries ${c.got}. A wallet would refuse it.` : 'Wrong length. A wallet would refuse it.', c.ok ? '' : 'bad'); };
  const pay = (i) => {
    if (done) return; const x = list[i];
    if (x.kind === 'typo') { cards[i].classList.add('wrong'); if (sfx) sfx('bad'); check(i); q('am').textContent = 'That one has a mistyped character. The checksum caught it, so no coins moved.'; return; }
    if (x.kind === 'look') { cards[i].classList.add('wrong'); if (sfx) sfx('bad'); say(i, 'Valid checksum, wrong owner. It starts and ends like June\'s address; the middle is a machine\'s.', 'bad'); q('am').textContent = 'A checksum catches slips of the finger. It can never tell you whose address it is.'; return; }
    done = true; if (sfx) sfx('solve'); cards.forEach((c) => c.querySelectorAll('button').forEach((b) => { b.disabled = true; })); cards[i].classList.add('right'); q('am').textContent = '';
    body.appendChild(h(`<div class="fact"><p class="ok">Paid to June. Every character matched her card.</p>
      <p>Two of the wrong ones were typos, and the 4-byte checksum inside every address caught them. The third was a different, valid address made to look like hers. Malware that swaps a copied address and look-alikes planted in a payment history both count on people reading only the first few characters.</p>
      <small>Source: Base58Check, Bitcoin developer reference</small></div>`));
    takeButton(body, 'TAKE THE SHARE', onSolved);
  };
  cards.forEach((c, i) => c.querySelector('.tog').addEventListener('click', (e) => { const d = e.target.dataset.do; if (d === 'check') check(i); else if (d === 'pay') pay(i); }));
  const find = (kind) => list.findIndex((x) => x.kind === kind);
  return { update() {}, stop() {}, auto() { pay(find('good')); }, wrong() { cards[find('look')].querySelector('[data-do="pay"]').click(); const a = !done; cards[find('typo')].querySelector('[data-do="pay"]').click(); return a && !done; } };
}

// ---------- 2-of-3 lock: any two valid signatures open it, a forged one never counts ----------
export function multisigCase(id) {
  const cfg = MULTISIG_PUZZLES[id]; const C = new ToyCurve(cfg.p); const n = C.n; const z = toyZ(cfg.msg, n);
  const rows = cfg.holders.map((name, i) => {
    const d = 2 + ((id * 13 + i * 23) % (n - 3)); const Q = C.mul(d); let k = 2 + ((id * 7 + i * 17) % (n - 3)), g = toySign(C, d, z, k);
    while (!g.r || !g.s) { k = 2 + ((k + 1) % (n - 3)); g = toySign(C, d, z, k); }
    return { name, d, Q, sig: { z, r: g.r, s: g.s }, forged: false };
  });
  const f = rows[cfg.forged]; let s = f.sig.s; do { s = modn(s + 5, n); } while (!s || toyVerify(C, f.Q, { z, r: f.sig.r, s }).ok); f.sig = { z, r: f.sig.r, s }; f.forged = true;
  return { C, n, z, rows, msg: cfg.msg };
}
function multisig(body, t, onSolved, sfx) {
  const { C, n, z, rows, msg } = multisigCase(t.id); const use = rows.map(() => false); let done = false;
  const pt = (p) => (p ? `(${p[0]}, ${p[1]})` : 'nothing');
  body.appendChild(h(`
    <p>This lock opens for any two of its three key holders. Three signatures have come in for the order below. One was sent by a machine and is forged. Check them with the public keys, then turn the lock with two that are real.</p>
    <div class="box mono">order: "${esc(msg)}"<br>fingerprint z = ${z} · curve y² = x³ + 7 over ${C.p} · sums modulo ${n}</div>
    <div id="ml">${rows.map((r, i) => `<div class="aud" data-i="${i}"><b>${esc(r.name)}</b><span class="mono">public key Q = ${pt(r.Q)} · signature r = ${r.sig.r}, s = ${r.sig.s}</span>
      <div class="tog"><button data-do="check">VERIFY</button><button data-do="use" data-v="0">USE IT</button></div><small class="why hide"></small></div>`).join('')}</div>
    <div class="row"><button class="btn solid" id="mg">TURN THE LOCK</button><span class="dim" id="mm"></span></div>`));
  const q = (id) => body.querySelector('#' + id); const cards = [...q('ml').children];
  const check = (i) => { const r = rows[i], v = toyVerify(C, r.Q, r.sig); if (sfx) sfx('tick'); const w = cards[i].querySelector('.why');
    w.innerHTML = `u₁ = z ÷ s = ${v.u1} · u₂ = r ÷ s = ${v.u2} · u₁×G + u₂×Q = ${pt(v.X)} · its x is ${v.X ? v.X[0] % n : 'none'}, r is ${r.sig.r}: <span class="${v.ok ? 'ok' : 'bad'}">${v.ok ? 'VALID' : 'FORGED'}</span>`; w.classList.remove('hide'); };
  const toggle = (i) => { if (done) return; use[i] = !use[i]; cards[i].querySelector('[data-do="use"]').classList.toggle('on', use[i]); if (sfx) sfx('tick'); };
  const turn = () => {
    if (done) return false; const picked = rows.filter((_, i) => use[i]);
    if (picked.length !== 2) { q('mm').textContent = 'The lock takes exactly two signatures.'; if (sfx) sfx('bad'); return false; }
    if (!picked.every((r) => toyVerify(C, r.Q, r.sig).ok)) { q('mm').textContent = 'The lock ran the same check and refused: one of those two is forged.'; if (sfx) sfx('bad'); return false; }
    done = true; if (sfx) sfx('solve'); q('mg').parentNode.remove(); cards.forEach((c, i) => { check(i); c.querySelectorAll('button').forEach((b) => { b.disabled = true; }); });
    body.appendChild(h(`<div class="fact"><p class="ok">Two real signatures out of three. The lock is open.</p>
      <p>With a 2-of-3 lock, losing one key does not lose the coins, and stealing one key does not take them. Each signature is checked with public numbers only, so the lock never has to hold a secret.</p>
      <small>Source: Bitcoin multisignature transactions (BIP-11)</small></div>`));
    takeButton(body, 'TAKE THE SHARE', onSolved); return true;
  };
  cards.forEach((c, i) => c.querySelector('.tog').addEventListener('click', (e) => { const d = e.target.dataset.do; if (d === 'check') check(i); else if (d === 'use') toggle(i); }));
  q('mg').addEventListener('click', turn);
  const set = (want) => rows.forEach((_, i) => { if (use[i] !== want(i)) toggle(i); });
  return { update() {}, stop() {}, auto() { set((i) => !rows[i].forged); turn(); },
    wrong() { const real = rows.findIndex((r) => !r.forged); set((i) => rows[i].forged || i === real); q('mg').click(); return !done && /forged/.test(q('mm').textContent); } };
}

// ---------- fee race: block space goes to the best fee per byte ----------
export function feeRun(cfg, rates) { // plays up to cfg.blocks blocks with the given rate per block; returns the block that confirmed, or 0
  let seq = 0; let pool = cfg.pool.map(([size, rate]) => ({ size, rate, seq: seq++ }));
  for (let b = 0; b < cfg.blocks; b++) {
    pool.push(...cfg.late[b].map(([size, rate]) => ({ size, rate, seq: seq++, bot: true })));
    const me = { size: cfg.size, rate: rates[Math.min(b, rates.length - 1)], seq: 1e9, you: true }; const r = fillBlock([...pool, me], cfg.cap);
    if (r.inn.has(me)) return b + 1;
    pool = pool.filter((x) => !r.inn.has(x)); if (cfg.fresh[b]) pool.push(...cfg.fresh[b].map(([size, rate]) => ({ size, rate, seq: seq++ })));
  }
  return 0;
}
function fee(body, t, onSolved, sfx) {
  const cfg = FEE_PUZZLES[t.id]; const maxRate = Math.floor(cfg.budget / cfg.size);
  let pool, block, rate, sent, seq, done = false;
  const reset = () => { seq = 0; pool = cfg.pool.map(([size, r]) => ({ size, rate: r, seq: seq++ })); block = 0; rate = cfg.start; sent = 0; };
  reset();
  body.appendChild(h(`
    <p>Block space is sold by auction: miners fill each block with the payments that pay most per byte. Your payment for this share is ${cfg.size} bytes. Get it into a block within ${cfg.blocks} blocks, spending no more than ${cfg.budget.toLocaleString('en-US')} sats.</p>
    <p class="dim">Machine bots slip two payments in just before every block, at up to ${Math.max(...cfg.late.flat().map((x) => x[1]))} sats per byte. This toy block holds ${cfg.cap.toLocaleString('en-US')} bytes; a real one holds about a million.</p>
    <div class="lab" id="fh"></div><div id="fl"></div>
    <div class="step"><button data-d="-5">−5</button><button data-d="-1">−1</button><b id="fr"></b><button data-d="1">+1</button><button data-d="5">+5</button><span class="dim" id="ft"></span></div>
    <div class="row"><button class="btn solid" id="fg"></button><span class="dim" id="fm"></span></div>`));
  const q = (id) => body.querySelector('#' + id);
  const row = (tx, inn) => `<div class="mp ${tx.you ? 'you' : tx.bot ? 'bot' : ''} ${inn ? '' : 'out'}"><span>${tx.you ? 'YOUR PAYMENT' : tx.bot ? 'machine bot, arrived late' : 'payment'} · ${tx.size} bytes</span><span>${tx.rate} ${tx.rate === 1 ? 'sat' : 'sats'}/byte · ${inn ? 'IN' : 'waits'}</span></div>`;
  const draw = (result) => {
    const r = result || fillBlock([...pool, { size: cfg.size, rate, seq: 1e9, you: true }], cfg.cap);
    q('fh').textContent = result ? `BLOCK ${block} AS MINED` : `WAITING ROOM BEFORE BLOCK ${block + 1} OF ${cfg.blocks} · BEST FEE FIRST`;
    q('fl').innerHTML = r.order.map((tx) => row(tx, r.inn.has(tx))).join('');
    q('fr').textContent = rate + (rate === 1 ? ' sat/byte' : ' sats/byte'); q('ft').textContent = `= ${(rate * cfg.size).toLocaleString('en-US')} of ${cfg.budget.toLocaleString('en-US')} sats`;
    q('fg').textContent = sent ? 'BUMP THE FEE AND WAIT' : 'BROADCAST AND WAIT';
  };
  const step = (d) => { if (done) return; rate = Math.max(1, Math.min(maxRate, rate + d)); if (sfx) sfx('tick'); draw(); };
  const mine = () => {
    if (done) return false;
    if (sent && rate <= sent) { q('fm').textContent = `A replacement has to pay more than the ${sent} sats/byte already broadcast.`; if (sfx) sfx('bad'); return false; }
    sent = rate; pool.push(...cfg.late[block].map(([size, r]) => ({ size, rate: r, seq: seq++, bot: true })));
    const me = { size: cfg.size, rate, seq: 1e9, you: true }; const r = fillBlock([...pool, me], cfg.cap); block++;
    if (r.inn.has(me)) {
      done = true; if (sfx) sfx('solve'); draw(r); body.querySelector('.step').remove(); q('fg').parentNode.remove();
      let cheapest = 1; while (cheapest < maxRate && feeRun({ ...cfg, blocks: 1 }, [cheapest]) !== 1) cheapest++;
      body.appendChild(h(`<div class="fact"><p class="ok">Confirmed in block ${block} for ${(rate * cfg.size).toLocaleString('en-US')} sats. The cheapest bid that made the first block was ${cheapest} sats/byte.</p>
        <p>Nobody sets the price. A low bid simply waits, and its sender may replace it with a higher one (replace-by-fee). Until a payment is in a block it can still be outbid or replaced, so an unconfirmed payment is not yet money in hand.</p>
        <small>Source: Bitcoin Core mempool policy; BIP-125 (replace-by-fee)</small></div>`));
      takeButton(body, 'TAKE THE SHARE', onSolved); return true;
    }
    const floor = Math.min(...[...r.inn].map((x) => x.rate));
    pool = pool.filter((x) => !r.inn.has(x)); if (cfg.fresh[block - 1]) pool.push(...cfg.fresh[block - 1].map(([size, rr]) => ({ size, rate: rr, seq: seq++ })));
    if (sfx) sfx('bad');
    if (block >= cfg.blocks) { q('fm').textContent = `${cfg.blocks} blocks passed and the payment never confirmed. The lock resets.`; reset(); draw(); return false; }
    q('fm').textContent = `Block ${block} filled without you: the cheapest payment in it paid ${floor} sats/byte. Bump the fee.`; draw(); return false;
  };
  body.querySelector('.step').addEventListener('click', (e) => { if (e.target.dataset.d) step(+e.target.dataset.d); });
  q('fg').addEventListener('click', mine); draw();
  return { update() {}, stop() {}, auto() { rate = maxRate; sent = 0; mine(); }, wrong() { rate = 1; draw(); q('fg').click(); return !done && /filled without you/.test(q('fm').textContent); } };
}

export const MORE_PUZZLES = { seed, addr, multisig, fee };
export const MORE_TITLES = { seed: 'LAST WORD', addr: 'BAD ADDRESS', multisig: 'TWO OF THREE', fee: 'OUTBID' };
