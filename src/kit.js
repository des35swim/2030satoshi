// Small DOM helpers shared by the puzzle panels.
export const h = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d; };
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const hold = (btn, set) => {
  const down = (e) => { e.preventDefault(); set(true); btn.classList.add('hot'); };
  const up = () => { set(false); btn.classList.remove('hot'); };
  btn.addEventListener('pointerdown', down); btn.addEventListener('pointerup', up); btn.addEventListener('pointerleave', up); btn.addEventListener('pointercancel', up);
};
export function takeButton(body, label, onSolved) {
  const b = document.createElement('button'); b.className = 'btn solid'; b.textContent = label; b.id = 'take';
  b.addEventListener('click', onSolved); body.appendChild(b);
  // long panels: bring the button into view inside the panel so it is never left below the fold
  requestAnimationFrame(() => { if (b.isConnected) b.scrollIntoView({ block: 'nearest' }); });
  return b;
}
