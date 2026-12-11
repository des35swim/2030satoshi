// The AI rivals. They live in the yard on fixed rules (no paid model behind them): pick a
// free terminal, walk to it, work on it for a while, take the share, go again. When the
// machines hold enough shares, one of them walks to the vault.
import { RIVALS, RIVAL_WORK, THRESHOLD } from './data.js';

export class Rivals {
  constructor(game) {
    this.g = game; this.list = [];
    RIVALS.forEach((r, i) => {
      const a = game.makeActor('agent_robot', { scale: 0.36, tint: r.color });
      a.g.position.set(r.start.x, 0, r.start.z);
      this.list.push({ ...r, i, a, state: 'wait', timer: r.delay, path: [], target: null, work: 0, need: 0, speed: 1.75 + i * 0.1 });
      a.play('idle');
    });
  }
  reset() {
    for (const r of this.list) {
      r.a.g.position.set(r.start.x, 0, r.start.z);
      r.state = 'wait'; r.timer = r.delay; r.path = []; r.target = null; r.goal = null; r.work = 0; r.need = 0;
      r.a.play('idle', 0);
    }
  }
  free(t, me) { return !t.owner && !this.list.some((r) => r !== me && r.target === t); }
  choose(r) {
    const p = r.a.g.position; let best = null, bs = 1e9;
    for (const t of this.g.W.terminals) {
      if (!this.free(t, r)) continue;
      const d = Math.hypot(t.use.x - p.x, t.use.z - p.z) * (0.75 + this.g.rand() * 0.5);
      if (d < bs) { bs = d; best = t; }
    }
    return best;
  }
  go(r, x, z) { const p = r.a.g.position; r.path = this.g.nav.path(p.x, p.z, x, z); r.state = 'walk'; r.a.play('walking', 0.2, 1.25); }
  update(dt) {
    const G = this.g;
    for (const r of this.list) {
      const p = r.a.g.position;
      if (r.state === 'wait') {
        r.timer -= dt; if (r.timer > 0) continue;
        if (G.machineShares.length >= THRESHOLD && !G.vaultRunner) { G.vaultRunner = r; r.target = null; r.goal = 'vault'; this.go(r, G.W.vault.use.x + (r.i - 1) * 0.8, G.W.vault.use.z + 0.4); G.ui.feed(`${r.name} is carrying four shares to the vault`, 'them'); G.sfx('rival'); continue; }
        const t = this.choose(r);
        if (!t) { r.timer = 2; r.a.play('idle'); continue; }
        r.target = t; r.goal = 'terminal'; this.go(r, t.use.x, t.use.z);
      } else if (r.state === 'walk') {
        if (r.goal === 'terminal' && (r.target.owner || !this.free(r.target, r))) { r.target = null; r.state = 'wait'; r.timer = 0.6; r.a.play('no', 0.15); continue; }
        const w = r.path[0];
        if (!w) {
          if (r.goal === 'vault') { r.state = 'vault'; r.work = 0; r.need = 9; r.a.play('punch', 0.2, 0.6); r.a.face(G.W.vault.x - p.x, G.W.vault.z - p.z); continue; }
          const t = r.target; r.state = 'work'; r.work = 0; const [a, b] = RIVAL_WORK[t.kind]; r.need = (a + G.rand() * (b - a)) * G.rivalSlow;
          t.worker = r; t.progress = 0; r.a.play('idle', 0.25); r.a.face(t.x - p.x, t.z - p.z);
          G.ui.feed(`${r.name} started on ${t.name}`, 'them'); continue;
        }
        const dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz), stepLen = r.speed * dt;
        if (d <= stepLen) { p.x = w.x; p.z = w.z; r.path.shift(); } else { p.x += (dx / d) * stepLen; p.z += (dz / d) * stepLen; r.a.face(dx, dz, dt); }
      } else if (r.state === 'work') {
        const t = r.target;
        if (t.owner) { t.worker = null; r.target = null; r.state = 'wait'; r.timer = 1.2; r.a.play('no', 0.15); continue; }
        r.work += dt; t.progress = Math.min(1, r.work / r.need);
        if (r.work >= r.need) { t.worker = null; r.target = null; r.state = 'wait'; r.timer = 2.2; r.a.play('thumbsup', 0.15); G.claim(t, 2, r); }
      } else if (r.state === 'vault') {
        r.work += dt; G.W.vault.progress = Math.min(1, r.work / r.need);
        if (r.work >= r.need) { r.state = 'done'; r.a.play('dance', 0.3); G.finish(false, r); }
      }
    }
  }
}
