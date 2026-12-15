// Checks the zip in release/ before it ships: right version, agreed permissions, nothing missing, nothing remote.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { strFromU8, unzipSync } from 'fflate';

const root = join(import.meta.dirname, '..');
const problems = [];
const same = (a, b) => JSON.stringify([...(a ?? [])].sort()) === JSON.stringify([...b].sort());

const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const files = unzipSync(readFileSync(join(root, 'release', `rollcall-${version}.zip`)));
const manifest = JSON.parse(strFromU8(files['manifest.json']));

if (manifest.version !== version) problems.push(`manifest.json is ${manifest.version} but package.json is ${version}`);
const { GITHUB_REF_TYPE, GITHUB_REF_NAME } = process.env;
if (GITHUB_REF_TYPE === 'tag' && GITHUB_REF_NAME !== `v${version}`) problems.push(`tag ${GITHUB_REF_NAME} doesn't match version ${version}`);

// Adding a permission is a promise to users (see CONTRIBUTING.md), so it has to be changed here on purpose too.
if (!same(manifest.permissions, ['activeTab', 'scripting', 'downloads', 'storage'])) problems.push(`permissions changed: ${manifest.permissions}`);
if (!same(manifest.host_permissions, ['https://web.whatsapp.com/*'])) problems.push(`host permissions changed: ${manifest.host_permissions}`);
for (const key of ['optional_permissions', 'optional_host_permissions', 'content_scripts', 'externally_connectable']) {
  if (manifest[key]) problems.push(`unexpected "${key}" in the manifest`);
}

const page = manifest.action.default_popup;
const html = files[page] ? strFromU8(files[page]) : '';
const links = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
for (const link of links.filter((l) => /^(https?:)?\/\//.test(l))) problems.push(`${page} loads a remote file: ${link}`);
const needed = [page, 'content.js', ...Object.values(manifest.icons), ...Object.values(manifest.action.default_icon), ...links.filter((l) => !/^(\w+:|\/\/|#)/.test(l)).map((l) => l.replace(/^\.?\//, ''))];
for (const file of new Set(needed)) if (!files[file]) problems.push(`missing file: ${file}`);

if (problems.length) {
  console.error(problems.map((p) => `✗ ${p}`).join('\n'));
  process.exit(1);
}
console.log(`✓ rollcall-${version}.zip: ${Object.keys(files).length} files, permissions unchanged, nothing remote`);
