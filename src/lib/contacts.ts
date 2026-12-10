/**
 * Local contact import (Google Contacts CSV, vCard) and name matching used to
 * resolve group members that WhatsApp Web shows by saved name instead of by
 * number. Everything here is pure and runs in the popup only.
 */
import { isMobile, stripInvisible, toE164, type CountryCode } from './normalize';

export interface Contact {
  name: string;
  phones: string[]; // raw, as found in the file
}

// ───────────────────────── CSV ─────────────────────────

/** RFC 4180 CSV parser: quoted fields, escaped quotes, newlines in quotes. */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ''));
}

/**
 * Google Contacts CSV. Handles both the current export ("First Name",
 * "Last Name", "Phone 1 - Value") and the legacy one ("Name", "Given Name",
 * "Family Name", "Phone 1 - Value"). A cell may hold several numbers joined
 * by " ::: ".
 */
export function parseGoogleCsv(text: string): Contact[] {
  const [header, ...rows] = parseCsvRows(text);
  if (!header) return [];
  const h = header.map((c) => c.trim().toLowerCase());
  const col = (...names: string[]) => names.map((n) => h.indexOf(n)).find((i) => i >= 0) ?? -1;

  const nameCol = col('name', 'display name', 'full name');
  const firstCol = col('first name', 'given name');
  const middleCol = col('middle name', 'additional name');
  const lastCol = col('last name', 'family name');
  const nickCol = col('nickname');
  const orgCol = col('organization name', 'organization 1 - name', 'company');
  const phoneCols = h
    .map((c, i) => (/^phone \d+ - value$/.test(c) || c === 'phone' || c === 'mobile phone' ? i : -1))
    .filter((i) => i >= 0);

  const contacts: Contact[] = [];
  for (const r of rows) {
    const get = (i: number) => (i >= 0 ? (r[i] ?? '').trim() : '');
    const name =
      get(nameCol) ||
      [get(firstCol), get(middleCol), get(lastCol)].filter(Boolean).join(' ') ||
      get(nickCol) ||
      get(orgCol);
    const phones = phoneCols
      .flatMap((i) => get(i).split(':::'))
      .map((p) => p.trim())
      .filter(Boolean);
    if (name && phones.length) contacts.push({ name, phones });
  }
  return contacts;
}

// ───────────────────────── vCard ─────────────────────────

function decodeQuotedPrintable(value: string, charset = 'utf-8'): string {
  const joined = value.replace(/=\r?\n/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < joined.length; i++) {
    if (joined[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(joined.slice(i + 1, i + 3))) {
      bytes.push(parseInt(joined.slice(i + 1, i + 3), 16));
      i += 2;
    } else bytes.push(joined.charCodeAt(i));
  }
  try {
    return new TextDecoder(charset).decode(new Uint8Array(bytes));
  } catch {
    return new TextDecoder().decode(new Uint8Array(bytes));
  }
}

function unescapeVcard(v: string): string {
  return v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');
}

/** vCard 2.1 / 3.0 / 4.0 (one or many cards per file). */
export function parseVcf(text: string): Contact[] {
  // Unfold: a line starting with space/tab continues the previous one.
  // vCard 2.1 quoted-printable soft breaks ("=" at end of line) are joined too.
  const unfolded = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '');
  const lines: string[] = [];
  for (const line of unfolded.split('\n')) {
    const prev = lines[lines.length - 1];
    if (prev !== undefined && /ENCODING=QUOTED-PRINTABLE/i.test(prev) && prev.endsWith('=')) {
      lines[lines.length - 1] = prev + '\n' + line;
    } else lines.push(line);
  }

  const contacts: Contact[] = [];
  let card: { fn: string; n: string; org: string; phones: string[] } | null = null;
  for (const line of lines) {
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const left = line.slice(0, colon);
    let value = line.slice(colon + 1);
    const [rawProp, ...params] = left.split(';');
    const prop = rawProp.replace(/^item\d+\./i, '').toUpperCase();
    const paramStr = params.join(';');
    if (/ENCODING=QUOTED-PRINTABLE/i.test(paramStr)) {
      const charset = /CHARSET=([^;]+)/i.exec(paramStr)?.[1];
      value = decodeQuotedPrintable(value, charset);
    }
    value = value.trim();

    if (prop === 'BEGIN' && value.toUpperCase() === 'VCARD') card = { fn: '', n: '', org: '', phones: [] };
    else if (!card) continue;
    else if (prop === 'END') {
      const name = card.fn || card.n || card.org;
      if (name && card.phones.length) contacts.push({ name, phones: card.phones });
      card = null;
    } else if (prop === 'FN') card.fn = unescapeVcard(value);
    else if (prop === 'N') {
      // N:Family;Given;Middle;Prefix;Suffix
      const [family = '', given = '', middle = ''] = value.split(/(?<!\\);/).map(unescapeVcard);
      card.n = [given, middle, family].map((s) => s.trim()).filter(Boolean).join(' ');
    } else if (prop === 'ORG') card.org = unescapeVcard(value.split(';')[0]);
    else if (prop === 'TEL') {
      const tel = value.replace(/^tel:/i, '');
      if (tel) card.phones.push(tel);
    }
  }
  return contacts;
}

/** Pick a parser by file name / content. */
export function parseContactsFile(fileName: string, text: string): Contact[] {
  if (/\.vcf$|\.vcard$/i.test(fileName) || /^\s*BEGIN:VCARD/i.test(text)) return parseVcf(text);
  return parseGoogleCsv(text);
}

// ───────────────────────── Names ─────────────────────────

/**
 * Lowercase, strip emoji, invisible characters and punctuation, fold
 * accents, collapse whitespace. "  Ádé 🌸 O. " → "ade o"
 */
export function normalizeName(name: string): string {
  return stripInvisible(name)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '') // accents
    .replace(/\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|[‍︎️⃣]/gu, ' ')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(normalized: string): string[] {
  return normalized.split(' ').filter(Boolean);
}

// ───────────────────────── Numbers per contact ─────────────────────────

export interface NumberChoice {
  /** Valid, deduplicated E.164 numbers across the candidate contacts. */
  options: string[];
  /** Set when one number is clearly the right one (single valid mobile). */
  preferred: string | null;
}

export function chooseNumber(phones: string[], defaultCountry: CountryCode): NumberChoice {
  const options = [...new Set(phones.map((p) => toE164(p, defaultCountry)).filter((p): p is string => !!p))];
  const mobiles = options.filter(isMobile);
  if (mobiles.length === 1) return { options, preferred: mobiles[0] };
  if (mobiles.length === 0 && options.length === 1) return { options, preferred: options[0] };
  return { options, preferred: null };
}

// ───────────────────────── Matching ─────────────────────────

export type ReviewReason = 'duplicate-name' | 'fuzzy' | 'multiple-numbers' | 'no-match' | 'no-valid-number';

export interface Candidate {
  contactName: string;
  numbers: string[];
}

export interface AutoMatch {
  memberName: string;
  contactName: string;
  number: string;
}

export interface ReviewItem {
  memberName: string;
  reason: ReviewReason;
  candidates: Candidate[];
  /** Numbers the user can pick from (flattened, deduplicated). */
  options: string[];
}

export interface MatchResult {
  auto: AutoMatch[];
  review: ReviewItem[];
}

/**
 * Match WhatsApp display names to imported contacts.
 * 1. Exact match on the normalised name. One contact + one clear number → auto.
 *    Several contacts with that name → review (duplicate-name).
 *    One contact with several mobiles → review (multiple-numbers).
 * 2. Otherwise a cautious fuzzy match: same first and last token, or the same
 *    set of tokens in another order. Never auto-accepted.
 * 3. Otherwise → review (no-match), which the user can only skip.
 */
export function matchNames(memberNames: string[], contacts: Contact[], defaultCountry: CountryCode = 'NG'): MatchResult {
  const byName = new Map<string, Contact[]>();
  for (const c of contacts) {
    const key = normalizeName(c.name);
    if (!key) continue;
    const list = byName.get(key) ?? [];
    list.push(c);
    byName.set(key, list);
  }
  const keys = [...byName.keys()];

  const auto: AutoMatch[] = [];
  const review: ReviewItem[] = [];
  const toCandidates = (list: Contact[]): Candidate[] =>
    list.map((c) => ({ contactName: c.name, numbers: chooseNumber(c.phones, defaultCountry).options }));
  const flatten = (cands: Candidate[]) => [...new Set(cands.flatMap((c) => c.numbers))];

  for (const memberName of memberNames) {
    const key = normalizeName(memberName);
    if (!key || key === 'you') continue;

    const exact = byName.get(key);
    if (exact) {
      const candidates = toCandidates(exact);
      const options = flatten(candidates);
      if (exact.length > 1) {
        // Two contacts with the same name may still be the same person with
        // the same number; only then is it safe.
        if (options.length === 1) auto.push({ memberName, contactName: exact[0].name, number: options[0] });
        else review.push({ memberName, reason: 'duplicate-name', candidates, options });
        continue;
      }
      const choice = chooseNumber(exact[0].phones, defaultCountry);
      if (choice.preferred) auto.push({ memberName, contactName: exact[0].name, number: choice.preferred });
      else
        review.push({
          memberName,
          reason: choice.options.length ? 'multiple-numbers' : 'no-valid-number',
          candidates,
          options: choice.options,
        });
      continue;
    }

    const mt = tokens(key);
    const fuzzyKeys = keys.filter((k) => {
      const ct = tokens(k);
      if (mt.length < 2 || ct.length < 2) return false;
      const sameEnds = mt[0] === ct[0] && mt[mt.length - 1] === ct[ct.length - 1];
      const sameSet = mt.length === ct.length && [...mt].sort().join(' ') === [...ct].sort().join(' ');
      return sameEnds || sameSet;
    });
    if (fuzzyKeys.length) {
      const candidates = toCandidates(fuzzyKeys.flatMap((k) => byName.get(k)!));
      review.push({ memberName, reason: 'fuzzy', candidates, options: flatten(candidates) });
    } else {
      review.push({ memberName, reason: 'no-match', candidates: [], options: [] });
    }
  }
  return { auto, review };
}
