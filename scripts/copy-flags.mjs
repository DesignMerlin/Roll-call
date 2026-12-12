// Copies one 4:3 SVG flag per supported country into public/flags (shipped with the extension).
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const { getCountries } = createRequire(import.meta.url)('libphonenumber-js/max');
const src = 'node_modules/flag-icons/flags/4x3';
const out = 'public/flags';
const alias = { ac: 'sh-ac', ta: 'sh-ta' };

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
let n = 0;
for (const c of getCountries()) {
  const code = c.toLowerCase();
  const from = join(src, `${alias[code] ?? code}.svg`);
  if (existsSync(from)) copyFileSync(from, join(out, `${code}.svg`)), n++;
}
console.log(`copied ${n} flags to ${out}`);
