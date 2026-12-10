import { describe, expect, it } from 'vitest';
import { read, utils } from 'xlsx';
import { buildCsv, buildXlsx, exportFilename, slugify } from '../src/lib/exporters';

const numbers = ['+2348031234567', '+447911123456', '+14155552671'];

describe('buildCsv', () => {
  it('writes a BOM, a single phone_number column and CRLF rows', () => {
    expect(buildCsv(numbers)).toBe('﻿phone_number\r\n+2348031234567\r\n+447911123456\r\n+14155552671\r\n');
  });
  it('writes just the header when empty', () => {
    expect(buildCsv([])).toBe('﻿phone_number\r\n');
  });
});

describe('buildXlsx', () => {
  it('round-trips as text cells with the + kept', () => {
    const book = read(buildXlsx(numbers), { type: 'array' });
    const sheet = book.Sheets[book.SheetNames[0]];
    expect(utils.sheet_to_json(sheet, { header: 1 })).toEqual([['phone_number'], ...numbers.map((n) => [n])]);
    expect(sheet.A2.t).toBe('s');
  });
});

describe('filenames', () => {
  it('slugifies group names', () => {
    expect(slugify('Lagos Runners 🏃🏾 / 2024')).toBe('lagos-runners-2024');
    expect(slugify('Église Saint-Ánne')).toBe('eglise-saint-anne');
    expect(slugify('🎉🎉')).toBe('whatsapp-group');
  });
  it('builds <group>-numbers-YYYY-MM-DD', () => {
    expect(exportFilename('Lagos Runners', 'csv', new Date(2026, 0, 5))).toBe('lagos-runners-numbers-2026-01-05.csv');
    expect(exportFilename('', 'xlsx', new Date(2026, 11, 8))).toBe('whatsapp-group-numbers-2026-12-08.xlsx');
  });
});
