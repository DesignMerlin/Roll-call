import { describe, expect, it } from 'vitest';
import {
  classify,
  classifyRow,
  cleanPhone,
  isMobile,
  looksLikePhone,
  normalizeAll,
  stripInvisible,
  toE164,
} from '../src/lib/normalize';

describe('toE164', () => {
  it('handles Nigerian international format', () => {
    expect(toE164('+234 803 123 4567')).toBe('+2348031234567');
    expect(toE164('+234-803-123-4567')).toBe('+2348031234567');
    expect(toE164('(+234) 803 123 4567')).toBe('+2348031234567');
  });

  it('handles Nigerian local 080… format with default country NG', () => {
    expect(toE164('0803 123 4567')).toBe('+2348031234567');
    expect(toE164('08031234567', 'NG')).toBe('+2348031234567');
  });

  it('handles UK numbers', () => {
    expect(toE164('+44 7911 123456')).toBe('+447911123456');
    expect(toE164('07911 123456', 'GB')).toBe('+447911123456');
  });

  it('handles US numbers', () => {
    expect(toE164('+1 (415) 555-2671')).toBe('+14155552671');
    expect(toE164('415-555-2671', 'US')).toBe('+14155552671');
  });

  it('treats a 00 prefix as international', () => {
    expect(toE164('00234 803 123 4567')).toBe('+2348031234567');
  });

  it('strips invisible characters WhatsApp Web inserts', () => {
    const wrapped = '‪+234 803 123 4567‬‎';
    expect(toE164(wrapped)).toBe('+2348031234567');
    expect(toE164('‏+44 7911 123456‏')).toBe('+447911123456');
  });

  it('rejects junk', () => {
    expect(toE164('')).toBeNull();
    expect(toE164('hello')).toBeNull();
    expect(toE164('+234 123')).toBeNull();
    expect(toE164('+999 1234 5678')).toBeNull();
    expect(toE164('0000000000')).toBeNull();
  });
});

describe('cleanPhone / stripInvisible', () => {
  it('removes formatting but keeps a leading +', () => {
    expect(cleanPhone(' +234 (803) 123-4567 ')).toBe('+2348031234567');
    expect(cleanPhone('0803.123.4567')).toBe('08031234567');
  });
  it('removes bidi and no-break characters', () => {
    expect(stripInvisible('‪Hello World‬')).toBe('Hello World');
  });
});

describe('looksLikePhone', () => {
  it('recognises numbers', () => {
    expect(looksLikePhone('+234 803 123 4567')).toBe(true);
    expect(looksLikePhone('‪+1 415-555-2671‬')).toBe(true);
    expect(looksLikePhone('0803 123 4567')).toBe(true);
  });
  it('rejects names and short codes', () => {
    expect(looksLikePhone('You')).toBe(false);
    expect(looksLikePhone('Mum 🌸')).toBe(false);
    expect(looksLikePhone('Ade 2')).toBe(false);
    expect(looksLikePhone('~ Tunde')).toBe(false);
    expect(looksLikePhone('12345')).toBe(false);
  });
});

describe('classify', () => {
  it('classifies phone numbers', () => {
    expect(classify('+234 803 123 4567')).toEqual({
      kind: 'phone',
      e164: '+2348031234567',
      raw: '+234 803 123 4567',
    });
  });
  it('classifies saved-contact names and "You" as names', () => {
    expect(classify('Chidi Okafor').kind).toBe('name');
    expect(classify('You').kind).toBe('name');
    expect(classify('Aunty Ngozi 💐').kind).toBe('name');
  });
  it('classifies phone-shaped junk as invalid', () => {
    expect(classify('+234 000 000').kind).toBe('invalid');
  });
  it('classifies blank text as empty', () => {
    expect(classify('‎  ').kind).toBe('empty');
  });
});

describe('classifyRow', () => {
  it('prefers a phone number anywhere in the row', () => {
    const r = classifyRow(['~ Tunde', '+234 803 123 4567', 'Hey there! I am using WhatsApp.']);
    expect(r).toMatchObject({ kind: 'phone', e164: '+2348031234567' });
  });
  it('falls back to the first name', () => {
    const r = classifyRow(['Chidi Okafor', 'Busy']);
    expect(r).toMatchObject({ kind: 'name', name: 'Chidi Okafor' });
  });
  it('reports empty rows', () => {
    expect(classifyRow([]).kind).toBe('empty');
  });
});

describe('normalizeAll', () => {
  it('deduplicates different spellings of the same number and counts invalids', () => {
    const r = normalizeAll([
      '+234 803 123 4567',
      '08031234567',
      '‪+234-803-123-4567‬',
      '+44 7911 123456',
      'garbage',
      '+1 415 555 2671',
    ]);
    expect(r.numbers).toEqual(['+2348031234567', '+447911123456', '+14155552671']);
    expect(r.duplicates).toBe(2);
    expect(r.invalid).toBe(1);
  });
});

describe('isMobile', () => {
  it('detects mobiles vs fixed lines', () => {
    expect(isMobile('+2348031234567')).toBe(true);
    expect(isMobile('+447911123456')).toBe(true);
    expect(isMobile('+442079460000')).toBe(false);
  });
});
