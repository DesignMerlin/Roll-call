// Zips dist/ into release/rollcall-<version>.zip for the Chrome Web Store.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { zipSync } from 'fflate';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const { version } = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'));

const files = {};
for (const entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || entry.name.endsWith('.svg')) continue; // icon source isn't used at runtime
  const full = join(entry.parentPath, entry.name);
  files[relative(dist, full).split(sep).join('/')] = readFileSync(full);
}
mkdirSync(join(root, 'release'), { recursive: true });
const out = join(root, 'release', `rollcall-${version}.zip`);
writeFileSync(out, zipSync(files, { level: 9 }));
console.log(`release/rollcall-${version}.zip`, Object.keys(files).length, 'files');
