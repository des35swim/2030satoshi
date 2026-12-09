// Cuts the recorded shots into the final video.
//   node social/tools/cut-update.cjs <framesDir> <out.mp4>   (update video: frames from record-update.cjs)
// Each line of PLAN: shot name, start inside the shot (s), end inside the shot (s), playback speed.
// Frames are 960x540; they are doubled with hard pixels to 1920x1080 (one game pixel = 4 screen pixels).
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const PLAN = [['title', 0.9, 2.9, 1], ['addr', 1.8, 8.4, 1.8], ['multisig', 1.8, 10.2, 2.2], ['nonce', 1.8, 9.4, 2.1], ['phish', 0.3, 4.6, 1.4], ['vault', 1.2, 6.6, 1.8], ['win', 0.3, 1.2, 1]];
const [dir, out] = process.argv.slice(2); const j = JSON.parse(fs.readFileSync(path.join(dir, 'frames.json'), 'utf8'));
let list = '', total = 0, last = null;
for (const [name, a, b, speed] of PLAN) {
  const s = j.shots.find((x) => x.name === name); const fr = j.frames.filter((f) => f[1] >= s.t0 + a && f[1] <= s.t0 + b);
  fr.forEach((f, i) => { const d = ((i + 1 < fr.length ? fr[i + 1][1] : s.t0 + b) - f[1]) / speed; if (d <= 0) return;
    list += `file '${path.join(dir, f[0]).split(path.sep).join('/')}'\nduration ${d.toFixed(5)}\n`; total += d; last = f; });
  console.log(name, ((b - a) / speed).toFixed(2) + 's', fr.length, 'frames');
}
list += `file '${path.join(dir, last[0]).split(path.sep).join('/')}'\n`;
const lf = path.join(dir, 'concat.txt'); fs.writeFileSync(lf, list); console.log('total', total.toFixed(2) + 's');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lf, '-vf', 'scale=1920:1080:flags=neighbor,fps=30,format=yuv420p', '-t', '20',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-movflags', '+faststart', '-an', out], { stdio: 'inherit' });
console.log(out, (fs.statSync(out).size / 1e6).toFixed(1) + ' MB');
