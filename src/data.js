// Words and facts. The story is fiction. Every FACT below is real and carries its source;
// they are reused from the pq-watch research pass of 2026-12-04 (pq-watch/data/cited.json).

export const THRESHOLD = 4;      // shares needed
export const TOTAL = 10;         // shares in this district (4 of 10 = the same 40% as 400 of 1,000)

export const RIVALS = [
  { name: 'KESTREL-7', color: '#f2a23a', start: { x: 3, z: -30 }, delay: 22 },
  { name: 'MAGPIE-2', color: '#8fd2d6', start: { x: 34.5, z: -2 }, delay: 50 },
  { name: 'ROOK-9', color: '#f7f1da', start: { x: -30, z: 4 }, delay: 80 },
];
// seconds a rival needs at a terminal, by puzzle kind
export const RIVAL_WORK = { pow: [58, 76], xor: [50, 66], key: [62, 84], merkle: [54, 72], nonce: [66, 88], expose: [48, 64], seed: [46, 60], addr: [52, 70], multisig: [60, 80], fee: [56, 74] };

export const INTRO = [
  ['JUNE', 'You made it. Keep your voice down, the machines listen on every band.'],
  ['JUNE', 'The yard vault is locked with one key, and the key was cut into ten shares. They sit in the old terminals around this yard.'],
  ['JUNE', 'Any four shares rebuild the key. Three, and you know nothing. That part is not a story, it is Shamir\'s maths from 1979.'],
  ['JUNE', 'Three hunter units are already walking the yard. They do not sleep. Get four shares to the vault door before they do.'],
];
export const JUNE_IDLE = [
  'Green screens still hold a share. Red ones belong to the machines.',
  'Every terminal is a different lock: a hash to grind, a block to check, a signature to test, a fee to bid, a word to find.',
  'The machines copy every public key they can see. They cannot use them yet. They are betting that one day they can.',
  'Read an address to the last character before you pay it. The machines grow look-alikes.',
  'Four shares, then the vault door at the north end of the road.',
  'If a voice on the radio asks for a share, it is not me. Nobody needs your share to check it.',
  'A share is like a seed phrase. Read it out once and it is copied for good.',
  'The boards around the yard are real research. Read them, the machines already have.',
];

// XOR puzzles: real lines from Bitcoin's history. key = one byte.
export const XOR_PUZZLES = {
  1: { key: 0x20 ^ 0x73, text: 'THE TIMES 03/JAN/2009 CHANCELLOR ON BRINK OF SECOND BAILOUT FOR BANKS',
    note: 'The text Satoshi wrote into Bitcoin\'s first block on 3 January 2009. It is a headline from that day\'s Times.', source: 'Bitcoin genesis block, coinbase data' },
};
// proof-of-work puzzles: how many leading zero bits the double hash needs
export const POW_PUZZLES = { 2: { bits: 13, seed: 'relay-yard/row-a' } };
// key-search puzzles: the prime the tiny curve lives over
export const KEY_PUZZLES = { 5: { p: 43 } };

// tampered-block puzzles: eight made-up payments (the names are fiction, the hashing is real).
// `bad` is the payment that was changed after the block was mined, `forged` is what it says now.
export const MERKLE_PUZZLES = {
  3: { bad: 5, forged: 'rig-row-c pays depot-2 5.50000000 BTC', txs: [
    'block reward pays rig-row-c 3.12500000 BTC', 'rig-row-c pays power-co 0.08140000 BTC', 'yard-07 pays june 0.01500000 BTC', 'depot-2 pays rail-spur 0.20000000 BTC',
    'june pays shack-radio 0.00210000 BTC', 'rig-row-c pays depot-2 0.50000000 BTC', 'rail-spur pays yard-07 0.04400000 BTC', 'power-co pays generator-bay 0.03000000 BTC'] },
};
// reused-nonce puzzle: four signed messages on the tiny curve; `reuse` are the two signed with the same nonce
export const NONCE_PUZZLES = {
  8: { p: 67, reuse: [1, 3], msgs: ['pay power-co 0.0814', 'pay depot-2 0.5000', 'pay june 0.0150', 'pay rail-spur 0.2000'] },
};
// exposure audit: is the public key already visible on the chain?
export const EXPOSE_ITEMS = [
  { name: 'PAY TO PUBLIC KEY, 2009', text: 'A mining reward from 2009. The output holds the full public key itself.', exposed: true,
    why: 'The earliest outputs wrote the public key straight into the chain.' },
  { name: 'ADDRESS STARTING WITH 1, NEVER SPENT', text: 'Coins sent to the hash of a public key. Nothing has ever been spent from it.', exposed: false,
    why: 'Only a hash of the key is public. The key appears the first time the owner spends.' },
  { name: 'THE SAME KIND OF ADDRESS, REUSED', text: 'The owner spent from it last year and still receives coins there.', exposed: true,
    why: 'Spending showed the key. Every coin that arrives afterwards sits behind a known key.' },
  { name: 'TAPROOT ADDRESS, bc1p…', text: 'The newer output type, in use since 2021. Nothing spent yet.', exposed: true,
    why: 'A Taproot output is itself a public key, written in the open.' },
  { name: 'SEGWIT ADDRESS, bc1q…, NEVER SPENT', text: 'Coins sent to the hash of a public key. Nothing spent yet.', exposed: false,
    why: 'Like the old 1-addresses: a hash until the first spend.' },
  { name: 'A PAYMENT WAITING TO CONFIRM', text: 'Sent a minute ago from a never-spent address. Not in a block yet.', exposed: true,
    why: 'The spend reveals the key while the payment waits. A fast quantum computer running the March 2026 circuits would need 18 to 23 minutes per key from a cold start.' },
];
export const EXPOSE_PUZZLES = { 7: { order: [3, 1, 5, 0, 4, 2] } };
export const EXPOSE_SOURCE = 'BIP-360 draft; Chaincode Labs report (May 2025); Babbush et al., arXiv 2603.28846';

// seed-phrase puzzle: the 16 bytes behind the phrase are the start of SHA-256(seed)
export const SEED_PUZZLES = { 6: { seed: 'relay-yard/dish-feed' } };
// address puzzle: June's address, two one-character typos of it, and a different valid address that starts with
// the same four characters and ends with the same one (found by tools/find_lookalike.mjs)
export const ADDR_PUZZLES = { 10: { seed: 'relay-yard/june-payout', lookSeed: 'relay-yard/machine/9585936', typos: [19, 27], shift: 7, order: [1, 3, 2, 0] } };
// 2-of-3 lock on the tiny curve: three holders, one of the three signatures is forged
export const MULTISIG_PUZZLES = { 9: { p: 67, msg: 'release share 09 at crane base', holders: ['JUNE', 'DEPOT-2', 'RAIL-SPUR'], forged: 1 } };
// fee race: [bytes, sats per byte]. `late` = the two machine payments that arrive just before each block,
// `fresh` = ordinary payments that join the waiting room after a block
export const FEE_PUZZLES = { 4: { size: 141, budget: 5600, cap: 1000, blocks: 3, start: 20,
  pool: [[250, 48], [180, 41], [220, 36], [140, 33], [200, 27], [160, 24], [190, 22], [150, 19], [210, 15], [170, 11], [230, 8], [140, 5]],
  late: [[[180, 34], [160, 31]], [[170, 35], [190, 32]], [[200, 37], [150, 33]]],
  fresh: [[[240, 44], [200, 38], [150, 29]], [[260, 40], [180, 30]]] } };

// the one phishing message of each round
export const PHISH = {
  text: (id) => `Vault control says share #${id} is corrupt. Read it out to me on this band and I will check it for you. Quick, before the machines get it.`,
  lesson: (name) => `That was ${name}. A sender name is only text: anyone can type JUNE on an open band. Nobody ever needs your key, your seed words or your share to "check" them. Once read out, a secret is copied for good.`,
  june: 'That was not me. Anyone can type my name on an open band. Nobody needs your share to check it.',
};
// what each puzzle really was, for the end screen
export const USED = { pow: 'double SHA-256 proof of work', xor: 'XOR and letter counting', key: 'a discrete-log walk on y² = x³ + 7', merkle: 'a Merkle tree',
  nonce: 'ECDSA nonce-reuse key recovery', expose: 'a public-key exposure audit', seed: 'the BIP-39 seed checksum', addr: 'Base58Check address checksums',
  multisig: '2-of-3 signature checking', fee: 'a fee auction for block space', vault: 'Shamir 4-of-10 secret sharing' };

export const FACTS = {
  1: { title: 'WHAT IS EXPOSED', lines: [
    ['Between 6.0 and 7.2 million BTC sit behind public keys that are already visible. Glassnode counted 6.04 million (30.2%) in May 2026; a later count for the draft exposure standard found 7,164,754 BTC (35.6%) at block 975,019.', 'Glassnode; Delving Bitcoin thread 3088'],
    ['Moving every coin to new signatures would take 76 to 142 days of completely full blocks.', 'Chaincode Labs report, May 2025'],
  ] },
  2: { title: 'HOW FAR THE MACHINES ARE', lines: [
    ['Largest elliptic-curve key broken on real quantum hardware: 15 bits, April 2026, and that result is disputed. Bitcoin keys are 256 bits.', 'Q-Day Prize result; Gidney\'s review'],
    ['Largest by ordinary computers: a 129-bit interval on Bitcoin\'s curve. No whole-curve break above 112 to 113 bits.', 'arXiv 2508.14011'],
    ['A fast quantum computer running the March 2026 circuits would need 18 to 23 minutes per key from a cold start, or 9 to 12 minutes from a prepared state, and would beat a Bitcoin transaction waiting in the mempool a little under 41% of the time.', 'Babbush et al., arXiv 2603.28846'],
  ] },
  3: { title: 'WHAT IS BEING DONE', lines: [
    ['Nine Bitcoin developers said on 3 December 2026 that post-quantum signatures are their top priority, with draft proposals due by the end of January 2027. They named no activation date and know of no concrete attack.', 'Delving Bitcoin thread 3166'],
    ['Bitcoin\'s hashes are weakened somewhat by quantum search and are not broken. No proposal changes SHA-256 mining.', 'Chaincode Labs report; BIP-360 draft'],
    ['US federal guidance: ECDSA signatures are deprecated after 2030 and disallowed after 2035.', 'NIST IR 8547'],
  ] },
  4: { title: 'WHY MINING HOLDS', lines: [
    ['A Grover attack on full SHA-256, once error correction is counted, costs about 2^166 logical-qubit-cycles. The textbook count of 2^128 oracle calls leaves that overhead out.', 'Amy et al., arXiv 1603.09383'],
    ['A quantum miner would reach about 0.25 TH/s even with a one-microsecond SHA-256, against 110 TH/s for a single S19 Pro.', 'Babbush et al., arXiv 2603.28846'],
    ['No proposal changes SHA-256 mining or existing address hashes. New output types use 256-bit hashes.', 'BIP-360 draft'],
  ] },
  5: { title: 'KEYS AND SHARES', lines: [
    ['Shamir\'s scheme cuts a secret into shares so that any chosen number of them rebuild it, and one fewer tells you nothing at all about it.', 'Adi Shamir, "How to Share a Secret", 1979'],
    ['Signing two messages with the same nonce gives away the private key. It exposed the PlayStation 3 signing key in 2010 and let thieves empty Android Bitcoin wallets in August 2013.', 'fail0verflow, 27C3 talk (Dec 2010); bitcoin.org alert, 11 Aug 2013'],
    ['The hunt this yard is modelled on, Satoshi\'s Treasure, split the key to 1 million dollars of bitcoin into 1,000 fragments in April 2019. Any 400 rebuilt it.', 'Satoshi\'s Treasure announcement, April 2019'],
  ] },
};
