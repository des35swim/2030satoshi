# Add your own puzzle

Every terminal in the yard opens one puzzle. A mod is a new puzzle: write it, point a terminal at it, play it.
The one rule of the game: **the real thing runs underneath**. Use real Bitcoin maths (`src/btc.js`, `src/crypto.js`),
made small enough to finish in a minute or two, and say where the facts come from.

## 1. Write the puzzle

A puzzle is a function that fills the terminal's panel and calls `onSolved` when the player gets it right.
Put it in `src/puzzles2.js` next to the others (`seed`, `addr`, `multisig`, `fee` are good models):

```js
function mypuzzle(body, t, onSolved, sfx) {
  let done = false;
  body.appendChild(h(`<p>What the player has to do.</p>
    <div class="row"><button class="btn solid" id="mp">TRY IT</button><span class="dim" id="mm"></span></div>`));
  const q = (id) => body.querySelector('#' + id);
  const win = () => {
    done = true; if (sfx) sfx('solve');
    body.appendChild(h(`<div class="fact"><p class="ok">Why that was right.</p><small>Source: where the fact comes from</small></div>`));
    takeButton(body, 'TAKE THE SHARE', onSolved);
  };
  q('mp').addEventListener('click', () => { if (!done) win(); });
  return {
    update() {}, stop() {},
    auto() { win(); },                    // the tests call this to solve it
    wrong() { /* one wrong move through the real buttons */ return true; },
  };
}
```

## 2. Register it

In `src/puzzles2.js`:

```js
export const MORE_PUZZLES = { seed, addr, multisig, fee, mypuzzle };
export const MORE_TITLES = { ..., mypuzzle: 'MY PUZZLE' };   // shown in the panel header (pixel font: short, capitals)
```

In `src/data.js`, add your kind to `USED` (the "real tools you used" line on the win screen) and to `RIVAL_WORK`
(how many seconds a machine needs to crack it, as `[min, max]`).

## 3. Put it on a terminal

The ten terminals are placed in `src/world.js`, for example `terminal(4, 'fee', 'GENERATOR BAY', 27.6, -12.6, 20, 'box')`.
Change the kind of one of them to `'mypuzzle'`. The key is split into exactly ten shares, so swap a puzzle rather than add an eleventh terminal.

## 4. Test it

```
python -m http.server 5840 --bind 127.0.0.1     # then open http://localhost:5840
node tools/verify_math.mjs                       # the maths checks
node qa/flow.cjs f 1280 800                      # a whole round, desktop
node qa/flow.cjs p 430 932                       # a whole round, phone size
```

`qa/flow.cjs` solves each terminal by kind, so update its list if you swapped one. Check your panel at phone width too:
buttons go in reach of a thumb, text stays readable.

## 5. Share it

Open a pull request with the puzzle, a screenshot and the source for its facts. No real keys, seeds or addresses
that hold coins, ever: everything in the game is toy sized or already public.
