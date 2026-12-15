// Renders comp.html frame by frame (deterministic: every frame is render(t)) and encodes with ffmpeg.
//   node render.mjs --preview 1.2 5 12.5   -> PNG stills in out/preview
//   node render.mjs [--fps 60]             -> out/silent/rollcall-launch.mp4
//   add --vertical for the 9:16 cut        -> out/silent/rollcall-launch-vertical.mp4
//   then music.mjs + mux.mjs add the score -> out/*.mp4 (npm run render does all of it)
import puppeteer from 'puppeteer-core';
import ffmpeg from 'ffmpeg-static';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const here = import.meta.dirname;
const args = process.argv.slice(2);
const preview = args.includes('--preview');
const vertical = args.includes('--vertical');
const [W, H] = vertical ? [1080, 1920] : [1920, 1080];
const fps = Number(args[args.indexOf('--fps') + 1]) || 60;
const outDir = join(here, 'out');
mkdirSync(join(outDir, 'preview'), { recursive: true });

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--hide-scrollbars', '--allow-file-access-from-files', '--force-color-profile=srgb', '--disable-lcd-text'],
});
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(join(here, 'comp.html')).href + (vertical ? '?v' : ''), { waitUntil: 'networkidle0' });
await page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => (i.onload = i.onerror = r)))));
});
const duration = await page.evaluate(() => window.DURATION);
const frame = async (t, type = 'jpeg') => {
  await page.evaluate((t) => window.render(t), t);
  return page.screenshot({ type, quality: type === 'jpeg' ? 95 : undefined, optimizeForSpeed: true });
};

if (preview) {
  const times = args.filter((a) => /^[\d.]+$/.test(a)).map(Number);
  for (const t of times) {
    await page.evaluate((t) => window.render(t), t);
    await page.screenshot({ path: join(outDir, 'preview', `${vertical ? 'v' : 't'}${String(t).padStart(5, '0')}.png`) });
    console.log('preview', t);
  }
} else {
  const total = Math.round(duration * fps);
  mkdirSync(join(outDir, 'silent'), { recursive: true });
  const file = join(outDir, 'silent', vertical ? 'rollcall-launch-vertical.mp4' : 'rollcall-launch.mp4'); // music is added by mux.mjs
  const ff = spawn(ffmpeg, ['-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file], { stdio: ['pipe', 'ignore', 'inherit'] });
  const t0 = Date.now();
  for (let i = 0; i < total; i++) {
    const buf = await frame(i / fps);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 120 === 0) console.log(`frame ${i}/${total}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log('wrote', file);
}
await browser.close();
