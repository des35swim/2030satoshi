// More of the real thing, with no screen code in it: seed-phrase checksums (BIP-39), address checksums
// (Base58Check), ECDSA signing and checking on the tiny curve, and how a miner fills a block.
import { sha256, sha256d, ascii, toHex } from './crypto.js';
import { WORDS } from './bip39_words.js';

// ---- small-number arithmetic modulo a prime n ----
export const modn = (a, n) => ((a % n) + n) % n;
export const invn = (a, n) => { let r = 1, e = n - 2, b = modn(a, n); while (e) { if (e & 1) r = (r * b) % n; b = (b * b) % n; e >>= 1; } return r; };

// ---- BIP-39: 16 random bytes become 12 words. The last 4 bits are a checksum: the first 4 bits of SHA-256(the 16 bytes). ----
export function mnemonicFromEntropy(ent) {
  let bits = ''; for (const b of ent) bits += b.toString(2).padStart(8, '0');
  bits += (sha256(ent)[0] >> 4).toString(2).padStart(4, '0');
  const out = []; for (let i = 0; i < 132; i += 11) out.push(WORDS[parseInt(bits.slice(i, i + 11), 2)]); return out;
}
// { ok, want, got }: the 4 bits the hash asks for, and the 4 bits the twelfth word carries
export function checkMnemonic(words) {
  const idx = words.map((w) => WORDS.indexOf(w)); if (idx.length !== 12 || idx.includes(-1)) return { ok: false, want: '', got: '' };
  const bits = idx.map((i) => i.toString(2).padStart(11, '0')).join('');
  const ent = new Uint8Array(16); for (let i = 0; i < 16; i++) ent[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  const want = (sha256(ent)[0] >> 4).toString(2).padStart(4, '0'), got = bits.slice(128);
  return { ok: want === got, want, got };
}

// ---- Base58Check: version byte + 20-byte key hash + 4-byte checksum (the start of a double SHA-256) ----
export const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function base58(bytes) {
  let n = 0n; for (const b of bytes) n = n * 256n + BigInt(b);
  let s = ''; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
  for (const b of bytes) { if (b === 0) s = '1' + s; else break; } return s;
}
export function unbase58(str) {
  let n = 0n; for (const c of str) { const i = B58.indexOf(c); if (i < 0) return null; n = n * 58n + BigInt(i); }
  const out = []; while (n > 0n) { out.unshift(Number(n % 256n)); n /= 256n; }
  for (const c of str) { if (c === '1') out.unshift(0); else break; } return new Uint8Array(out);
}
export function addressFrom(hash20, version = 0) {
  const p = new Uint8Array(21); p[0] = version; p.set(hash20, 1);
  const all = new Uint8Array(25); all.set(p); all.set(sha256d(p).slice(0, 4), 21); return base58(all);
}
// { ok, want, got, hash }: the checksum the first 21 bytes ask for, and the one the address carries
export function checkAddress(str) {
  const b = unbase58(str); if (!b || b.length !== 25) return { ok: false, want: '', got: '', hash: '' };
  const want = toHex(sha256d(b.slice(0, 21)).slice(0, 4)), got = toHex(b.slice(21));
  return { ok: want === got, want, got, hash: toHex(b.slice(1, 21)) };
}

// ---- ECDSA on the tiny curve (C is a ToyCurve whose size n is prime) ----
export const toyZ = (message, n) => { const f = sha256(ascii(message)); return ((f[0] << 8) | f[1]) % n; }; // the message fingerprint, cut to size
export function toySign(C, d, z, k) { const n = C.n, r = C.mul(k)[0] % n; return { z, r, s: modn(invn(k, n) * (z + r * d), n), k }; }
export function toyVerify(C, Q, g) {
  const n = C.n; if (!g.r || !g.s) return { ok: false, u1: 0, u2: 0, X: null };
  const w = invn(g.s, n), u1 = modn(g.z * w, n), u2 = modn(g.r * w, n); const X = C.add(C.mul(u1), C.mul(u2, Q));
  return { ok: !!X && X[0] % n === g.r, u1, u2, X };
}

// ---- how a miner fills a block: best fee per byte first, skipping whatever no longer fits ----
export function fillBlock(pool, cap) {
  const order = pool.slice().sort((a, b) => b.rate - a.rate || a.seq - b.seq); let used = 0; const inn = new Set();
  for (const tx of order) if (used + tx.size <= cap) { used += tx.size; inn.add(tx); }
  return { order, inn, used };
}
