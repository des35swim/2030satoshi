# 2030 SATOSHI

**A Bitcoin treasure hunt you play in the browser. Every terminal is a real Bitcoin security puzzle.**

### [Play it at 2030satoshi.xyz](https://2030satoshi.xyz)

Free, nothing to install. Works on desktop (mouse + keyboard) and on phones (touch).

![20 seconds of play: a look-alike address, a forged signature, a reused nonce, a phishing message, the vault opening](docs/media/demo.gif)

It is 2030 (fiction). The key to an old vault was split into ten shares and scattered across a relay yard.
Any four rebuild it. Three machines are collecting them too. Each share sits behind a terminal, and each
terminal is a Bitcoin security puzzle that runs the real maths at toy size.

| | |
|---|---|
| ![The relay yard](docs/media/yard.jpg) | ![Bad address: a look-alike with a valid checksum is refused](docs/media/puzzle-address.jpg) |
| **The relay yard.** Ten terminals, three rival machines, one vault. | **Bad address.** Typos fail the checksum; the look-alike passes it and is still wrong. |
| ![Two of three: one signature is forged](docs/media/puzzle-two-of-three.jpg) | ![Reused nonce: the private key falls out](docs/media/puzzle-reused-nonce.jpg) |
| **Two of three.** Verify each signature with public numbers, skip the forged one. | **Reused nonce.** Two signatures share r, and the private key falls out. |
| ![A phishing message in June's name](docs/media/phishing.jpg) | ![Key rebuilt from four shares](docs/media/key-rebuilt.jpg) |
| **Phishing.** Once a round, "June" asks you to read out a share. | **Key rebuilt.** Any four shares rebuild the key with Shamir's secret sharing. |

<p align="center">
  <img src="docs/media/phone-yard.jpg" width="240" alt="The yard on a phone">
  &nbsp;&nbsp;
  <img src="docs/media/phone-seed.jpg" width="240" alt="The last-word seed puzzle on a phone">
</p>

## The ten terminals

| Terminal | What you do | What is real underneath |
|---|---|---|
| Broadcast decode | Recover a message hidden with XOR | XOR and letter counting |
| Proof of work | Find a nonce that gives enough leading zero bits | Double SHA-256, checked against the genesis block hash |
| Key search | Walk a tiny curve until you reach the public key | The curve y^2 = x^3 + 7 over a small prime |
| Tampered block | Follow the fingerprints that no longer agree | Bitcoin's Merkle tree, checked against block 170 |
| Reused nonce | Spot two signatures that share r, recover the key | ECDSA on the tiny curve |
| Exposure audit | Mark which coins show their public key | Bitcoin output types |
| Last word | Find the twelfth seed word | BIP-39 word list and checksum |
| Bad address | Pick the right destination among typos and a look-alike | Base58Check |
| Two of three | Reject a forged signature, open the lock with two real ones | ECDSA verification |
| Outbid | Get a payment into a block against late bids | Block filling by fee per byte, replace-by-fee |

There is also one phishing message per round, five research boards with sourced facts, and the vault itself,
which rebuilds the key from four shares with Shamir's secret sharing.

The curve, the block and the seed phrase in the game are toy sized or printed in public. Never use them for
real coins. No prize is attached to this build.

Code: MIT ([LICENSE](LICENSE)). Assets keep their own licences: see `assets/CREDITS.md`.

## Make a mod

The game is open source (MIT). Every terminal is one puzzle, and adding your own takes one function.
[MODDING.md](MODDING.md) walks through it: write the puzzle, register it, put it on a terminal, run the tests, open a pull request.

## Run it

    python -m http.server 5840 --bind 127.0.0.1

then open http://localhost:5840. Desktop: WASD, Shift, E. Phone: left thumb stick and the USE button.
There is no build step: plain ES modules and a vendored copy of three.js.

## Test it

The tests need Node and Playwright (`npm i playwright`). They run without opening a window.

    node tools/verify_math.mjs            # 37 maths checks against published values
    node qa/flow.cjs f 1280 800           # a whole round on desktop: 42 checks
    node qa/flow.cjs p 430 932            # a whole round at phone size

## Layout

- `index.html`, `src/`: the game. `src/btc.js` and `src/crypto.js` hold the maths, `src/puzzles*.js` the terminals.
- `assets/`: packed models, textures and fonts. Sources and licences are in `assets/CREDITS.md`.
- `docs/media/`: the screenshots and GIF on this page, all taken from the real game.
- `tools/`: maths checks and asset packing. `qa/`: play-through tests. `social/tools/`: the demo video recorder.
- `vendor/three`: three.js r186 (MIT).
