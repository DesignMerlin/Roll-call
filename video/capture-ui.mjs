// Captures the real Rollcall popup (dev server + mock data) as crisp 3x PNG layers for the video.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const here = import.meta.dirname;
const root = join(here, '..');
const out = join(here, 'assets/ui');
mkdirSync(out, { recursive: true });

const { createServer } = await import(pathToFileURL(join(root, 'node_modules/vite/dist/node/index.js')).href);
const server = await createServer({ configFile: join(root, 'vite.config.ts'), server: { port: 5198, strictPort: true, host: '127.0.0.1' } });
await server.listen();
const base = 'http://127.0.0.1:5198/';

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--hide-scrollbars'],
});

async function open(query, height = 600) {
  const page = await browser.newPage();
  await page.setViewport({ width: 360, height, deviceScaleFactor: 3 });
  await page.evaluateOnNewDocument(() => localStorage.removeItem('rollcall-theme'));
  await page.goto(base + query, { waitUntil: 'networkidle0' });
  await page.addStyleTag({ content: 'html{scrollbar-width:none} *{caret-color:transparent}' });
  await new Promise((r) => setTimeout(r, 1800)); // let count-ups and entrances settle
  return page;
}

const card = (page, title) =>
  page.evaluateHandle((t) => [...document.querySelectorAll('[data-slot=card-title]')].find((e) => e.innerText.trim().endsWith(t))?.closest('[data-slot=card]'), title);

async function shot(el, name) {
  await el.screenshot({ path: join(out, `${name}.png`), omitBackground: true });
  console.log(name);
}

try {
  // Full popups
  let p = await open('?s=idle&theme=light', 640);
  await p.screenshot({ path: join(out, 'popup-idle.png') }); console.log('popup-idle');
  await (await p.$('header')).screenshot({ path: join(out, 'header-idle.png') }); console.log('header-idle');
  await p.close();

  p = await open('?s=running&theme=light', 640);
  await p.screenshot({ path: join(out, 'popup-running.png') }); console.log('popup-running');
  await shot(await card(p, 'Extract numbers'), 'card-extract-running');
  await p.close();

  p = await open('?s=done&theme=light', 640);
  await p.screenshot({ path: join(out, 'popup-done.png') }); console.log('popup-done');
  await (await p.$('header')).screenshot({ path: join(out, 'header-done.png') }); console.log('header-done');
  await shot(await card(p, 'Open the members list'), 'card-found');
  await shot(await card(p, 'Extract numbers'), 'card-extract-done');
  await shot(await card(p, 'Results'), 'card-results');
  await shot(await card(p, 'Match saved contacts'), 'card-dropzone');
  await shot(await card(p, 'Export'), 'card-export');
  await p.close();

  p = await open('?s=done&c=1&theme=light', 1400);
  await shot(await card(p, 'Match saved contacts'), 'card-contacts-loaded');
  await shot(await card(p, 'Needs review'), 'card-review');
  await p.close();

  p = await open('?s=done&theme=dark', 640);
  await p.screenshot({ path: join(out, 'popup-done-dark.png') }); console.log('popup-done-dark');
  await p.close();
} finally {
  await browser.close();
  await server.close();
}
process.exit(0);
