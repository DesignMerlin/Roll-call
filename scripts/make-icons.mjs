// Renders public/icons/icon.svg to the PNG sizes Chrome needs.
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const dir = join(import.meta.dirname, '../public/icons');
const svg = await readFile(join(dir, 'icon.svg'));
for (const size of [16, 32, 48, 128]) {
  await sharp(svg, { density: 384 }).resize(size, size).png().toFile(join(dir, `icon-${size}.png`));
}
console.log('icons written');
