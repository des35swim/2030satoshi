"""Contact sheet of one recorded shot: python social/tools/sheet.py <framesDir> <shot> <out.jpg> [step seconds]"""
import json, sys, os
from PIL import Image, ImageDraw
d, shot, out = sys.argv[1], sys.argv[2], sys.argv[3]; step = float(sys.argv[4]) if len(sys.argv) > 4 else 0.4
j = json.load(open(os.path.join(d, 'frames.json'))); s = next(x for x in j['shots'] if x['name'] == shot)
fr = [f for f in j['frames'] if s['t0'] <= f[1] <= s['t1']]; picks = []; t = 0.0
while s['t0'] + t <= s['t1']:
    picks.append((t, min(fr, key=lambda f: abs(f[1] - (s['t0'] + t))))); t += step
cols = 5; rows = (len(picks) + cols - 1) // cols; W, H = 384, 216
sheet = Image.new('RGB', (cols * W, rows * H))
for i, (t, f) in enumerate(picks):
    im = Image.open(os.path.join(d, f[0])).resize((W, H), Image.LANCZOS); ImageDraw.Draw(im).text((6, 4), f'{shot} {t:.1f}s', fill=(255, 255, 0))
    sheet.paste(im, ((i % cols) * W, (i // cols) * H))
sheet.save(out, quality=88); print(out, len(picks), 'frames', Image.open(os.path.join(d, fr[0][0])).size, f'{len(fr) / (s["t1"] - s["t0"]):.0f} fps')
