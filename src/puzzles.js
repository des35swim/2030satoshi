// Six of the ten terminal puzzles (the other four are in puzzles2.js). Each runs on the real thing (see crypto.js) and calls
// onSolved() when the player has earned the share.
import { makeHeader, hashHeader, leadingZeroBits, toHex, ToyCurve, combine, fieldHex, commitment, sha256, sha256d, ascii } from './crypto.js';
import { modn, invn } from './btc.js';
import { h, esc, hold, takeButton } from './kit.js';
import { MORE_PUZZLES, MORE_TITLES } from './puzzles2.js';
import { XOR_PUZZLES, POW_PUZZLES, KEY_PUZZLES, MERKLE_PUZZLES, NONCE_PUZZLES, EXPOSE_ITEMS, EXPOSE_PUZZLES, EXPOSE_SOURCE, THRESHOLD } from './data.js';

// ---------- proof of work ----------
function pow(body, t, onSolved, sfx) {
  const cfg = POW_PUZZLES[t.id]; const header = makeHeader(cfg.seed);
  let nonce = 0, best = 0, heat = 0, cool = 0, acc = 0, holding = false, found = false, last = null, shown = 0;
  const hex = toHex(header);
  body.appendChild(h(`
    <p>The rigs outside were built for one job: change the nonce until the double SHA-256 of this block header starts with <b class="ok">${cfg.bits} zero bits</b>.</p>
    <div class="box mono">version ${hex.slice(0, 8)}<br>prev ${hex.slice(8, 40)}…<br>merkle ${hex.slice(72, 104)}…<br>nonce <b class="ok" id="pn">0</b></div>
    <div class="lab">LATEST HASH</div><div class="box mono" id="ph">-</div>
    <div class="row"><span class="lab">BEST</span><div class="meter"><i id="pbm"></i></div><span class="dim" id="pbt">0 / ${cfg.bits} bits</span></div>
    <div class="row"><span class="lab">HEAT</span><div class="meter heat" id="phw"><i id="phm"></i></div><span class="dim" id="pr">0 H/s</span></div>
    <div class="row"><button class="btn solid" id="pm">HOLD TO HASH</button><span class="dim">Holding speeds the handheld up. Let go before it overheats.</span></div>`));
  const q = (id) => body.querySelector('#' + id);
  hold(q('pm'), (v) => { holding = v; });
  const key = (e) => { if (e.key === ' ' || e.key.toLowerCase() === 'e') { holding = e.type === 'keydown'; q('pm').classList.toggle('hot', holding); e.preventDefault(); } };
  const onBlur = () => { holding = false; q('pm').classList.remove('hot'); };
  addEventListener('keydown', key); addEventListener('keyup', key); addEventListener('blur', onBlur);
  const fmt = (hash, bits) => { const s = toHex(hash), n = Math.floor(bits / 4); return `<span class="z">${s.slice(0, n)}</span>${s.slice(n)}`; };
  const win = (hash) => {
    found = true; holding = false; const z = leadingZeroBits(hash); if (z > best) best = z;
    q('pm').disabled = true; q('pm').classList.remove('hot'); q('pm').textContent = 'BLOCK FOUND';
    q('pn').textContent = nonce - 1; q('ph').innerHTML = fmt(hash, z);
    q('pbm').style.width = '100%'; q('pbt').textContent = `${cfg.bits} / ${cfg.bits} bits`;
    q('phm').style.width = heat * 100 + '%'; q('phw').classList.remove('over'); q('pr').textContent = '0 H/s';
    if (sfx) sfx('solve');
    body.appendChild(h(`<p class="ok">Block found at nonce ${nonce - 1}, after ${nonce.toLocaleString('en-US')} real hashes. The real network does exactly this, against a far harder target.</p>`));
    takeButton(body, 'TAKE THE SHARE', onSolved);
  };
  return {
    update(dt) {
      if (found) return;
      if (cool > 0) { cool -= dt; heat = Math.max(0, heat - dt * 0.5); }
      else if (holding) { heat += dt / 3.2; if (heat >= 1) { heat = 1; cool = 2.2; if (sfx) sfx('bad'); } }
      else heat = Math.max(0, heat - dt / 1.6);
      const rate = (holding && cool <= 0) ? 500 + 4500 * Math.pow(heat, 1.5) : 0;
      acc += rate * dt; let n = Math.floor(acc); acc -= n;
      while (n-- > 0) {
        last = hashHeader(header, nonce++); const z = leadingZeroBits(last);
        if (z > best) best = z;
        if (z >= cfg.bits) { win(last); break; }
      }
      shown += dt;
      if (shown > 0.06 && !found) {
        shown = 0; q('pn').textContent = nonce; if (last) q('ph').innerHTML = fmt(last, leadingZeroBits(last));
        q('pbm').style.width = Math.min(100, (best / cfg.bits) * 100) + '%'; q('pbt').textContent = `${Math.min(best, cfg.bits)} / ${cfg.bits} bits`;
        q('phm').style.width = heat * 100 + '%'; q('phw').classList.toggle('over', cool > 0);
        q('pr').textContent = cool > 0 ? 'OVERHEATED' : Math.round(rate).toLocaleString('en-US') + ' H/s';
        q('pm').textContent = cool > 0 ? 'COOLING…' : 'HOLD TO HASH';
      }
    },
    stop() { removeEventListener('keydown', key); removeEventListener('keyup', key); removeEventListener('blur', onBlur); },
    auto() { while (!found) { last = hashHeader(header, nonce++); if (leadingZeroBits(last) >= cfg.bits) win(last); } },
  };
}

// ---------- one-byte XOR broadcast ----------
function xor(body, t, onSolved, sfx) {
  const cfg = XOR_PUZZLES[t.id]; const plain = Array.from(cfg.text, (c) => c.charCodeAt(0)); const cipher = plain.map((b) => b ^ cfg.key);
  const counts = {}; cipher.forEach((b) => { counts[b] = (counts[b] || 0) + 1; }); const common = +Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  let hi = 0, lo = 0, done = false;
  const nib = (id) => `<div class="nib" id="${id}">${Array.from({ length: 16 }, (_, i) => `<button data-v="${i}">${i.toString(16).toUpperCase()}</button>`).join('')}</div>`;
  body.appendChild(h(`
    <p>This line was broadcast with every letter XORed against one secret byte. Set the byte. When it is right, the text reads.</p>
    <div class="lab">RECEIVED</div><div class="box mono">${cipher.map((b) => b.toString(16).padStart(2, '0')).join(' ')}</div>
    <div class="lab">KEY, FIRST DIGIT</div>${nib('xh')}<div class="lab">KEY, SECOND DIGIT</div>${nib('xl')}
    <div class="lab" id="xk">DECODED WITH KEY 0x00</div><div class="box big" id="xo"></div>
    <p class="dim">Hint: the most common byte here is 0x${common.toString(16).padStart(2, '0')}. In English text the most common character is usually a space, which is 0x20. A byte XOR the key gives the letter, so that byte XOR 0x20 gives the key.</p>
    <div class="row"><button class="btn solid" id="xlock">LOCK KEY</button><span class="dim" id="xmsg"></span></div>`));
  const q = (id) => body.querySelector('#' + id);
  const draw = () => {
    const k = hi * 16 + lo;
    q('xk').textContent = 'DECODED WITH KEY 0x' + k.toString(16).padStart(2, '0').toUpperCase();
    q('xo').textContent = cipher.map((b) => { const c = b ^ k; return c >= 32 && c < 127 ? String.fromCharCode(c) : '·'; }).join('');
    q('xh').querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.v === hi));
    q('xl').querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.v === lo));
  };
  q('xh').addEventListener('click', (e) => { if (e.target.dataset.v && !done) { hi = +e.target.dataset.v; if (sfx) sfx('tick'); draw(); } });
  q('xl').addEventListener('click', (e) => { if (e.target.dataset.v && !done) { lo = +e.target.dataset.v; if (sfx) sfx('tick'); draw(); } });
  const lock = () => {
    if (done) return;
    if (hi * 16 + lo !== cfg.key) { q('xmsg').textContent = 'That does not read yet.'; if (sfx) sfx('bad'); return; }
    done = true; q('xlock').disabled = true; q('xmsg').textContent = ''; if (sfx) sfx('solve');
    body.appendChild(h(`<div class="fact"><p class="ok">${cfg.note}</p><small>Source: ${cfg.source}</small></div>`));
    takeButton(body, 'TAKE THE SHARE', onSolved);
  };
  q('xlock').addEventListener('click', lock); draw();
  return { update() {}, stop() {}, auto() { hi = cfg.key >> 4; lo = cfg.key & 15; draw(); lock(); } };
}

// ---------- private number behind a public point ----------
function key(body, t, onSolved, sfx) {
  const cfg = KEY_PUZZLES[t.id]; const C = new ToyCurve(cfg.p); const n = C.n;
  const secret = 2 + ((Math.floor(n * 0.41) + t.id * 7) % (n - 4)); const Q = C.mul(secret);
  let k = 1, cur = C.G, holding = false, rate = 0, acc = 0, done = false; const trail = [];
  const pt = (p) => (p ? `(${p[0]}, ${p[1]})` : 'the point at infinity');
  const bits = Math.ceil(Math.log2(n));
  body.appendChild(h(`
    <div class="cols"><canvas class="plot" id="kp" width="${cfg.p * 4}" height="${cfg.p * 4}"></canvas><div>
    <p>A public key is a private number k times a fixed point G. Here is the curve Bitcoin uses, y² = x³ + 7, over the tiny prime ${cfg.p}. Walk G along it until you land on the public key.</p>
    <div class="box mono">G = ${pt(C.G)}<br>public key Q = <span class="ok">${pt(Q)}</span><br>points to walk: ${n - 1} (${bits} bits)</div>
    <div class="big">k = <span id="kk">1</span></div><div class="mono" id="kc" style="margin-bottom:10px"></div>
    <div class="row"><button class="btn" id="kb">STEP BACK</button><button class="btn solid" id="kw">HOLD TO WALK</button></div>
    <div class="row"><button class="btn solid" id="kq" disabled>THIS IS THE KEY</button><span class="dim" id="km"></span></div></div></div>
    <p class="dim">Here the walk takes seconds. Bitcoin's curve has about 2^256 points. The largest key claimed on real quantum hardware so far is 15 bits (April 2026, and disputed).</p>`));
  const q = (id) => body.querySelector('#' + id); const cv = q('kp'), g = cv.getContext('2d');
  const cell = (p, col, s = 2, o = 1) => { g.fillStyle = col; g.fillRect(p[0] * 4 + o, (cfg.p - 1 - p[1]) * 4 + o, s, s); };
  const draw = () => {
    g.fillStyle = '#050c08'; g.fillRect(0, 0, cv.width, cv.height);
    for (const p of C.points) cell(p, '#1d5a3a');
    trail.forEach((p, i) => { if (p) cell(p, i > trail.length - 4 ? '#2fc272' : '#247a4d'); });
    g.strokeStyle = '#f4a63c'; g.lineWidth = 1; g.strokeRect(Q[0] * 4 - 2.5, (cfg.p - 1 - Q[1]) * 4 - 2.5, 9, 9);
    cell(C.G, '#ebe0b1', 4, 0); if (cur) cell(cur, '#63ffa6', 4, 0);
    q('kk').textContent = k; q('kc').textContent = `k × G = ${pt(cur)}`;
    const hit = cur && cur[0] === Q[0] && cur[1] === Q[1]; q('kq').disabled = !hit || done; q('km').textContent = hit ? 'You are standing on Q.' : '';
  };
  const step = (d) => {
    k += d; if (k < 1) k = n - 1; if (k > n - 1) k = 1;
    cur = d > 0 && k > 1 ? C.add(cur, C.G) : C.mul(k); trail.push(cur); if (trail.length > 14) trail.shift();
  };
  hold(q('kw'), (v) => { holding = v; if (!v) rate = 0; });
  q('kb').addEventListener('click', () => { if (!done) { step(-1); if (sfx) sfx('tick'); draw(); } });
  const claim = () => { if (done) return; done = true; if (sfx) sfx('solve'); q('kw').disabled = q('kb').disabled = q('kq').disabled = true;
    body.appendChild(h(`<p class="ok">Private number found: k = ${k}. Anyone who can do this walk on the real curve can spend the coins. Nobody can, yet.</p>`)); takeButton(body, 'TAKE THE SHARE', onSolved); };
  q('kq').addEventListener('click', claim); draw();
  return {
    update(dt) {
      if (done || !holding) return;
      rate = Math.min(26, rate + dt * 9 + 0.05); acc += Math.max(3, rate) * dt;
      let moved = false; while (acc >= 1) { acc -= 1; step(1); moved = true; }
      if (moved) { if (sfx) sfx('tick'); draw(); }
    },
    stop() {}, auto() { k = secret; cur = Q; draw(); claim(); },
  };
}

export { modn, invn } from './btc.js';

// ---------- tampered block: follow the branch of the Merkle tree that no longer agrees ----------
// Bitcoin's own rule: each parent is the double SHA-256 of its two children joined together.
export function merkleUp(leaves) {
  const pair = (a, b) => { const c = new Uint8Array(64); c.set(a); c.set(b, 32); return sha256d(c); };
  const lv = [leaves];
  while (lv[lv.length - 1].length > 1) { const p = lv[lv.length - 1], n = []; for (let i = 0; i < p.length; i += 2) n.push(pair(p[i], p[i + 1] ?? p[i])); lv.push(n); }
  return lv; // lv[0] = one fingerprint per payment ... lv[top] = [root]
}
export const merkleTree = (list) => merkleUp(list.map((s) => sha256d(ascii(s))));
function merkle(body, t, onSolved, sfx) {
  const cfg = MERKLE_PUZZLES[t.id]; const N = cfg.txs.length;
  const copy = cfg.txs.slice(); copy[cfg.bad] = cfg.forged;
  const mined = merkleTree(cfg.txs), now = merkleTree(copy); const top = mined.length - 1;
  let level = top, idx = 0, done = false;
  const short = (b) => toHex(b).slice(0, 16) + '…';
  body.appendChild(h(`
    <p>A block header carries one 32-byte fingerprint of every payment in the block: the Merkle root. Somebody changed one payment in this copy after the block was mined, so the roots no longer agree. Follow the half that differs.</p>
    <div class="box mono">root in the header&nbsp; <span class="ok">${short(mined[top][0])}</span><br>root of this copy&nbsp;&nbsp; <span class="bad">${short(now[top][0])}</span></div>
    <div id="mk"></div><p class="dim" id="mm"></p>`));
  const host = body.querySelector('#mk'), msg = body.querySelector('#mm');
  const span = (lv, i) => { const size = 1 << lv, a = i * size + 1, b = a + size - 1; return a === b ? `payment ${a}` : `payments ${a} to ${b}`; };
  const finish = (k) => {
    done = true; if (sfx) sfx('solve'); msg.textContent = '';
    host.innerHTML = ''; host.appendChild(h(`<div class="fact"><p class="ok">Payment ${k + 1} was changed.</p>
      <div class="box mono">mined: ${esc(cfg.txs[k])}<br>copy:&nbsp; <span class="bad">${esc(copy[k])}</span></div>
      <p>One changed digit gave that payment a new fingerprint, which changed its parent, which changed the root. ${top} comparisons found it among ${N} payments. Among 4,096 it would take 12.</p>
      <small>Source: Satoshi Nakamoto, the Bitcoin paper, sections 7 and 8 (Merkle trees)</small></div>`));
    takeButton(body, 'TAKE THE SHARE', onSolved);
  };
  const choose = (k) => {
    if (done) return; const lv = level - 1;
    if (toHex(mined[lv][k]) === toHex(now[lv][k])) { msg.textContent = 'Those two fingerprints agree. The change is on the other side.'; if (sfx) sfx('bad'); return; }
    if (sfx) sfx('tick'); msg.textContent = '';
    if (lv === 0) return finish(k);
    level = lv; idx = k; draw();
  };
  function draw() {
    const lv = level - 1; host.innerHTML = '';
    host.appendChild(h(`<div class="lab">STEP ${top - level + 1} OF ${top} · WHICH HALF NO LONGER AGREES?</div>` + [idx * 2, idx * 2 + 1].map((k, j) => `
      <button class="pick" data-k="${k}"><b>${j ? 'RIGHT' : 'LEFT'} · ${span(lv, k)}</b>${lv === 0 ? `<span class="tx">${esc(copy[k])}</span>` : ''}
      <span class="mono">mined ${short(mined[lv][k])}<br>copy&nbsp; ${short(now[lv][k])}</span></button>`).join('')));
    host.querySelectorAll('.pick').forEach((b) => b.addEventListener('click', () => choose(+b.dataset.k)));
  }
  draw();
  return { update() {}, stop() {}, auto() { while (!done) { const lv = level - 1; const k = toHex(mined[lv][idx * 2]) === toHex(now[lv][idx * 2]) ? idx * 2 + 1 : idx * 2; choose(k); } } };
}

// ---------- reused nonce: two signatures made with the same random number give the key away ----------
// Real ECDSA on the tiny curve: r = x of k×G, s = (z + r×d) ÷ k, everything modulo the curve's size n.
export function nonceCase(id) {
  const cfg = NONCE_PUZZLES[id]; const C = new ToyCurve(cfg.p); const n = C.n;
  const d = 2 + ((id * 11 + 17) % (n - 3)); const Q = C.mul(d);
  const zOf = (m) => { const f = sha256(ascii(m)); return ((f[0] << 8) | f[1]) % n; };
  const sign = (m, k) => { const r = C.mul(k)[0] % n, z = zOf(m); return { m, z, r, s: modn(invn(k, n) * (z + r * d), n), k }; };
  const ok = (g) => g.r !== 0 && g.s !== 0;
  let kR = 2 + ((id * 5) % (n - 4)), sigs = null;
  for (let guard = 0; guard < n * 2; guard++, kR = 2 + ((kR - 1) % (n - 3))) {
    const list = []; const seen = new Set([C.mul(kR)[0]]); let k2 = kR, good = true;
    cfg.msgs.forEach((m, i) => {
      let k = kR;
      if (!cfg.reuse.includes(i)) { let tries = 0; do { k2 = 2 + ((k2 + 6) % (n - 3)); tries++; } while (tries < n * 2 && (seen.has(C.mul(k2)[0]) || !ok(sign(m, k2)))); k = k2; seen.add(C.mul(k2)[0]); }
      const g = sign(m, k); if (!ok(g)) good = false; list.push(g);
    });
    const [a, b] = cfg.reuse;
    if (good && list[a].s !== list[b].s && new Set(list.map((g) => g.r)).size === list.length - 1) { sigs = list; break; }
  }
  if (!sigs) throw new Error('no nonce case for terminal ' + id);
  return { C, n, d, Q, sigs, reuse: cfg.reuse };
}
function nonce(body, t, onSolved, sfx) {
  const { C, n, Q, sigs, reuse } = nonceCase(t.id);
  let picked = [], stage = 0, done = false, kk = 0, dd = 0;
  const pt = (p) => `(${p[0]}, ${p[1]})`;
  body.appendChild(h(`
    <p>Every Bitcoin signature needs a fresh random number, the nonce, used once and thrown away. Its trace is the first half of the signature, r. This wallet signed four payments. Tap the two signatures that were made with the same nonce.</p>
    <div class="box mono">public key Q = ${pt(Q)} · curve y² = x³ + 7 over ${C.p} · all sums below are modulo ${n}</div>
    <div id="ns">${sigs.map((g, i) => `<button class="pick" data-i="${i}"><b>${esc(g.m)}</b><span class="mono">message fingerprint z = ${g.z} · signature r = ${g.r}, s = ${g.s}</span></button>`).join('')}</div>
    <p class="dim" id="nm"></p><div id="nw"></div>`));
  const q = (id) => body.querySelector('#' + id); const btns = [...q('ns').querySelectorAll('.pick')];
  const work = () => {
    const [a, b] = picked.map((i) => sigs[i]); const w = q('nw');
    const steps = [
      ['RECOVER THE NONCE', () => { kk = modn((a.z - b.z) * invn(a.s - b.s, n), n); return `k = (z₁ − z₂) ÷ (s₁ − s₂) = (${a.z} − ${b.z}) ÷ (${a.s} − ${b.s}) = <span class="ok">${kk}</span>`; }],
      ['RECOVER THE KEY', () => { dd = modn((a.s * kk - a.z) * invn(a.r, n), n); return `d = (s₁ × k − z₁) ÷ r = (${a.s} × ${kk} − ${a.z}) ÷ ${a.r} = <span class="ok">${dd}</span>`; }],
      ['CHECK IT AGAINST THE PUBLIC KEY', () => { const P = C.mul(dd); const hit = P && P[0] === Q[0] && P[1] === Q[1]; return `${dd} × G = ${P ? pt(P) : 'nothing'} <span class="${hit ? 'ok' : 'bad'}">${hit ? 'MATCHES Q' : 'does not match Q'}</span>`; }],
    ];
    w.appendChild(h('<div class="box mono" id="nl"></div><div class="row"><button class="btn solid" id="ng"></button></div>'));
    const go = q('ng'), lines = q('nl');
    const next = () => {
      if (stage < steps.length) { lines.innerHTML += (stage ? '<br>' : '') + steps[stage][1](); stage++; if (sfx) sfx('tick'); }
      if (stage < steps.length) { go.textContent = steps[stage][0]; return; }
      go.disabled = true; go.parentNode.remove(); done = true; if (sfx) sfx('solve');
      body.appendChild(h(`<div class="fact"><p class="ok">Two signatures, one repeated number, and the private key falls out with school arithmetic. No quantum computer needed.</p>
        <p>This exact mistake exposed the PlayStation 3 signing key in 2010 and let thieves empty Android Bitcoin wallets in August 2013.</p>
        <small>Source: fail0verflow, 27C3 talk (Dec 2010); bitcoin.org alert, 11 Aug 2013</small></div>`));
      takeButton(body, 'TAKE THE SHARE', onSolved);
    };
    go.textContent = steps[0][0]; go.addEventListener('click', next);
    return next;
  };
  let next = null;
  const pick = (i) => {
    if (next) return;
    picked = picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i].slice(-2);
    btns.forEach((b, j) => b.classList.toggle('on', picked.includes(j)));
    if (picked.length < 2) return;
    if (sigs[picked[0]].r !== sigs[picked[1]].r) { q('nm').textContent = 'Those two have different r values, so different nonces. Look for a matching pair.'; if (sfx) sfx('bad'); picked = []; btns.forEach((b) => b.classList.remove('on')); return; }
    q('nm').textContent = 'Same r, so the same nonce was used twice.'; if (sfx) sfx('tick'); btns.forEach((b) => { b.disabled = true; }); next = work();
  };
  btns.forEach((b, i) => b.addEventListener('click', () => pick(i)));
  return { update() {}, stop() {}, auto() { if (!next) { pick(reuse[0]); pick(reuse[1]); } while (!done) next(); } };
}

// ---------- exposure audit: which coins already show their public key? ----------
function expose(body, t, onSolved, sfx) {
  const cfg = EXPOSE_PUZZLES[t.id]; const items = cfg.order.map((i) => EXPOSE_ITEMS[i]);
  const mark = items.map(() => null); let audits = 0, done = false;
  body.appendChild(h(`
    <p>A quantum attacker cannot start from an address. It needs the public key. Go through the yard's old wallets and mark each one: can anyone reading the chain already see its public key?</p>
    <div id="el">${items.map((it, i) => `<div class="aud" data-i="${i}"><b>${esc(it.name)}</b><span>${esc(it.text)}</span>
      <div class="tog"><button data-v="1">KEY VISIBLE</button><button data-v="0">KEY HIDDEN</button></div><small class="why hide"></small></div>`).join('')}</div>
    <div class="row"><button class="btn solid" id="eg">RUN THE AUDIT</button><span class="dim" id="em"></span></div>`));
  const q = (id) => body.querySelector('#' + id); const cards = [...q('el').children];
  const paint = () => cards.forEach((c, i) => c.querySelectorAll('.tog button').forEach((b) => b.classList.toggle('on', mark[i] !== null && (b.dataset.v === '1') === mark[i])));
  cards.forEach((c, i) => c.querySelector('.tog').addEventListener('click', (e) => { if (done || !e.target.dataset.v) return; mark[i] = e.target.dataset.v === '1'; c.classList.remove('wrong'); if (sfx) sfx('tick'); paint(); }));
  const run = () => {
    if (done) return;
    if (mark.includes(null)) { q('em').textContent = 'Mark all six first.'; return; }
    const wrong = items.map((it, i) => it.exposed !== mark[i]); const n = wrong.filter(Boolean).length;
    if (n) { audits++; if (sfx) sfx('bad'); q('em').textContent = `${n} of ${items.length} ${n === 1 ? 'is' : 'are'} marked wrong.`; cards.forEach((c, i) => c.classList.toggle('wrong', audits >= 2 && wrong[i])); return; }
    done = true; if (sfx) sfx('solve'); q('eg').parentNode.remove();
    cards.forEach((c, i) => { const w = c.querySelector('.why'); w.textContent = items[i].why; w.classList.remove('hide'); c.querySelectorAll('.tog button').forEach((b) => { b.disabled = true; }); });
    body.appendChild(h(`<div class="fact"><p class="ok">Four of the six already show their key. Hashed addresses stay hidden only until the first spend, which is why reusing an address is the habit to drop.</p><small>Source: ${esc(EXPOSE_SOURCE)}</small></div>`));
    takeButton(body, 'TAKE THE SHARE', onSolved);
  };
  q('eg').addEventListener('click', run);
  return { update() {}, stop() {}, auto() { items.forEach((it, i) => { mark[i] = it.exposed; }); paint(); run(); } };
}

export function openPuzzle(body, t, onSolved, sfx) { return ({ pow, xor, key, merkle, nonce, expose, ...MORE_PUZZLES })[t.kind](body, t, onSolved, sfx); }
export const PUZZLE_TITLE = { pow: 'PROOF OF WORK', xor: 'BROADCAST DECODE', key: 'KEY SEARCH', merkle: 'TAMPERED BLOCK', nonce: 'REUSED NONCE', expose: 'EXPOSURE AUDIT', ...MORE_TITLES };

// ---------- the vault door: rebuild the key from four shares ----------
export function vaultPanel(body, shares, lockHash, onOpen, sfx) {
  const mine = shares.slice(0, THRESHOLD);
  body.appendChild(h(`
    <p>The lock shows only a fingerprint of its key:</p><div class="box mono">sha-256 = ${lockHash}</div>
    <div class="lab">YOUR SHARES</div><div class="box mono">${mine.map((s) => `#${String(s.x).padStart(2, '0')} ${fieldHex(s.y)}`).join('<br>')}</div>
    <div class="row"><button class="btn solid" id="vr">REBUILD THE KEY</button><span class="dim">Shamir's secret sharing: four points fix one curve, and the key is where it crosses zero.</span></div><div id="vo"></div>`));
  body.querySelector('#vr').addEventListener('click', (e) => {
    e.target.disabled = true; const secret = combine(mine); const hash = commitment(secret); const ok = hash === lockHash; if (sfx) sfx(ok ? 'solve' : 'bad');
    body.querySelector('#vo').appendChild(h(`<div class="box mono">key = <span class="ok">${fieldHex(secret)}</span><br>sha-256 = ${hash}<br><span class="${ok ? 'ok' : 'bad'}">${ok ? 'MATCHES THE LOCK' : 'does not match'}</span></div>`));
    if (ok) { const b = takeButton(body.querySelector('#vo'), 'OPEN THE VAULT', () => onOpen(secret, hash)); b.id = 'vopen'; }
  });
}
