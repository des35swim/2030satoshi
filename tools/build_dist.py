"""Builds the publish folder: only the files the game asks for, plus licences.
   1. REQLOG=deploy/req-desktop.txt node qa/flow.cjs f 1280 800
      REQLOG=deploy/req-phone.txt   node qa/flow.cjs p 430 932     (records every file the game loads)
   2. python tools/build_dist.py     -> deploy/dist/ and deploy/vault-2030-netlify-latest.zip
   Raw art, tests, reference pictures, plans and notes never go in."""
import os, shutil, zipfile, re, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
dep = os.path.join(root, 'deploy'); dist = os.path.join(dep, 'dist')
files = set()
for n in ('req-desktop.txt', 'req-phone.txt'):
    files |= {l.strip() for l in open(os.path.join(dep, n), encoding='utf-8') if l.strip()}
ok = re.compile(r'^(index\.html|src/[\w.-]+\.js|vendor/three/[\w./-]+\.js|assets/(models|textures|fonts)/[\w./-]+)$')
bad = [f for f in files if not ok.match(f) or '..' in f]
if bad: sys.exit('unexpected files in the list: ' + ', '.join(bad))
if os.path.isdir(dist): shutil.rmtree(dist)
for f in sorted(files):
    dst = os.path.join(dist, f); os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copyfile(os.path.join(root, f), dst)
shutil.copyfile(os.path.join(root, 'vendor/three/LICENSE'), os.path.join(dist, 'vendor/three/LICENSE'))
# the picture link previews show (a real screenshot of the title screen, made by qa/share.cjs); the game itself never loads it
shutil.copyfile(os.path.join(root, 'assets/share.jpg'), os.path.join(dist, 'assets/share.jpg'))
open(os.path.join(dist, 'credits.txt'), 'w', encoding='utf-8', newline='\n').write("""2030 SATOSHI - credits and licences

3D models and textures
  Poly Haven (polyhaven.com) - CC0 1.0, public domain. 64 models and 19 textures, reduced for the game.
  Kenney (kenney.nl) Nature Kit and Space Kit - CC0 1.0.
  "RobotExpressive" by Tomas Laulhe, modifications by Don McCurdy - CC0 1.0.
  The four people and the mining rig are the studio's own models.

Fonts - SIL Open Font License 1.1 (https://openfontlicense.org)
  DotGothic16, copyright The DotGothic16 Project Authors (Fontworks Inc.).
  Pixelify Sans, copyright The Pixelify Sans Project Authors (Stefie Justprince).

Code
  three.js r186 - MIT licence, see vendor/three/LICENSE.
  BIP-39 English word list, from the Bitcoin BIPs repository via @scure/bip39 (MIT licence, Paul Miller).

Look
  The colour palette was sampled from Eddie Lee's isometric pixel diorama. No model, texture or pixel of it is used.

Facts
  Every line on the research boards shows its source on the board.

This is a game. The curve, the block and the seed phrase in it are toy sized or printed in public:
never use them for real coins. No prize is attached to this build.
""")
total = 0
z = os.path.join(dep, 'vault-2030-netlify-latest.zip')
with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as zf:
    for d, _, fs in os.walk(dist):
        for f in fs:
            p = os.path.join(d, f); total += os.path.getsize(p); zf.write(p, os.path.relpath(p, dist).replace(os.sep, '/'))
big = sorted(((os.path.getsize(os.path.join(d, f)), os.path.relpath(os.path.join(d, f), dist)) for d, _, fs in os.walk(dist) for f in fs), reverse=True)[:8]
print(f'{len(files) + 3} files, {total / 1e6:.1f} MB in dist, zip {os.path.getsize(z) / 1e6:.1f} MB')
for s, f in big: print(f'  {s / 1e6:5.1f} MB  {f}')
