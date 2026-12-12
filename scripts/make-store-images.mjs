// Renders the Chrome Web Store images from the real popup with sample data.
// Needs Google Chrome. Usage: node scripts/make-store-images.mjs
import { createServer } from 'vite';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const out = join(root, 'store/images');
mkdirSync(out, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'rollcall-'));

// Shot pages are served by the same dev server, so they can scroll the popup iframe.
const pages = new Map();
const shotPages = {
  name: 'shot-pages',
  configureServer(s) {
    s.middlewares.use('/__shot/', (req, res) => {
      res.setHeader('content-type', 'text/html; charset=utf-8');
      res.end(pages.get(req.url.slice(1)) ?? '');
    });
  },
};
const PORT = 5199;
const server = await createServer({ configFile: join(root, 'vite.config.ts'), plugins: [shotPages], server: { port: PORT, strictPort: true, host: '127.0.0.1' } });
await server.listen();
const base = `http://127.0.0.1:${PORT}/`;

const font = readFileSync(join(root, 'node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2')).toString('base64');
const icon = readFileSync(join(root, 'public/icons/icon.svg')).toString('base64');
const css = `@font-face{font-family:Geist;font-weight:100 900;src:url(data:font/woff2;base64,${font})}
*{box-sizing:border-box}body{margin:0;font-family:Geist,sans-serif;color:#111b21;background:#e4ece8;overflow:hidden;position:relative}
h1{margin:0;font-weight:650;letter-spacing:-.035em;line-height:1.04;text-wrap:balance}p{margin:0;color:#4b5b63;line-height:1.45}`;

// y: how far down the popup to scroll; the window is 360x560 at 1.25 scale.
const shots = [
  { name: 'screenshot-1', title: 'Turn a group into a spreadsheet', body: 'Export to CSV or Excel, with duplicates removed and every number in international format.', query: '?s=done&theme=light', y: 'Export' },
  { name: 'screenshot-2', title: 'Click Extract and watch it count', body: 'Rollcall scrolls the member list for you. Stop whenever you like and keep what you have.', query: '?s=running&theme=light', y: 0 },
  { name: 'screenshot-3', title: 'Match your saved contacts', body: 'Import your contacts to fill in missing numbers. You confirm anything uncertain.', query: '?s=done&c=1&theme=light', y: 'Needs review' },
];

const run = promisify(execFile); // async, so the Vite server in this process can respond

async function shoot(html, name, w, h) {
  pages.set(name, html);
  await run(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', 
    `--user-data-dir=${join(tmp, 'profile')}`, `--window-size=${w},${h}`, '--virtual-time-budget=10000',
    `--screenshot=${join(out, `${name}.png`)}`, `${base}__shot/${name}`], { timeout: 40000 });
  console.log(`${name}.png`);
}

try {
  for (const s of shots) {
    await shoot(`<!doctype html><meta charset="utf-8"><style>${css}
body{width:1280px;height:800px}
.copy{position:absolute;left:88px;top:50%;transform:translateY(-50%);width:530px}
.brand{display:flex;align-items:center;gap:12px;font-size:24px;font-weight:600;letter-spacing:-.02em;margin-bottom:40px}
h1{font-size:68px;margin-bottom:24px}p{font-size:23px}
.win{position:absolute;right:104px;top:50%;width:450px;height:700px;margin-top:-350px;border-radius:16px;overflow:hidden;background:#f0f2f5;box-shadow:0 24px 64px rgb(7 40 34/.2),0 2px 8px rgb(7 40 34/.08)}
iframe{border:0;width:360px;height:560px;transform:scale(1.25);transform-origin:0 0}</style>
<div class="copy"><div class="brand"><img width="44" height="44" src="data:image/svg+xml;base64,${icon}">Rollcall</div><h1>${s.title}</h1><p>${s.body}</p></div>
<div class="win"><iframe src="${base}${s.query}"></iframe></div>
<script>const y=${JSON.stringify(s.y)},f=document.querySelector('iframe');
setInterval(()=>{try{const d=f.contentDocument;d.documentElement.style.scrollbarWidth='none';
const t=typeof y==='number'?y:[...d.querySelectorAll('[data-slot=card-title]')].find(e=>e.innerText.trim().endsWith(y)).closest('[data-slot=card]').getBoundingClientRect().top+f.contentWindow.scrollY-118;f.contentWindow.scrollTo(0,t)}catch{}},100)</script>`, s.name, 1280, 800);
  }
  await shoot(`<!doctype html><meta charset="utf-8"><style>${css}
body{width:440px;height:280px;background:#075e54;color:#fff}
img{position:absolute;left:32px;top:32px}h1{position:absolute;left:32px;bottom:72px;font-size:52px}p{position:absolute;left:34px;bottom:34px;font-size:19px;color:#d5ece5}</style>
<img width="68" height="68" src="data:image/svg+xml;base64,${icon}"><h1>Rollcall</h1><p>Group contacts to CSV &amp; Excel</p>`, 'promo-440x280', 440, 280);
} finally {
  await server.close();
  try { rmSync(tmp, { recursive: true, force: true }); } catch { /* Chrome may still hold the profile */ }
}
process.exit(0);
