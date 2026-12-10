/**
 * Pure phone-number helpers: cleaning, validation, classification.
 * No DOM, no chrome.* — safe to unit test and to use from both the
 * content script and the popup.
 */
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/max';

export type { CountryCode };

/**
 * Bidi marks, embeddings/overrides, zero-width characters, narrow and
 * normal no-break spaces, BOM. WhatsApp Web wraps numbers in several of these.
 */
const INVISIBLE_RE = /[​-‏‪-‮  ⁠-⁩﻿]/g;

/** Remove invisible/formatting characters and trim. */
export function stripInvisible(input: string): string {
  return input.replace(INVISIBLE_RE, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Strip everything a human uses to format a phone number:
 * invisibles, spaces, dashes, dots, slashes, brackets. Keeps a leading "+".
 */
export function cleanPhone(input: string): string {
  const s = stripInvisible(input).replace(/[\s\-–—.()[\]{}/\\]/g, '');
  // Keep a single leading "+", drop any others.
  const plus = s.startsWith('+') || s.startsWith('00') ? '+' : '';
  const digits = s.replace(/\D/g, '');
  // "00" international prefix → "+".
  return plus && s.startsWith('00') ? `+${digits.slice(2)}` : `${plus}${digits}`;
}

/**
 * True when the text is shaped like a phone number rather than a name:
 * only digits and formatting characters, with at least 7 digits.
 * "+234 803 123 4567" → true, "Mum 🌸" → false, "You" → false.
 */
export function looksLikePhone(input: string): boolean {
  const s = stripInvisible(input);
  if (!/^\+?[\d\s\-–—.()]+$/.test(s)) return false;
  const digits = s.replace(/\D/g, '');
  // A leading "+" is a strong signal, so short "+" strings count as (invalid) numbers.
  const min = s.startsWith('+') ? 4 : 7;
  return digits.length >= min && digits.length <= 17;
}

/** Parse and validate; returns E.164 ("+2348031234567") or null. */
export function toE164(input: string, defaultCountry: CountryCode = 'NG'): string | null {
  const cleaned = cleanPhone(input);
  if (!cleaned) return null;
  const parsed = parsePhoneNumberFromString(cleaned, defaultCountry);
  if (!parsed || !parsed.isValid()) return null;
  return parsed.number;
}

/** True when libphonenumber thinks the number is (or may be) a mobile. */
export function isMobile(e164: string): boolean {
  const parsed = parsePhoneNumberFromString(e164);
  const type = parsed?.getType();
  return type === 'MOBILE' || type === 'FIXED_LINE_OR_MOBILE';
}

export type Classification =
  | { kind: 'phone'; e164: string; raw: string }
  | { kind: 'invalid'; raw: string }
  | { kind: 'name'; name: string; raw: string }
  | { kind: 'empty'; raw: string };

/**
 * Classify one piece of member-row text.
 *  - phone-shaped + valid   → { kind: 'phone' }
 *  - phone-shaped + invalid → { kind: 'invalid' }
 *  - anything else          → { kind: 'name' } (saved contact name, "You", …)
 */
export function classify(input: string, defaultCountry: CountryCode = 'NG'): Classification {
  const raw = input ?? '';
  const visible = stripInvisible(raw);
  if (!visible) return { kind: 'empty', raw };
  if (looksLikePhone(visible)) {
    const e164 = toE164(visible, defaultCountry);
    return e164 ? { kind: 'phone', e164, raw } : { kind: 'invalid', raw };
  }
  return { kind: 'name', name: visible, raw };
}

/**
 * Pick the best classification for a member row from all the texts read
 * from it (title attributes, visible spans). A phone number anywhere in the
 * row wins; otherwise the first non-empty text is treated as the display name.
 * Secondary texts such as "~ Push name" or the member's About line are ignored
 * when deciding the name.
 */
export function classifyRow(texts: string[], defaultCountry: CountryCode = 'NG'): Classification {
  const results = texts.map((t) => classify(t, defaultCountry));
  const phone = results.find((r) => r.kind === 'phone');
  if (phone) return phone;
  const invalid = results.find((r) => r.kind === 'invalid');
  if (invalid) return invalid;
  const name = results.find((r) => r.kind === 'name');
  return name ?? { kind: 'empty', raw: texts.join(' ') };
}

/** Normalise many raw numbers to unique E.164 values, counting failures. */
export function normalizeAll(
  inputs: string[],
  defaultCountry: CountryCode = 'NG',
): { numbers: string[]; invalid: number; duplicates: number } {
  const seen = new Set<string>();
  let invalid = 0;
  let duplicates = 0;
  for (const input of inputs) {
    const e164 = toE164(input, defaultCountry);
    if (!e164) invalid++;
    else if (seen.has(e164)) duplicates++;
    else seen.add(e164);
  }
  return { numbers: [...seen], invalid, duplicates };
}
