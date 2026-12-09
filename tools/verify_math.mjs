// Checks the maths module against known answers. node tools/verify_math.mjs
import { sha256, sha256d, toHex, fromHex, ascii, split, combine, randomField, commitment, ToyCurve, hashHeader, leadingZeroBits } from '../src/crypto.js';
import { merkleUp, merkleTree, nonceCase, modn, invn } from '../src/puzzles.js';
import { MERKLE_PUZZLES, NONCE_PUZZLES, EXPOSE_PUZZLES, EXPOSE_ITEMS, FACTS, SEED_PUZZLES, ADDR_PUZZLES, MULTISIG_PUZZLES, FEE_PUZZLES, RIVAL_WORK, USED } from '../src/data.js';
import { mnemonicFromEntropy, checkMnemonic, addressFrom, checkAddress, base58, unbase58, toyVerify } from '../src/btc.js';
import { seedCase, addrCase, multisigCase, feeRun, MORE_TITLES } from '../src/puzzles2.js';
import { WORDS } from '../src/bip39_words.js';
let ok = 0, bad = 0; const t = (name, c) => { c ? ok++ : bad++; console.log((c ? 'pass ' : 'FAIL ') + name); };
t('sha256("abc")', toHex(sha256(ascii('abc'))) === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
t('sha256("")', toHex(sha256(new Uint8Array(0))) === 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
t('sha256 of 1000 a', toHex(sha256(ascii('a'.repeat(1000)))) === '41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3');
// Bitcoin's real genesis block header: its double hash must be the famous one
const gen = fromHex('0100000000000000000000000000000000000000000000000000000000000000000000003ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a29ab5f49ffff001d1dac2b7c');
t('genesis block hash', toHex(sha256d(gen).reverse()) === '000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f');
t('genesis via hashHeader(nonce)', toHex(hashHeader(gen.slice(), 2083236893)) === '000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f');
t('genesis leading zero bits = 43', leadingZeroBits(hashHeader(gen.slice(), 2083236893)) === 43);
const s = randomField(), sh = split(s, 4, 10);
t('any 4 shares rebuild', combine([sh[0], sh[3], sh[6], sh[9]]) === s && combine([sh[1], sh[2], sh[4], sh[8]]) === s);
t('3 shares do not', combine([sh[0], sh[3], sh[6]]) !== s);
t('all 10 rebuild', combine(sh) === s);
t('commitment is stable', commitment(s) === commitment(combine(sh.slice(2, 6))));
for (const p of [43, 67, 127]) { const C = new ToyCurve(p); const k = 2 + ((Math.floor(C.n * 0.41) + 5 * 7) % (C.n - 4)); const Q = C.mul(k); let q = null, found = 0; for (let i = 1; i < C.n; i++) { q = C.add(q, C.G); if (q && Q && q[0] === Q[0] && q[1] === Q[1]) { found = i; break; } }
  t(`curve p=${p}: ${C.points.length} points, walk ${C.n}, k=${k} found by walking`, found === k && C.mul(C.n) === null && C.points.every(([x, y]) => (y * y - x * x * x - 7) % p === 0)); }
// ---- Merkle tree: Bitcoin block 170 (the first payment, Satoshi to Hal Finney) has two transactions ----
const rev = (hex) => fromHex(hex).reverse();
const b170 = merkleUp([rev('b1fea52486ce0c62bb442b530a3f0132b826c74e473d1f2c220bfa78111c5082'), rev('f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16')]);
t('merkle root of real block 170', toHex(b170[1][0].slice().reverse()) === '7dac2c5666815c17a3b36427de37bb9d2e2c5ccec3f8633eb91a4205cb4c10ff');
for (const [id, cfg] of Object.entries(MERKLE_PUZZLES)) {
  const copy = cfg.txs.slice(); copy[cfg.bad] = cfg.forged; const a = merkleTree(cfg.txs), b = merkleTree(copy); const top = a.length - 1;
  const diff = a[0].map((x, i) => toHex(x) !== toHex(b[0][i]));
  let path = 0, idx = 0; for (let lv = top - 1; lv >= 0; lv--) { idx = toHex(a[lv][idx * 2]) === toHex(b[lv][idx * 2]) ? idx * 2 + 1 : idx * 2; path++; }
  t(`tampered block ${id}: 8 payments, only payment ${cfg.bad + 1} differs, root changes, found in ${path} steps`, cfg.txs.length === 8 && diff.filter(Boolean).length === 1 && diff[cfg.bad] && toHex(a[top][0]) !== toHex(b[top][0]) && idx === cfg.bad && path === 3);
}
// ---- reused nonce: the signatures are real ECDSA, and two of them give the key away ----
for (const id of Object.keys(NONCE_PUZZLES)) {
  const { C, n, d, Q, sigs, reuse } = nonceCase(+id);
  const verify = (g) => { const w = invn(g.s, n); const X = C.add(C.mul(modn(g.z * w, n)), C.mul(modn(g.r * w, n), Q)); return !!X && X[0] % n === g.r; };
  const [a, b] = reuse.map((i) => sigs[i]);
  const k = modn((a.z - b.z) * invn(a.s - b.s, n), n), dd = modn((a.s * k - a.z) * invn(a.r, n), n); const P = C.mul(dd);
  const isPrime = (x) => { for (let i = 2; i * i <= x; i++) if (x % i === 0) return false; return x > 1; };
  t(`reused nonce ${id}: curve size ${n} is prime, 4 signatures verify, only one pair shares r`, isPrime(n) && sigs.every(verify) && a.r === b.r && new Set(sigs.map((g) => g.r)).size === 3);
  t(`reused nonce ${id}: recovered nonce ${k} and key ${dd} are the real ones`, k === a.k && dd === d && P[0] === Q[0] && P[1] === Q[1]);
  t(`reused nonce ${id}: a wrong key fails verification`, !verify({ ...sigs[0], s: modn(sigs[0].s + 1, n) }));
}
// ---- exposure audit and boards ----
for (const [id, cfg] of Object.entries(EXPOSE_PUZZLES)) t(`exposure audit ${id}: uses each of the ${EXPOSE_ITEMS.length} wallets once`, cfg.order.slice().sort().join() === EXPOSE_ITEMS.map((_, i) => i).join() && EXPOSE_ITEMS.filter((x) => x.exposed).length === 4);
t('every board line carries a source', Object.values(FACTS).every((f) => f.lines.length >= 2 && f.lines.every((l) => l[0].length > 20 && l[1].length > 5)));
// ---- seed phrases: the published BIP-39 test vectors ----
const ent = (byte) => new Uint8Array(16).fill(byte);
t('BIP-39 word list: 2,048 words, abandon ... zoo', WORDS.length === 2048 && WORDS[0] === 'abandon' && WORDS[2047] === 'zoo' && new Set(WORDS).size === 2048);
t('BIP-39 vector 00..00', mnemonicFromEntropy(ent(0)).join(' ') === 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about');
t('BIP-39 vector 7f..7f', mnemonicFromEntropy(ent(0x7f)).join(' ') === 'legal winner thank year wave sausage worth useful legal winner thank yellow');
t('BIP-39 vector 80..80', mnemonicFromEntropy(ent(0x80)).join(' ') === 'letter advice cage absurd amount doctor acoustic avoid letter advice cage above');
t('BIP-39 vector ff..ff', mnemonicFromEntropy(ent(0xff)).join(' ') === 'zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo wrong');
t('BIP-39 checksum accepts the right word and refuses a wrong one', checkMnemonic(mnemonicFromEntropy(ent(0x7f))).ok && !checkMnemonic('legal winner thank year wave sausage worth useful legal winner thank year'.split(' ')).ok);
for (const id of Object.keys(SEED_PUZZLES)) { const c = seedCase(+id); const fits = c.options.filter((w) => checkMnemonic([...c.first, w]).ok);
  t(`last word ${id}: six candidates, exactly one fits (${fits[0]})`, c.options.length === 6 && fits.length === 1 && fits[0] === c.last); }
// ---- addresses: the genesis block's own address ----
const gen58 = checkAddress('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa');
t('genesis address passes Base58Check and decodes to its key hash', gen58.ok && gen58.hash === '62e907b15cbf27d5425399ebf6f0fb50ebb88f18');
t('genesis address rebuilt from its key hash', addressFrom(fromHex('62e907b15cbf27d5425399ebf6f0fb50ebb88f18')) === '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa' && base58(unbase58('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')) === '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa');
t('one changed character fails the checksum', !checkAddress('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNb').ok);
for (const id of Object.keys(ADDR_PUZZLES)) { const c = addrCase(+id); const by = (k) => c.list.filter((x) => x.kind === k);
  const diff = (a, b) => a.length === b.length && [...a].filter((ch, i) => ch !== b[i]).length;
  t(`bad address ${id}: June's and the look-alike are valid, both typos fail, each typo is one character off`, checkAddress(c.good).ok && checkAddress(c.look).ok && c.good !== c.look && by('typo').length === 2 && by('typo').every((x) => !checkAddress(x.a).ok && diff(x.a, c.good) === 1) && by('good').length === 1 && by('look').length === 1);
  t(`bad address ${id}: look-alike shares the first four and last character (${c.look})`, c.look.slice(0, 4) === c.good.slice(0, 4) && c.look.slice(-1) === c.good.slice(-1) && c.look.length === c.good.length); }
// ---- 2-of-3 lock ----
for (const id of Object.keys(MULTISIG_PUZZLES)) { const c = multisigCase(+id); const v = c.rows.map((r) => toyVerify(c.C, r.Q, r.sig).ok);
  t(`two of three ${id}: two signatures verify, the forged one does not, three different keys`, v.filter(Boolean).length === 2 && c.rows.every((r, i) => v[i] === !r.forged) && new Set(c.rows.map((r) => r.d)).size === 3); }
// ---- fee race ----
for (const [id, cfg] of Object.entries(FEE_PUZZLES)) { const max = Math.floor(cfg.budget / cfg.size); let cheapest = 1; while (cheapest <= max && feeRun(cfg, [cheapest]) !== 1) cheapest++;
  t(`fee race ${id}: the top affordable bid (${max}) makes block 1, the cheapest that does is ${cheapest}, a bid of 1 never confirms`, feeRun(cfg, [max]) === 1 && cheapest > cfg.start && cheapest <= max && feeRun(cfg, [1]) === 0);
  t(`fee race ${id}: a bid that looks enough before the late arrivals (${cheapest - 4}) misses block 1, and a bump gets block 2`, feeRun(cfg, [cheapest - 4]) !== 1 && feeRun(cfg, [cheapest - 4, max]) === 2 && feeRun(cfg, [1, max]) === 2 && feeRun(cfg, [1, 1, max]) === 3);
  t(`fee race ${id}: waiting room and late arrivals as the data says`, cfg.late.length === cfg.blocks && cfg.fresh.length === cfg.blocks - 1); }
t('every puzzle kind has a title, a rival work time and an end-screen line', ['pow', 'xor', 'key', 'merkle', 'nonce', 'expose', 'seed', 'addr', 'multisig', 'fee'].every((k) => RIVAL_WORK[k] && USED[k]) && Object.keys(MORE_TITLES).length === 4);
console.log(ok + ' pass, ' + bad + ' fail'); process.exit(bad ? 1 : 0);
