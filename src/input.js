// Keyboard + mouse on desktop, a thumb stick and one action button on phones.
export class Input {
  constructor() {
    this.keys = new Set(); this.move = { x: 0, y: 0 }; this.run = false; this.touch = false;
    this.onAction = null; this.onAny = null; this.enabled = true;
    addEventListener('keydown', (e) => {
      if (e.repeat) return; const k = e.key.toLowerCase(); this.keys.add(k);
      if (this.onAny) this.onAny();
      if ((k === 'e' || k === 'enter' || k === ' ') && this.onAction) { this.onAction(); if (k === ' ' && !document.body.classList.contains('modal')) e.preventDefault(); }
      if (k === 'escape' && this.onBack) this.onBack();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    const stick = document.getElementById('stick'), nub = document.getElementById('nub'), zone = document.getElementById('stickzone');
    let id = null, ox = 0, oy = 0;
    const end = () => { id = null; this.move.x = this.move.y = 0; this.run = false; stick.classList.remove('on'); };
    const clearAll = () => { this.keys.clear(); end(); };
    addEventListener('blur', clearAll);
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearAll(); });
    zone.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      this.touch = true; document.body.classList.add('touch'); if (this.onAny) this.onAny();
      id = e.pointerId; ox = e.clientX; oy = e.clientY; zone.setPointerCapture(id);
      stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; stick.classList.add('on'); nub.style.transform = 'translate(-50%,-50%)';
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      let dx = e.clientX - ox, dy = e.clientY - oy; const d = Math.hypot(dx, dy), max = 46;
      if (d > max) { dx *= max / d; dy *= max / d; }
      nub.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      this.move.x = dx / max; this.move.y = dy / max; this.run = d > max * 1.5;
    });
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    const act = document.getElementById('act');
    act.addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.pointerType !== 'mouse') { this.touch = true; document.body.classList.add('touch'); } if (this.onAny) this.onAny(); if (this.onAction) this.onAction(); });
    if (matchMedia('(pointer: coarse)').matches) { this.touch = true; document.body.classList.add('touch'); }
  }
  // movement in screen space: x right, y down, length 0..1
  axis() {
    if (!this.enabled) return { x: 0, y: 0, run: false };
    let x = this.move.x, y = this.move.y; const k = this.keys;
    if (k.has('a') || k.has('arrowleft')) x -= 1; if (k.has('d') || k.has('arrowright')) x += 1;
    if (k.has('w') || k.has('arrowup')) y -= 1; if (k.has('s') || k.has('arrowdown')) y += 1;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y, run: k.has('shift') || this.run };
  }
}
