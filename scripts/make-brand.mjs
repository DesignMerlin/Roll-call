// Exports the Rollcall brand kit into store/brand: PNG icons, lockups and a brand sheet.
// Needs Google Chrome (for the Geist wordmark). Usage: node scripts/make-brand.mjs
import sharp from 'sharp';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROWS, mark as markRows } from './brand-mark.mjs';
import './write-logo.mjs'; // refresh the SVG masters first

const root = join(import.meta.dirname, '..');
const out = join(root, 'store/brand');
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const run = promisify(execFile);
const tmp = mkdtempSync(join(tmpdir(), 'rollcall-brand-'));

const iconSvg = readFileSync(join(root, 'public/icons/icon.svg'));
const monoSvg = readFileSync(join(out, 'rollcall-app-icon-mono.svg'));

// ── Raster icons ──
for (const s of [1024, 512, 256]) await sharp(iconSvg, { density: 1200 }).resize(s, s).png().toFile(join(out, `rollcall-app-icon-${s}.png`));
await sharp(monoSvg, { density: 1200 }).resize(512, 512).png().toFile(join(out, 'rollcall-app-icon-mono-512.png'));
for (const c of ['green', 'black', 'white'])
  await sharp(readFileSync(join(out, `rollcall-mark-${c}.svg`)), { density: 1200 }).resize({ height: 512 }).png().toFile(join(out, `rollcall-mark-${c}-512.png`));

// ── HTML renders (lockups + brand sheet) ──
const font = readFileSync(join(root, 'node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2')).toString('base64');
const b64 = (b) => `data:image/svg+xml;base64,${Buffer.from(b).toString('base64')}`;
const icon = b64(iconSvg);
const mono = b64(monoSvg);
const mark = (color) => `<svg viewBox="22 16 84 95" style="height:100%">${markRows(color)}</svg>`;
const base = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Geist;font-weight:100 900;src:url(data:font/woff2;base64,${font})}
*{box-sizing:border-box}html,body{margin:0;background:transparent;font-family:Geist,sans-serif}</style>`;

async function shoot(html, name, w, h, transparent = false) {
  const file = join(tmp, `${name}.html`);
  writeFileSync(file, base + html);
  await run(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2',
    ...(transparent ? ['--default-background-color=00000000'] : []),
    `--user-data-dir=${join(tmp, 'profile')}`, `--window-size=${w},${h}`, '--virtual-time-budget=3000',
    `--screenshot=${join(out, `${name}.png`)}`, pathToFileURL(file).href], { timeout: 40000 });
  console.log(`${name}.png`);
}

const lockup = (color) => `<div style="display:flex;align-items:center;gap:22px;height:100vh;padding:0 28px">
<img src="${icon}" width="104" height="104"><span style="font-size:76px;font-weight:620;letter-spacing:-.045em;color:${color}">Rollcall</span></div>`;

try {
  await shoot(lockup("#111B21"), "rollcall-lockup-on-light", 560, 160, true);
  await shoot(lockup("#FFFFFF"), "rollcall-lockup-on-dark", 560, 160, true);
  // Trim to the artwork, then add even padding.
  for (const n of ['rollcall-lockup-on-light', 'rollcall-lockup-on-dark']) {
    const f = join(out, n + ".png");
    const buf = await sharp(f).trim().extend({ top: 24, bottom: 24, left: 24, right: 24, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    writeFileSync(f, buf);
  }

  const swatch = (hex, name, use, dark) => `<div class="sw"><div class="chip" style="background:${hex};${dark ? '' : 'box-shadow:inset 0 0 0 1px #0001'}"></div><b>${name}</b><span>${hex}</span><span>${use}</span></div>`;
  const sizes = [128, 64, 48, 32, 16].map((s) => `<div class="sz"><img src="${icon}" width="${s}" height="${s}"><span>${s}px</span></div>`).join('');
  await shoot(`<style>
body{width:1600px;height:1000px;background:#F3F5F4;color:#111B21;padding:64px 72px}
h2{font-size:13px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#5F6F78;margin:0 0 18px}
.top{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:48px}
.top h1{font-size:56px;font-weight:650;letter-spacing:-.04em;margin:0}.top p{margin:6px 0 0;color:#5F6F78;font-size:18px;max-width:640px;line-height:1.45}
.grid{display:grid;grid-template-columns:1.15fr 1fr 1fr;gap:24px}
.card{background:#fff;border-radius:20px;padding:28px;box-shadow:0 1px 2px #0000000d}
.con{position:relative;height:300px;display:grid;place-items:center;background:
linear-gradient(#e3e8e6 1px,transparent 1px) 0 0/25px 25px,linear-gradient(90deg,#e3e8e6 1px,transparent 1px) 0 0/25px 25px;border-radius:12px}
.con .t{width:240px;height:240px;position:relative}
.con .t svg{position:absolute;inset:0;width:100%;height:100%}
.note{font-size:14px;color:#5F6F78;line-height:1.5;margin-top:16px}
.sizes{display:flex;align-items:flex-end;gap:26px;height:170px}.sz{display:flex;flex-direction:column;align-items:center;gap:10px;font-size:12px;color:#5F6F78}
.vars{display:grid;grid-template-columns:1fr 1fr;gap:12px}.v{height:120px;border-radius:14px;display:grid;place-items:center}
.v img{width:72px;height:72px}.v .m{height:64px}
.sws{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}.sw{display:flex;flex-direction:column;gap:3px;font-size:12px;color:#5F6F78}.sw b{color:#111B21;font-size:13px;margin-top:8px}.chip{height:64px;border-radius:12px}
.lock{height:120px;display:flex;align-items:center;justify-content:center;border-radius:14px;gap:14px}
.lock img{width:56px;height:56px}.lock span{font-size:40px;font-weight:620;letter-spacing:-.045em}
</style>
<div class="top"><div><h1>Rollcall brand mark</h1><p>Scanline R: an R drawn only in horizontal rows, like the lines of a list. The group, read off one name at a time.</p></div>
<div class="lock" style="height:auto"><img src="${icon}"><span>Rollcall</span></div></div>
<div class="grid">
 <div class="card"><h2>Construction</h2><div class="con"><div class="t">
  <svg viewBox="0 0 128 128"><rect width="128" height="128" rx="30" fill="#25D36622"/>
  ${[24, 41, 58, 75, 92].map((y) => `<rect x="0" y="${y}" width="128" height="11" fill="#25D36614"/><line x1="0" y1="${y}" x2="128" y2="${y}" stroke="#008069" stroke-width=".35" stroke-dasharray="2 2"/>`).join('')}
  <line x1="30" y1="0" x2="30" y2="128" stroke="#008069" stroke-width=".35" stroke-dasharray="2 2"/><line x1="98" y1="0" x2="98" y2="128" stroke="#008069" stroke-width=".35" stroke-dasharray="2 2"/>
  <line x1="64" y1="0" x2="64" y2="128" stroke="#e11d48" stroke-width=".45" stroke-dasharray="2 2"/>
  ${markRows('#111B21')}
  ${ROWS.map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="11" rx="5.5" fill="none" stroke="#25D366" stroke-width=".7"/>`).join('')}</svg></div></div>
  <p class="note">128-unit grid · five rows, 11 units tall on a 17-unit rhythm (6-unit gaps) · fully rounded ends · mark spans 30–98, centred in a 30-radius rounded square. Keep clear space of at least ¼ of the icon width on every side.</p></div>
 <div class="card"><h2>Scales down cleanly</h2><div class="sizes">${sizes}</div>
  <p class="note">Toolbar 16px, extension page 48px, store 128px. Rows stay about 1.4px tall at 16px, so the R still reads.</p>
  <h2 style="margin-top:28px">Lockups</h2>
  <div class="lock" style="background:#fff;box-shadow:inset 0 0 0 1px #e3e8e6"><img src="${icon}"><span>Rollcall</span></div>
  <div class="lock" style="background:#0B141A;margin-top:12px"><img src="${icon}"><span style="color:#fff">Rollcall</span></div></div>
 <div class="card"><h2>Variants</h2><div class="vars">
  <div class="v" style="background:#E7F8EF"><img src="${icon}"></div>
  <div class="v" style="background:#fff;box-shadow:inset 0 0 0 1px #e3e8e6"><img src="${mono}"></div>
  <div class="v" style="background:#fff;box-shadow:inset 0 0 0 1px #e3e8e6"><div class="m">${mark('#008069')}</div></div>
  <div class="v" style="background:#075E54"><div class="m">${mark('#fff')}</div></div></div>
  <h2 style="margin-top:28px">Colour</h2><div class="sws">
  ${swatch('#25D366', 'Signal', 'Gradient start', true)}${swatch('#128C7E', 'Teal', 'Gradient end', true)}${swatch('#008069', 'Action', 'One-colour mark', true)}${swatch('#111B21', 'Ink', 'Mono, wordmark', true)}</div></div>
</div>`, 'rollcall-brand-sheet', 1600, 1000);
} finally {
  try { rmSync(tmp, { recursive: true, force: true }); } catch { /* Chrome may hold the profile */ }
}
