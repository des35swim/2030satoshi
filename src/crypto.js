// The real maths behind the puzzles. Nothing here is faked: SHA-256 is the standard
// function, the secret sharing is Shamir's scheme, the curve is y^2 = x^3 + 7 (Bitcoin's
// equation) over a small prime.

// ---------- SHA-256 (FIPS 180-4), synchronous so the mining loop can count real hashes ----------
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
const Wb = new Uint32Array(64);
const padBuf = new Uint8Array(128);
const padView = new DataView(padBuf.buffer);
const midBuf = new Uint8Array(32);
function sha256Into(bytes, out) {
  const len = bytes.length, total = ((len + 9 + 63) >> 6) << 6;
  let m, dv;
  if (total <= 128) {
    m = padBuf; dv = padView;
    m.fill(0, len, total); m.set(bytes);
  } else {
    m = new Uint8Array(total); dv = new DataView(m.buffer); m.set(bytes);
  }
  m[len] = 0x80;
  dv.setUint32(total - 4, len * 8, false); dv.setUint32(total - 8, Math.floor(len / 0x20000000), false);
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a, h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  for (let o = 0; o < total; o += 64) {
    for (let i = 0; i < 16; i++) Wb[i] = dv.getUint32(o + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const a = Wb[i - 15], b = Wb[i - 2];
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
      Wb[i] = (Wb[i - 16] + s0 + Wb[i - 7] + s1) | 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const t1 = (h + S1 + ((e & f) ^ (~e & g)) + K[i] + Wb[i]) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
  }
  out[0] = h0 >>> 24; out[1] = h0 >>> 16; out[2] = h0 >>> 8; out[3] = h0;
  out[4] = h1 >>> 24; out[5] = h1 >>> 16; out[6] = h1 >>> 8; out[7] = h1;
  out[8] = h2 >>> 24; out[9] = h2 >>> 16; out[10] = h2 >>> 8; out[11] = h2;
  out[12] = h3 >>> 24; out[13] = h3 >>> 16; out[14] = h3 >>> 8; out[15] = h3;
  out[16] = h4 >>> 24; out[17] = h4 >>> 16; out[18] = h4 >>> 8; out[19] = h4;
  out[20] = h5 >>> 24; out[21] = h5 >>> 16; out[22] = h5 >>> 8; out[23] = h5;
  out[24] = h6 >>> 24; out[25] = h6 >>> 16; out[26] = h6 >>> 8; out[27] = h6;
  out[28] = h7 >>> 24; out[29] = h7 >>> 16; out[30] = h7 >>> 8; out[31] = h7;
  return out;
}
export function sha256(bytes) { return sha256Into(bytes, new Uint8Array(32)); }
export function sha256d(bytes) { sha256Into(bytes, midBuf); return sha256Into(midBuf, new Uint8Array(32)); }
export const toHex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export const fromHex = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
export const ascii = (s) => new Uint8Array(Array.from(s, (c) => c.charCodeAt(0) & 255));
export function leadingZeroBits(hash) { let n = 0; for (const b of hash) { if (b === 0) { n += 8; continue; } n += Math.clz32(b) - 24; break; } return n; }

// An 80-byte block header in Bitcoin's layout (version, previous hash, merkle root, time, bits, nonce).
// The contents are this game's own; the layout and the double hash are the real ones.
export function makeHeader(seedText) {
  const h = new Uint8Array(80), dv = new DataView(h.buffer);
  dv.setUint32(0, 0x20000000, true);
  h.set(sha256(ascii('prev|' + seedText)), 4); h.set(sha256(ascii('merkle|' + seedText)), 36);
  dv.setUint32(68, 1924992000, true); // 1 Jan 2031 00:00 UTC, the fiction's "now"
  dv.setUint32(72, 0x1d00ffff, true);
  return h;
}
export function hashHeader(header, nonce) {
  const n = nonce >>> 0;
  header[76] = n & 255; header[77] = (n >>> 8) & 255; header[78] = (n >>> 16) & 255; header[79] = n >>> 24;
  return sha256d(header).reverse();
}

// ---------- Shamir's secret sharing over the prime 2^127 - 1 ----------
export const P127 = (1n << 127n) - 1n;
const mod = (a, p = P127) => ((a % p) + p) % p;
function inv(a, p = P127) { let [r0, r1, s0, s1] = [mod(a, p), p, 1n, 0n]; while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; } return mod(s0, p); }
export function randomField() { const b = new Uint8Array(16); crypto.getRandomValues(b); return mod(BigInt('0x' + toHex(b))); }
// split `secret` into n shares; any t rebuild it, fewer tell nothing
export function split(secret, t, n) {
  const coef = [mod(secret)]; for (let i = 1; i < t; i++) coef.push(randomField());
  const shares = [];
  for (let x = 1n; x <= BigInt(n); x++) { let y = 0n; for (let i = coef.length - 1; i >= 0; i--) y = mod(y * x + coef[i]); shares.push({ x: Number(x), y }); }
  return shares;
}
// Lagrange interpolation at x = 0
export function combine(shares) {
  let s = 0n;
  for (const a of shares) {
    let num = 1n, den = 1n;
    for (const b of shares) { if (a === b) continue; num = mod(num * BigInt(-b.x)); den = mod(den * BigInt(a.x - b.x)); }
    s = mod(s + a.y * num * inv(den));
  }
  return s;
}
export const fieldHex = (v) => v.toString(16).padStart(32, '0');
export const commitment = (secret) => toHex(sha256(ascii(fieldHex(secret))));

// ---------- a tiny elliptic curve: y^2 = x^3 + 7 over F_p ----------
export class ToyCurve {
  constructor(p) {
    this.p = p; this.points = [];
    const sq = new Map(); for (let y = 0; y < p; y++) { const k = (y * y) % p; if (!sq.has(k)) sq.set(k, []); sq.get(k).push(y); }
    for (let x = 0; x < p; x++) { const r = (x * x * x + 7) % p; for (const y of sq.get(r) || []) this.points.push([x, y]); }
    // pick the base point with the longest walk
    let best = null, bestN = 0;
    for (const pt of this.points) { const n = this.order(pt); if (n > bestN) { bestN = n; best = pt; } if (bestN === this.points.length + 1) break; }
    this.G = best; this.n = bestN;
  }
  inv(a) { a = ((a % this.p) + this.p) % this.p; let r = 1, e = this.p - 2, b = a; while (e) { if (e & 1) r = (r * b) % this.p; b = (b * b) % this.p; e >>= 1; } return r; }
  add(A, B) {
    if (!A) return B; if (!B) return A; const p = this.p;
    if (A[0] === B[0] && (A[1] + B[1]) % p === 0) return null;
    const l = A[0] === B[0] && A[1] === B[1] ? (3 * A[0] * A[0] * this.inv(2 * A[1])) % p : ((B[1] - A[1] + p) * this.inv(B[0] - A[0] + p)) % p;
    const x = (l * l - A[0] - B[0] + 2 * p) % p; return [x, (l * (A[0] - x + p) - A[1] + p * p) % p];
  }
  order(pt) { let q = pt, n = 1; while (q) { q = this.add(q, pt); n++; if (n > this.p * 3) break; } return n; }
  mul(k, pt = this.G) { let r = null, q = pt; while (k) { if (k & 1) r = this.add(r, q); q = this.add(q, q); k >>= 1; } return r; }
}
