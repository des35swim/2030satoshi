// One-off search: a valid address that starts with the same four characters and ends with the same one as
// June's payout address, for the BAD ADDRESS puzzle. Uses Node's own hashing for speed; the result is
// re-checked by tools/verify_math.mjs with the game's hashing. node tools/find_lookalike.mjs
import { createHash } from 'node:crypto';
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const sha = (b) => createHash('sha256').update(b).digest();
const big = (seed) => { const p = Buffer.concat([Buffer.from([0]), sha(Buffer.from(seed, 'latin1')).subarray(0, 20)]); const all = Buffer.concat([p, sha(sha(p)).subarray(0, 4)]); return BigInt('0x' + all.toString('hex')); };
const enc = (n) => { let s = ''; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; } return '1' + s; };
const good = enc(big('relay-yard/june-payout')); const head = good.slice(0, 4), tail = BigInt(B58.indexOf(good[good.length - 1]));
console.log('june', good); const t0 = Date.now();
for (let i = 0; i < 60000000; i++) {
  const n = big('relay-yard/machine/' + i); if (n % 58n !== tail) continue;
  const a = enc(n); if (a.length === good.length && a.startsWith(head)) { console.log('found', i, a, ((Date.now() - t0) / 1000).toFixed(0) + ' s'); process.exit(0); }
}
console.log('none');
