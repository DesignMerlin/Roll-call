/**
 * CSV and XLSX export. One column, "phone_number", E.164 values.
 * Pure builders are separate from the download so they can be tested.
 */
import { utils, write } from 'xlsx';

export const COLUMN = 'phone_number';

/** UTF-8 CSV with BOM (so Excel opens it as UTF-8) and CRLF line endings. */
export function buildCsv(numbers: string[]): string {
  const escape = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return '﻿' + [COLUMN, ...numbers].map(escape).join('\r\n') + '\r\n';
}

/** XLSX workbook bytes. Numbers are stored as text so Excel keeps the "+". */
export function buildXlsx(numbers: string[]): Uint8Array {
  const sheet = utils.aoa_to_sheet([[COLUMN], ...numbers.map((n) => [n])]);
  for (let r = 1; r <= numbers.length; r++) {
    const cell = sheet[utils.encode_cell({ r, c: 0 })];
    if (cell) {
      cell.t = 's';
      cell.z = '@';
    }
  }
  sheet['!cols'] = [{ wch: 20 }];
  const book = utils.book_new();
  utils.book_append_sheet(book, sheet, 'Numbers');
  return write(book, { type: 'array', bookType: 'xlsx' }) as Uint8Array;
}

/** "My Group 🎉 / 2024" → "my-group-2024". Falls back to "whatsapp-group". */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  return slug || 'whatsapp-group';
}

function localDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** `<group-name>-numbers-YYYY-MM-DD.<ext>` */
export function exportFilename(groupName: string, ext: 'csv' | 'xlsx', date = new Date()): string {
  return `${slugify(groupName)}-numbers-${localDate(date)}.${ext}`;
}

/** Save through chrome.downloads (no network; the blob URL is local). */
export async function downloadBlob(blob: Blob, filename: string): Promise<void> {
  const url = URL.createObjectURL(blob);
  try {
    await chrome.downloads.download({ url, filename, saveAs: true });
  } finally {
    // Give Chrome a moment to start reading the blob before revoking it.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}

export function downloadCsv(numbers: string[], groupName: string) {
  const blob = new Blob([buildCsv(numbers)], { type: 'text/csv;charset=utf-8' });
  return downloadBlob(blob, exportFilename(groupName, 'csv'));
}

export function downloadXlsx(numbers: string[], groupName: string) {
  const blob = new Blob([buildXlsx(numbers) as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  return downloadBlob(blob, exportFilename(groupName, 'xlsx'));
}
