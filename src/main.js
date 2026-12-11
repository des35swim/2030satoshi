// 2030 SATOSHI — slice 1, "The Relay Yard". Boot, game state and the main loop.
import * as THREE from 'three';
import { VERSION } from './config.js';
import { PixelRenderer } from './pixel.js';
import { Assets, YARD_MODELS, CHAR_MODELS } from './assets.js';
import { buildWorld, resolve, NavGrid, BOUNDS } from './world.js';
import { Input } from './input.js';
import { UI, drawScreen } from './ui.js';
import { Sound } from './audio.js';
import { Rivals } from './agents.js';
import { openPuzzle, PUZZLE_TITLE, vaultPanel } from './puzzles.js';
import { randomField, split, commitment, fieldHex } from './crypto.js';
import { THRESHOLD, TOTAL, INTRO, JUNE_IDLE, PHISH, USED } from './data.js';

const qs = new URLSearchParams(location.search);
const phone = matchMedia('(pointer: coarse)').matches || innerWidth < 600;
const ui = new UI(), input = new Input(), sound = new Sound();
const px = new PixelRenderer(document.getElementById('c'));
if (qs.get('zoom')) { px.zoom = +qs.get('zoom'); px.applyFrustum(); }

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a1410');
// light: a low warm sun, dark green everywhere it does not reach
const hemi = new THREE.HemisphereLight('#6fa3a6', '#1c2c1a', 0.42); scene.add(hemi);
const SUN_DIR = new THREE.Vector3(0.74, 0.62, 0.26).normalize();
const sun = new THREE.DirectionalLight('#ffd296', 4.4); scene.add(sun, sun.target);
sun.castShadow = true; const SH = phone ? 1536 : 2048, SR = 30;
sun.shadow.mapSize.set(SH, SH); Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 1, far: 220 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
const sunRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN_DIR).normalize(), sunUp = new THREE.Vector3().crossVectors(SUN_DIR, sunRight).normalize();
function aimSun(focus) { // follow the view, moving in whole shadow texels so shadows do not crawl
  const tx = (SR * 2) / SH; const a = Math.round(focus.dot(sunRight) / tx) * tx, b = Math.round(focus.dot(sunUp) / tx) * tx, c = focus.dot(SUN_DIR);
  sun.target.position.set(0, 0, 0).addScaledVector(sunRight, a).addScaledVector(sunUp, b).addScaledVector(SUN_DIR, c);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 110); sun.target.updateMatrixWorld();
}
// a small pool of point lights that sits on the nearest glowing things (screens, lamps)
const POOL = phone ? 4 : 6; const pool = [];
for (let i = 0; i < POOL; i++) { const l = new THREE.PointLight('#57ffa3', 0, 7.5, 1.6); scene.add(l); pool.push({ l, src: null }); }

const G = (window.__game = { state: 'loading', time: 0, ui, px, scene, version: VERSION, humanShares: [], machineShares: [], vaultRunner: null, rivalSlow: +(qs.get('slow') || 1), frames: 0 });
let seed = 20301207; G.rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
G.sfx = (n) => sound.play(n);

const A = new Assets();
G.makeActor = (name, o = {}) => {
  const ch = A.character(name); const s = o.scale ?? (o.height / ch.height);
  ch.root.scale.multiplyScalar(s); const g = new THREE.Group(); g.add(ch.root); if (o.height) ch.root.position.y = -ch.minY * s; scene.add(g);
  if (o.tint) ch.root.traverse((m) => { if (m.isMesh && m.material && /main/i.test(m.material.name)) { m.material = m.material.clone(); m.material.color.set(o.tint); } });
  const actor = { g, ch, cur: null, yaw: 0,
    play(n, fade = 0.2, ts = 1) {
      const act = ch.actions[n]; if (!act) return; act.timeScale = ts; if (actor.cur === n) return;
      const once = /^(no|yes|thumbsup|punch|wave|jump)$/.test(n); act.reset(); act.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); act.clampWhenFinished = once;
      if (actor.cur && ch.actions[actor.cur]) act.crossFadeFrom(ch.actions[actor.cur], fade, false); act.play(); actor.cur = n;
    },
    face(dx, dz, dt) { const t = Math.atan2(dx, dz); if (dt === undefined) actor.yaw = t; else { let d = t - actor.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); actor.yaw += d * Math.min(1, dt * 11); } g.rotation.y = actor.yaw; },
  };
  return actor;
};

let W, player, june, rivals, puzzle = null, secret, lockHash, shares, nearest = null, stepT = 0, screenT = 0, poolT = 0, startedAt = 0;
const camTarget = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
const ground = new THREE.Vector3(-px.back.x, 0, -px.back.z).normalize(); // "up the screen" along the ground

async function boot() {
  await Promise.all([A.load([...YARD_MODELS, ...CHAR_MODELS].map((n) => (phone && n === 'jacaranda_tree' ? 'jacaranda_tree_lite' : n)), (p) => ui.loading(p)), document.fonts.ready]);
  W = G.W = buildWorld(scene, A, { density: phone ? 0.5 : 1, lite: phone });
  G.nav = new NavGrid(W);
  player = G.player = G.makeActor('char_hunter', { height: 1.62 }); player.g.position.set(W.spawn.x, 0, W.spawn.z); player.play('idle'); player.face(1, -1);
  june = G.makeActor('char_contact', { height: 1.72 }); june.g.position.set(W.contact.x, 0, W.contact.z); june.play('idle'); june.face(Math.sin(W.contact.rot * Math.PI / 180), Math.cos(W.contact.rot * Math.PI / 180));
  W.contact.head = new THREE.Vector3(W.contact.x, 2.0, W.contact.z);
  W.circles.push({ x: W.contact.x, z: W.contact.z, r: 0.35 });
  newRound();
  for (const t of W.terminals) drawScreen(t, 0);
  ui.loaded(); ui.title(true); G.state = 'title';
  camTarget.set(14, 1, -17);
  if (qs.get('auto')) start(true);
  if (qs.get('cam')) { const [x, z] = qs.get('cam').split(',').map(Number); G.freeCam = new THREE.Vector3(x, 1, z); }
  requestAnimationFrame(loop);
  console.log('QA ' + JSON.stringify({ built: W.stats, terminals: W.terminals.length, version: VERSION }));
}

function newRound() {
  secret = randomField(); shares = split(secret, THRESHOLD, TOTAL); lockHash = commitment(secret); G.lockHash = lockHash;
  G.humanShares = []; G.machineShares = []; G.vaultRunner = null; G.phished = false; G.lastClaim = 0; G.used = new Set();
  for (const t of W.terminals) { t.owner = null; t.worker = null; t.progress = 0; }
  W.vault.open = 0; W.vault.progress = 0; W.vault.opening = false; W.vault.door.position.y = 0;
  if (rivals) for (const r of rivals.list) scene.remove(r.a.g);
  rivals = G.rivals = new Rivals(G);
  board();
}
function board() {
  const owners = W.terminals.slice().sort((a, b) => a.id - b.id).map((t) => (t.owner ? t.owner : t.worker ? 3 : 0));
  ui.board(G.humanShares.length, G.machineShares.length, owners);
  const n = G.humanShares.length;
  if (n >= THRESHOLD) ui.objective('Take the key to the vault', 'the door at the north end of the road');
  else ui.objective(`Find ${THRESHOLD - n} more share${THRESHOLD - n === 1 ? '' : 's'}`, 'green screens still hold one');
}
G.claim = (t, side, by) => {
  if (t.owner) return; t.owner = side; t.worker = null; const sh = shares[t.id - 1];
  if (side === 1) { G.humanShares.push(sh); G.lastClaim = G.time; G.used.add(t.kind); ui.feed(`You took share #${String(t.id).padStart(2, '0')} at ${t.name}`, 'you'); }
  else { G.machineShares.push(sh); ui.feed(`${by.name} took share #${String(t.id).padStart(2, '0')} at ${t.name}`, 'them'); sound.play('rival');
    if (puzzle && puzzle.t === t) { ui.closePanel(); ui.feed('That terminal is empty now', 'them'); } }
  drawScreen(t, G.time); board();
};
G.finish = (win, by) => {
  if (G.state === 'end') return; G.state = 'end'; W.vault.opening = true; sound.play('door'); if (ui.modal === 'panel') ui.closePanel();
  const s = Math.round(G.time - startedAt); if (win) G.used.add('vault');
  const info = { used: [...G.used].map((k) => USED[k]), key: fieldHex(secret), hash: lockHash, match: true, h: G.humanShares.length, m: G.machineShares.length, by: by ? by.name : 'You', time: `${Math.floor(s / 60)} min ${s % 60} s` };
  setTimeout(() => { sound.play(win ? 'solve' : 'lost'); ui.ending(win, info, () => { document.getElementById('end').classList.add('hide'); ui.setModal(null); player.g.position.set(W.spawn.x, 0, W.spawn.z); newRound(); startedAt = G.time; G.state = 'play'; }); }, 2600);
};

function start(skipIntro) {
  if (G.state !== 'title') return; sound.unlock(); ui.title(false); G.state = 'play'; startedAt = G.time;
  if (!skipIntro) ui.say(INTRO, () => { startedAt = G.time; });
}
document.getElementById('title').addEventListener('pointerdown', () => start(false));
input.onAny = () => { sound.unlock(); if (G.state === 'title') start(false); };
input.onBack = () => ui.back();
input.onAction = () => {
  if (G.state !== 'play') return;
  if (ui.modal === 'dialog') { sound.play('talk'); return ui.advance(); }
  if (ui.busy || !nearest) return;
  const n = nearest; sound.play('open');
  if (n.type === 'terminal') {
    const t = n.ref; if (t.owner) return;
    const body = ui.openPanel(PUZZLE_TITLE[t.kind], `${t.name} · SHARE #${String(t.id).padStart(2, '0')}`, () => { if (puzzle) puzzle.p.stop(); puzzle = null; });
    puzzle = { t, p: openPuzzle(body, t, () => { ui.closePanel(); G.claim(t, 1); sound.play('solve'); }, G.sfx) };
  } else if (n.type === 'board') ui.facts(n.ref.id);
  else if (n.type === 'june') ui.say([['JUNE', JUNE_IDLE[Math.floor(G.rand() * JUNE_IDLE.length)]]]);
  else if (n.type === 'vault') {
    if (G.humanShares.length < THRESHOLD) return ui.say([['VAULT LOCK', `The lock wants one key. You hold ${G.humanShares.length} of the ${THRESHOLD} shares it takes to rebuild it.`]]);
    const body = ui.openPanel('THE YARD VAULT', 'REBUILD THE KEY');
    vaultPanel(body, G.humanShares, lockHash, () => { ui.closePanel(); G.finish(true); }, G.sfx);
  }
};
// ---- the phishing message: once a round, a machine types June's name and asks for a share ----
function phish(force) {
  if (G.state !== 'play' || ui.busy || !G.humanShares.length || (G.phished && !force)) return false;
  G.phished = true; sound.play('rival');
  const sender = rivals.list[Math.floor(G.rand() * rivals.list.length)];
  const sh = G.humanShares[G.humanShares.length - 1]; const t = W.terminals.find((x) => x.id === Number(sh.x)); const id = String(t.id).padStart(2, '0');
  let answered = false;
  const ignore = () => { if (answered) return; answered = true; ui.feed('Phishing message ignored', 'you'); ui.say([['JUNE', PHISH.june]]); };
  const body = ui.openPanel('INCOMING MESSAGE', 'OPEN BAND · SENDER SHOWS AS "JUNE"', () => ignore());
  body.innerHTML = `<div class="box"><p style="margin:0">JUNE: ${PHISH.text(id)}</p></div><div class="row"><button class="btn" id="phy">READ OUT SHARE #${id}</button><button class="btn" id="phn">IGNORE IT</button></div><div id="pho"></div>`;
  body.querySelector('#phn').addEventListener('click', () => ui.closePanel(true));
  body.querySelector('#phy').addEventListener('click', () => {
    if (answered) return; answered = true; sound.play('lost');
    G.humanShares = G.humanShares.filter((x) => x !== sh); G.machineShares.push(sh); t.owner = 2; drawScreen(t, G.time); board();
    ui.feed(`${sender.name} took share #${id}: you read it out`, 'them');
    body.querySelector('.row').remove();
    body.querySelector('#pho').innerHTML = `<div class="fact"><p class="bad">Share #${id} is gone.</p><p>${PHISH.lesson(sender.name)}</p></div><div class="row"><button class="btn solid" id="phc">CLOSE</button></div>`;
    body.querySelector('#phc').addEventListener('click', () => ui.closePanel(true));
  });
  return true;
}
G.phishOn = qs.get('phish') !== 'off';
G.phish = () => phish(true);                                  // test hooks
G.solve = () => { if (puzzle) puzzle.p.auto(); };
G.wrongTry = () => (puzzle && puzzle.p.wrong ? puzzle.p.wrong() : null); // does one wrong thing through the real buttons; true if it was refused
G.tp = (x, z) => { player.g.position.set(x, 0, z); camTarget.set(x, 1, z); };
G.start = start;

function findNearest() {
  const p = player.g.position; let best = null, bd = 1.55;
  const test = (type, ref, x, z, head, label, r = 1.55) => { const d = Math.hypot(x - p.x, z - p.z); if (d < Math.min(bd, r)) { bd = d; best = { type, ref, head, label }; } };
  for (const t of W.terminals) if (!t.owner) test('terminal', t, t.use.x, t.use.z, t.head, 'Use terminal');
  for (const b of W.boards) test('board', b, b.use.x, b.use.z, b.head, 'Read board');
  test('june', june, W.contact.x, W.contact.z, W.contact.head, 'Talk', 1.7);
  if (!W.vault.opening) test('vault', W.vault, W.vault.use.x, W.vault.use.z, W.vault.head, G.humanShares.length >= THRESHOLD ? 'Rebuild key' : 'Inspect lock', 2.4);
  return best;
}

function updatePlayer(dt) {
  const ax = ui.busy || G.state !== 'play' ? { x: 0, y: 0, run: false } : input.axis();
  const len = Math.hypot(ax.x, ax.y); const p = player.g.position;
  if (len > 0.12) {
    const speed = (ax.run ? 4.3 : 2.9) * Math.min(1, len);
    const dx = px.right.x * ax.x - ground.x * ax.y, dz = px.right.z * ax.x - ground.z * ax.y;
    const n = Math.hypot(dx, dz) || 1; p.x += (dx / n) * speed * dt; p.z += (dz / n) * speed * dt; resolve(W, p, 0.32);
    player.face(dx, dz, dt); player.play('walk', 0.15, ax.run ? 2.5 : 1.9);
    stepT -= dt * (ax.run ? 1.5 : 1); if (stepT <= 0) { stepT = 0.34; sound.play('step'); }
  } else player.play('idle', 0.2, 1);
}

let lightOrder = null;
function updateLights() {
  const c = camTarget;
  if (!lightOrder) lightOrder = W.lights.map((s) => ({ s, d: 0 }));
  for (let i = 0; i < lightOrder.length; i++) {
    const e = lightOrder[i]; e.d = Math.hypot(e.s.x - c.x, e.s.z - c.z);
  }
  lightOrder.sort((a, b) => a.d - b.d);
  for (let i = 0; i < POOL; i++) {
    const slot = pool[i], e = lightOrder[i]; if (!e) { slot.l.intensity = 0; continue; }
    const s = e.s; slot.l.position.set(s.x, s.y, s.z);
    const col = s.t ? (s.t.owner === 2 ? '#ff5a44' : s.t.owner === 1 ? '#2fc272' : s.t.worker ? '#f4a63c' : '#57ffa3') : s.color;
    slot.l.color.set(col); slot.l.intensity = s.power * THREE.MathUtils.clamp(1.6 - e.d / 15, 0, 1) * (s.t && s.t.owner === 1 ? 0.4 : 1);
  }
}

const labels = [];
const projPt = { x: 0, y: 0 };
const goalBuf = [];
function updateOverlay() {
  if (G.state !== 'play') { if (labels.length) { labels.length = 0; ui.overlay(labels); } return; }
  labels.length = 0; const w = innerWidth, h = innerHeight; const p = player.g.position;
  const on = (v, m = 0) => { const s = px.project(v, projPt); return s.x > m && s.x < w - m && s.y > m && s.y < h - m ? s : null; };
  for (const t of W.terminals) if (t.worker && !t.owner) { const s = on(t.head); if (s) labels.push({ x: s.x, y: s.y, bar: t.progress }); }
  for (const r of rivals.list) { const s = on(tmp.copy(r.a.g.position).setY(2.0)); if (s) labels.push({ x: s.x, y: s.y, text: r.name, cls: 'tag' }); }
  const sj = on(tmp.set(W.contact.x, 2.05, W.contact.z)); if (sj && !nearest) labels.push({ x: sj.x, y: sj.y, text: 'JUNE', cls: 'tag' });
  if (W.vault.progress > 0 && !W.vault.opening) { const s = on(W.vault.head); if (s) labels.push({ x: s.x, y: s.y, bar: W.vault.progress }); }
  // edge markers: the three nearest terminals that still hold a share (or the vault once you can open it)
  goalBuf.length = 0;
  if (G.humanShares.length >= THRESHOLD) {
    goalBuf.push({ head: W.vault.head, x: W.vault.x, z: W.vault.z, cls: 'mk vault', name: 'VAULT', d: 0 });
  } else {
    for (const t of W.terminals) if (!t.owner) goalBuf.push({ head: t.head, x: t.x, z: t.z, cls: t.worker ? 'mk them' : 'mk', name: '', d: Math.hypot(t.x - p.x, t.z - p.z) });
    goalBuf.sort((a, b) => a.d - b.d);
    if (goalBuf.length > 3) goalBuf.length = 3;
  }
  for (let i = 0; i < goalBuf.length; i++) {
    const g = goalBuf[i];
    const s = px.project(g.head, projPt); const m = 26, top = 78;
    if (s.x > m && s.x < w - m && s.y > top && s.y < h - m) continue;
    const cx = w / 2, cy = h / 2; let dx = s.x - cx, dy = s.y - cy; const k = Math.min((cx - m) / Math.abs(dx || 1), ((dy < 0 ? cy - top : cy - m)) / Math.abs(dy || 1));
    labels.push({ x: cx + dx * k, y: cy + dy * k, text: `${g.name ? g.name + ' ' : ''}${Math.round(Math.hypot(g.x - p.x, g.z - p.z))}m`, cls: g.cls });
  }
  ui.overlay(labels);
}

let lastT = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; G.time += dt; G.frames++;
  if (G.state === 'play' || G.state === 'end') {
    updatePlayer(dt);
    if (G.state === 'play' && !(ui.modal === 'dialog' && G.time - startedAt < 1)) rivals.update(dt);
    if (puzzle) puzzle.p.update(dt);
    if (G.phishOn && !G.phished && G.state === 'play' && G.humanShares.length >= 2 && G.humanShares.length < THRESHOLD && !ui.busy && G.time - G.lastClaim > 7) phish();
    nearest = G.state === 'play' && !ui.busy ? findNearest() : null;
    if (nearest) { const s = px.project(nearest.head, projPt); ui.prompt(nearest.label, s); } else ui.prompt(null);
    const v = W.vault; if (v.opening && v.open < 1) { v.open = Math.min(1, v.open + dt / 2.4); v.door.position.y = v.open * 3.7; }
  }
  // animation
  player.ch.mixer.update(dt); june.ch.mixer.update(dt); for (const r of rivals.list) r.a.ch.mixer.update(dt);
  // camera
  if (G.freeCam) camTarget.copy(G.freeCam);
  else if (G.state === 'title') camTarget.set(15 + Math.sin(G.time * 0.05) * 8, 1, -17 + Math.cos(G.time * 0.037) * 6); // drift over the rig rows
  else { tmp.copy(player.g.position); tmp.y = 1.0; tmp.x = THREE.MathUtils.clamp(tmp.x, -BOUNDS + 2, BOUNDS - 2); camTarget.lerp(tmp, 1 - Math.exp(-dt * 6)); }
  px.target.copy(camTarget); aimSun(camTarget);
  poolT -= dt; if (poolT <= 0) { poolT = 0.2; updateLights(); board(); }
  screenT -= dt; if (screenT <= 0) { screenT = 0.5; for (const t of W.terminals) if (!t.owner && Math.hypot(t.x - camTarget.x, t.z - camTarget.z) < 34) drawScreen(t, G.time); }
  sound.setHum(Math.max(0, 1 - Math.hypot(camTarget.x - 15, camTarget.z + 17) / 22));
  px.render(scene, G.time);
  updateOverlay();
  if (G.frames === 3) window.__ready = true;
}
boot().catch((e) => { console.error('boot failed', e); document.querySelector('#loading p').textContent = 'COULD NOT LOAD: ' + e.message; });
