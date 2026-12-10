import { describe, expect, it } from 'vitest';
import {
  chooseNumber,
  matchNames,
  normalizeName,
  parseContactsFile,
  parseCsvRows,
  parseGoogleCsv,
  parseVcf,
} from '../src/lib/contacts';

const GOOGLE_CSV_NEW = [
  'First Name,Middle Name,Last Name,Nickname,Organization Name,Labels,Phone 1 - Label,Phone 1 - Value,Phone 2 - Label,Phone 2 - Value',
  'Chidi,,Okafor,,,* myContacts,Mobile,+234 803 123 4567,,',
  '"Ngozi ""Aunty""",,Eze,,,* myContacts,Mobile,0805 555 1234 ::: 0806 555 9876,Home,01 234 5678',
  'Tunde,,Bakare,,,* myContacts,Work,+234 1 234 5678,,',
  ',,,,Acme Ltd,,Work,+44 20 7946 0000,,',
  'No,,Phone,,,* myContacts,,,,',
].join('\r\n');

const GOOGLE_CSV_LEGACY = [
  'Name,Given Name,Additional Name,Family Name,Phone 1 - Type,Phone 1 - Value',
  'Sarah Jones,Sarah,,Jones,Mobile,+44 7911 123456',
  ',John,,Smith,Mobile,"(415) 555-2671"',
].join('\n');

const VCF = `BEGIN:VCARD
VERSION:3.0
FN:Chidi Okafor
N:Okafor;Chidi;;;
TEL;TYPE=CELL:+234 803 123 4567
END:VCARD
BEGIN:VCARD
VERSION:3.0
N:Adeyemi;Bola;;;
item1.TEL;type=CELL:0807 111 2222
TEL;TYPE=WORK:+234 1 234 5678
END:VCARD
BEGIN:VCARD
VERSION:2.1
N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:;=C3=81d=C3=A9;;;
FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:=C3=81d=C3=A9 =F0=9F=8C=B8
TEL;CELL:+2348099998888
END:VCARD
BEGIN:VCARD
VERSION:4.0
FN:Long Folded
 Name
TEL;VALUE=uri;TYPE="voice,cell":tel:+1-415-555-2671
END:VCARD
BEGIN:VCARD
VERSION:3.0
FN:No Number
END:VCARD
`;

describe('parseCsvRows', () => {
  it('handles quotes, escaped quotes, embedded newlines and a BOM', () => {
    const rows = parseCsvRows('﻿a,"b,c","say ""hi""","line\nbreak"\r\n1,2,3,4\r\n');
    expect(rows).toEqual([
      ['a', 'b,c', 'say "hi"', 'line\nbreak'],
      ['1', '2', '3', '4'],
    ]);
  });
});

describe('parseGoogleCsv', () => {
  it('parses the current Google Contacts export', () => {
    const contacts = parseGoogleCsv(GOOGLE_CSV_NEW);
    expect(contacts).toEqual([
      { name: 'Chidi Okafor', phones: ['+234 803 123 4567'] },
      { name: 'Ngozi "Aunty" Eze', phones: ['0805 555 1234', '0806 555 9876', '01 234 5678'] },
      { name: 'Tunde Bakare', phones: ['+234 1 234 5678'] },
      { name: 'Acme Ltd', phones: ['+44 20 7946 0000'] },
    ]);
  });

  it('parses the legacy Google Contacts export', () => {
    expect(parseGoogleCsv(GOOGLE_CSV_LEGACY)).toEqual([
      { name: 'Sarah Jones', phones: ['+44 7911 123456'] },
      { name: 'John Smith', phones: ['(415) 555-2671'] },
    ]);
  });
});

describe('parseVcf', () => {
  it('parses vCard 2.1, 3.0 and 4.0 cards', () => {
    expect(parseVcf(VCF)).toEqual([
      { name: 'Chidi Okafor', phones: ['+234 803 123 4567'] },
      { name: 'Bola Adeyemi', phones: ['0807 111 2222', '+234 1 234 5678'] },
      { name: 'Ádé 🌸', phones: ['+2348099998888'] },
      { name: 'Long FoldedName', phones: ['+1-415-555-2671'] },
    ]);
  });

  it('handles CRLF line endings', () => {
    expect(parseVcf(VCF.replace(/\n/g, '\r\n'))).toHaveLength(4);
  });
});

describe('parseContactsFile', () => {
  it('chooses the parser by name or content', () => {
    expect(parseContactsFile('contacts.vcf', VCF)).toHaveLength(4);
    expect(parseContactsFile('export.txt', VCF)).toHaveLength(4);
    expect(parseContactsFile('contacts.csv', GOOGLE_CSV_LEGACY)).toHaveLength(2);
  });
});

describe('normalizeName', () => {
  it('lowercases, trims and collapses whitespace', () => {
    expect(normalizeName('  Chidi   OKAFOR ')).toBe('chidi okafor');
  });
  it('strips emoji, skin tones, flags and ZWJ sequences', () => {
    expect(normalizeName('Ngozi 💐')).toBe('ngozi');
    expect(normalizeName('👩🏾‍💻 Ada 🇳🇬')).toBe('ada');
  });
  it('strips invisible characters and accents', () => {
    expect(normalizeName('‪Ádé‬‎')).toBe('ade');
  });
  it('strips punctuation', () => {
    expect(normalizeName('Dr. Bola-Adeyemi (Work)')).toBe('dr bola adeyemi work');
  });
});

describe('chooseNumber', () => {
  it('prefers the single valid mobile among several numbers', () => {
    expect(chooseNumber(['+44 20 7946 0000', '+44 7911 123456'], 'NG')).toEqual({
      options: ['+442079460000', '+447911123456'],
      preferred: '+447911123456',
    });
  });
  it('uses the only valid number even if it is not a mobile', () => {
    expect(chooseNumber(['+44 20 7946 0000', 'junk'], 'NG').preferred).toBe('+442079460000');
  });
  it('asks the user when there are several mobiles', () => {
    const c = chooseNumber(['0805 555 1234', '0806 555 9876'], 'NG');
    expect(c.preferred).toBeNull();
    expect(c.options).toEqual(['+2348055551234', '+2348065559876']);
  });
  it('deduplicates the same number written differently', () => {
    expect(chooseNumber(['+234 803 123 4567', '08031234567'], 'NG')).toEqual({
      options: ['+2348031234567'],
      preferred: '+2348031234567',
    });
  });
});

describe('matchNames', () => {
  const contacts = [
    { name: 'Chidi Okafor', phones: ['+234 803 123 4567'] },
    { name: 'Ngozi Eze', phones: ['0805 555 1234', '0806 555 9876'] },
    { name: 'Emeka', phones: ['0807 000 0001'] },
    { name: 'Emeka', phones: ['0807 000 0002'] },
    { name: 'Funmi', phones: ['0809 000 0003'] },
    { name: 'funmi 🌺', phones: ['+234 809 000 0003'] },
    { name: 'Bola Ade Adeyemi', phones: ['0807 111 2222'] },
    { name: 'Kemi Bad', phones: ['12'] },
  ];

  it('auto-matches exact names (ignoring case and emoji)', () => {
    const r = matchNames(['chidi okafor 😎'], contacts);
    expect(r.auto).toEqual([{ memberName: 'chidi okafor 😎', contactName: 'Chidi Okafor', number: '+2348031234567' }]);
    expect(r.review).toEqual([]);
  });

  it('sends duplicate names with different numbers to review', () => {
    const r = matchNames(['Emeka'], contacts);
    expect(r.auto).toEqual([]);
    expect(r.review[0]).toMatchObject({
      reason: 'duplicate-name',
      options: ['+2348070000001', '+2348070000002'],
    });
    expect(r.review[0].candidates).toHaveLength(2);
  });

  it('auto-matches duplicate names that share one number', () => {
    expect(matchNames(['Funmi'], contacts).auto).toEqual([
      { memberName: 'Funmi', contactName: 'Funmi', number: '+2348090000003' },
    ]);
  });

  it('sends a contact with several mobiles to review', () => {
    const r = matchNames(['Ngozi Eze'], contacts);
    expect(r.review[0]).toMatchObject({ reason: 'multiple-numbers', options: ['+2348055551234', '+2348065559876'] });
  });

  it('never auto-accepts fuzzy matches', () => {
    const r = matchNames(['Bola Adeyemi', 'Okafor Chidi'], contacts);
    expect(r.auto).toEqual([]);
    expect(r.review.map((x) => [x.memberName, x.reason, x.options])).toEqual([
      ['Bola Adeyemi', 'fuzzy', ['+2348071112222']],
      ['Okafor Chidi', 'fuzzy', ['+2348031234567']],
    ]);
  });

  it('does not fuzzy-match on a single shared first name', () => {
    const r = matchNames(['Chidi'], contacts);
    expect(r.review[0].reason).toBe('no-match');
  });

  it('reports contacts without a valid number', () => {
    expect(matchNames(['Kemi Bad'], contacts).review[0].reason).toBe('no-valid-number');
  });

  it('skips "You"', () => {
    expect(matchNames(['You'], contacts)).toEqual({ auto: [], review: [] });
  });
});
