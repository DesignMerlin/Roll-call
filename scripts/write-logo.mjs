// Writes the master logo SVGs (app icon + brand kit) from scripts/brand-mark.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appIcon, markOnly } from './brand-mark.mjs';
const root = join(import.meta.dirname, '..');
const brand = join(root, 'store/brand');
mkdirSync(brand, { recursive: true });
writeFileSync(join(root, 'public/icons/icon.svg'), appIcon());
writeFileSync(join(brand, 'rollcall-app-icon.svg'), appIcon());
writeFileSync(join(brand, 'rollcall-app-icon-mono.svg'), appIcon('#111B21'));
for (const [n, c] of [['green', '#008069'], ['black', '#111B21'], ['white', '#FFFFFF']]) writeFileSync(join(brand, `rollcall-mark-${n}.svg`), markOnly(c));
console.log('logo svgs written');
