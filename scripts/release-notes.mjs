// Prints one version's section of CHANGELOG.md:  node scripts/release-notes.mjs 1.0.0
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const version = process.argv[2];
const sections = readFileSync(join(import.meta.dirname, '../CHANGELOG.md'), 'utf8').replace(/\r\n/g, '\n').split(/^## /m).slice(1);
const section = sections.find((s) => s.split('\n', 1)[0].trim() === version);
const notes = section?.slice(section.indexOf('\n')).trim();
if (!notes) {
  console.error(`✗ CHANGELOG.md has no notes under "## ${version}"`);
  process.exit(1);
}
console.log(notes);
