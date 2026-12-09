// Everything drawn over the game: the board, the feed, prompts, dialogue, the terminal panel.
import { GAME_TITLE, GAME_TAGLINE, VERSION } from './config.js';
import { THRESHOLD, TOTAL, FACTS } from './data.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export class UI {
  constructor() {
    this.modal = null; this.onClose = null; this.marks = [];
    $('gname').innerHTML = esc(GAME_TITLE).replace(/(\d+)/, '<span>$1</span>');
    $('gtag').textContent = GAME_TAGLINE;
    $('gfoot').textContent = `v${VERSION} · first playable district · The year 2030 here is fiction. The maths in every terminal is real.`;
    $('need').textContent = `any ${THRESHOLD} of ${TOTAL} shares rebuild the key`;
    const slots = $('slots'); for (let i = 0; i < TOTAL; i++) slots.appendChild(document.createElement('i'));
    $('pclose').addEventListener('click', () => this.closePanel(true));
    $('dialog').addEventListener('pointerdown', (e) => { e.preventDefault(); this.advance(); });
  }
  get busy() { return !!this.modal; }
  setModal(m) { this.modal = m; document.body.classList.toggle('modal', !!m); }

  loading(p) { $('lbar').style.width = Math.round(p * 100) + '%'; }
  loaded() { $('loading').classList.add('hide'); }
  title(show) { $('title').classList.toggle('hide', !show); document.body.classList.toggle('title', show); }

  board(humans, machines, owners) {
    $('hN').textContent = humans; $('mN').textContent = machines;
    const s = $('slots').children; owners.forEach((o, i) => { s[i].className = o === 1 ? 'you' : o === 2 ? 'them' : o === 3 ? 'work' : ''; });
  }
  objective(t, s) { $('objT').textContent = t; $('objS').textContent = s || ''; }
  feed(text, cls = '') {
    const f = $('feed'), d = document.createElement('div'); d.textContent = text; d.className = cls; f.prepend(d);
    while (f.children.length > 4) f.lastChild.remove();
    setTimeout(() => d.classList.add('old'), 9000); setTimeout(() => d.remove(), 9800);
  }
  prompt(text, pos) {
    const p = $('prompt');
    if (!text || this.modal) { p.classList.add('hide'); $('act').classList.remove('live'); return; }
    p.innerHTML = `<kbd>E</kbd>${esc(text)}`; p.classList.remove('hide'); p.style.left = Math.round(pos.x) + 'px'; p.style.top = Math.round(pos.y) + 'px';
    $('act').classList.add('live'); $('act').textContent = text.split(' ')[0].toUpperCase();
  }
  // floating labels: [{ x, y, text, cls }] and progress bars [{ x, y, p }]
  overlay(labels) {
    const host = $('marks'); let i = 0;
    for (const l of labels) {
      let el = this.marks[i]; if (!el) { el = document.createElement('div'); host.appendChild(el); this.marks[i] = el; }
      el.className = l.bar !== undefined ? 'bar' : (l.cls || 'tag');
      if (l.bar !== undefined) { if (!el.firstChild || el.firstChild.tagName !== 'I') el.innerHTML = '<i></i>'; el.firstChild.style.width = Math.round(l.bar * 100) + '%'; } else if (el.textContent !== l.text) el.textContent = l.text;
      el.style.left = Math.round(l.x) + 'px'; el.style.top = Math.round(l.y) + 'px'; el.style.display = this.modal === 'panel' ? 'none' : 'block'; i++;
    }
    for (; i < this.marks.length; i++) this.marks[i].style.display = 'none';
  }

  // ---- dialogue ----
  say(lines, done) { this.lines = lines.slice(); this.dlgDone = done; this.setModal('dialog'); $('dialog').classList.remove('hide'); this.advance(); }
  advance() {
    if (this.modal !== 'dialog') return;
    const l = this.lines.shift();
    if (!l) { $('dialog').classList.add('hide'); this.setModal(null); const d = this.dlgDone; this.dlgDone = null; if (d) d(); return; }
    $('dialog').querySelector('.who').textContent = l[0]; $('dialog').querySelector('.txt').textContent = l[1];
    $('dialog').querySelector('.more').textContent = this.lines.length ? 'tap or E · next' : 'tap or E · close';
  }

  // ---- terminal panel ----
  openPanel(title, sub, onClose) {
    $('ptitle').textContent = title; $('psub').textContent = sub || ''; $('pbody').innerHTML = '';
    $('panel').classList.remove('hide'); this.setModal('panel'); this.onClose = onClose || null;
    return $('pbody');
  }
  closePanel(byUser = false) {
    if (this.modal !== 'panel') return;
    $('panel').classList.add('hide'); this.setModal(null);
    const c = this.onClose; this.onClose = null; if (c) c(byUser);
  }
  back() { if (this.modal === 'panel') this.closePanel(true); else if (this.modal === 'dialog') this.advance(); }

  facts(id) {
    const f = FACTS[id]; const body = this.openPanel(f.title, 'RESEARCH BOARD · REAL, WITH SOURCES');
    body.innerHTML = f.lines.map(([t, s]) => `<div class="fact"><p>${esc(t)}</p><small>Source: ${esc(s)}</small></div>`).join('') +
      '<p class="dim">These lines are real findings as of December 2026. The story around them is fiction.</p>';
  }

  ending(win, info, onAgain) {
    const e = $('end'); this.setModal('end');
    e.innerHTML = `<h1>${win ? 'KEY REBUILT' : 'THE MACHINES GOT THERE FIRST'}</h1>
      <p>${win ? 'Four shares, one key. The yard vault is open.' : `${esc(info.by)} rebuilt the key from four shares and opened the vault.`}</p>
      <div class="mono">key ${esc(info.key)}<br>sha-256 ${esc(info.hash)}<br>${info.match ? 'matches the lock commitment' : ''}</div>
      <p>Humans ${info.h} · Machines ${info.m} · ${esc(info.time)}</p>
      ${info.used && info.used.length ? `<p class="used">Real tools you used: ${esc(info.used.join(' · '))}</p>` : ''}
      <button class="btn solid" id="again">PLAY AGAIN</button>
      <small>District 1 of the hunt. No prize is attached to this build.</small>`;
    e.classList.remove('hide'); $('again').addEventListener('click', onAgain);
  }
}

// What a terminal's CRT shows in the world (64 x 48 canvas, drawn again every half second).
export function drawScreen(t, time) {
  const g = t.canvas.getContext('2d'); const W = 64, H = 48;
  const mine = t.owner === 1, theirs = t.owner === 2, working = t.worker && !t.owner;
  g.fillStyle = theirs ? '#2a0806' : '#03170d'; g.fillRect(0, 0, W, H);
  g.fillStyle = theirs ? '#ff5a44' : working ? '#f4a63c' : mine ? '#2fc272' : '#63ffa6';
  if (mine || theirs) {
    for (let y = 6; y < H - 6; y += 4) g.fillRect(8, y, W - 16, 1);
    g.fillRect(8, 6, 1, H - 12); g.fillRect(W - 9, 6, 1, H - 12);
  } else {
    // rows of data blocks; a cursor line walks down
    let s = (t.id * 7919 + Math.floor(time * 2) * 31) >>> 0;
    for (let y = 4; y < H - 6; y += 5) for (let x = 4; x < W - 6;) { s = (s * 1103515245 + 12345) >>> 0; const w = 2 + ((s >>> 16) % 7); if ((s >>> 8) % 5) g.fillRect(x, y, w, 3); x += w + 2; }
    if (working) { g.fillStyle = '#03170d'; g.fillRect(6, H - 12, W - 12, 7); g.fillStyle = '#f4a63c'; g.fillRect(7, H - 11, Math.round((W - 14) * t.progress), 5); }
  }
  t.tex.needsUpdate = true;
}
