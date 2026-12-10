/**
 * Scroll-and-collect loop for WhatsApp Web's virtualised members list.
 *
 * Only the rows near the viewport exist in the DOM, so we scroll the
 * container in small steps, read whatever is rendered after each step, and
 * merge it into a Map keyed by the normalised value. The DOM specifics
 * (which elements are rows, which texts to read) come from a RowReader, so
 * this file stays testable with a fake list.
 *
 * Read-only: the only thing this ever writes to the page is scrollTop.
 */
import { classifyRow, cleanPhone, type CountryCode } from '../lib/normalize';

export interface RowReader {
  /** Member rows currently rendered inside the list. */
  getRows(listRoot: Element): Element[];
  /** Candidate texts from one row: title attributes first, then visible spans. */
  readRow(row: Element): string[];
}

export interface CollectorProgress {
  collected: number;
  unresolvedNames: number;
  invalid: number;
  rowsSeen: number;
  steps: number;
}

export type StopReason = 'bottom' | 'stale' | 'aborted' | 'max-steps';

export interface CollectResult extends CollectorProgress {
  numbers: string[];
  names: string[];
  invalidRaw: string[];
  stoppedBy: StopReason;
}

export interface CollectOptions {
  /** The element whose scrollTop moves the list. */
  scroller: HTMLElement;
  /** The element that contains the rows (often the same as scroller). */
  listRoot: Element;
  reader: RowReader;
  defaultCountry?: CountryCode;
  /** Fraction of the viewport to scroll per step. Default 0.6–0.8 (random). */
  stepRatio?: [number, number];
  /** Wait between steps in ms. Default 300–600 (random jitter). */
  delayMs?: [number, number];
  /** Stop after this many consecutive steps that add nothing new. Default 3. */
  staleLimit?: number;
  /** Hard safety cap on scroll steps. Default 5000. */
  maxSteps?: number;
  signal?: AbortSignal;
  onProgress?: (p: CollectorProgress) => void;
  /** Injected for tests. */
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

/** Accumulates classified rows, deduplicated by normalised key. */
export class MemberAccumulator {
  private numbers = new Map<string, string>(); // e164 -> e164
  private names = new Map<string, string>(); // lowercased -> display
  private invalid = new Map<string, string>(); // cleaned -> raw
  rowsSeen = 0;

  constructor(private defaultCountry: CountryCode = 'NG') {}

  /** Add one row's texts. Returns true if it produced a value we had not seen. */
  add(texts: string[]): boolean {
    this.rowsSeen++;
    const c = classifyRow(texts, this.defaultCountry);
    switch (c.kind) {
      case 'phone':
        return setIfNew(this.numbers, c.e164, c.e164);
      case 'name':
        return setIfNew(this.names, c.name.toLowerCase(), c.name);
      case 'invalid':
        return setIfNew(this.invalid, cleanPhone(c.raw), c.raw.trim());
      default:
        return false;
    }
  }

  get size(): number {
    return this.numbers.size + this.names.size + this.invalid.size;
  }

  progress(steps: number): CollectorProgress {
    return {
      collected: this.numbers.size,
      unresolvedNames: this.names.size,
      invalid: this.invalid.size,
      rowsSeen: this.rowsSeen,
      steps,
    };
  }

  result(steps: number, stoppedBy: StopReason): CollectResult {
    return {
      ...this.progress(steps),
      numbers: [...this.numbers.values()],
      names: [...this.names.values()],
      invalidRaw: [...this.invalid.values()],
      stoppedBy,
    };
  }
}

function setIfNew(map: Map<string, string>, key: string, value: string): boolean {
  if (!key || map.has(key)) return false;
  map.set(key, value);
  return true;
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function between([min, max]: [number, number], random: () => number): number {
  return min + (max - min) * random();
}

function atBottom(el: HTMLElement): boolean {
  return el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
}

/** Run the scroll + collect loop until the end of the list. */
export async function collectMembers(opts: CollectOptions): Promise<CollectResult> {
  const {
    scroller,
    listRoot,
    reader,
    defaultCountry = 'NG',
    stepRatio = [0.6, 0.8],
    delayMs = [300, 600],
    staleLimit = 3,
    maxSteps = 5000,
    signal,
    onProgress,
    sleep = defaultSleep,
    random = Math.random,
  } = opts;

  const acc = new MemberAccumulator(defaultCountry);
  let steps = 0;

  const readVisible = (): number => {
    let added = 0;
    for (const row of reader.getRows(listRoot)) {
      if (acc.add(reader.readRow(row))) added++;
    }
    onProgress?.(acc.progress(steps));
    return added;
  };

  // Start from the top so nothing above the current position is missed.
  scroller.scrollTop = 0;
  await sleep(between(delayMs, random));
  readVisible();

  let stale = 0;
  while (true) {
    if (signal?.aborted) return acc.result(steps, 'aborted');
    if (steps >= maxSteps) return acc.result(steps, 'max-steps');

    const wasAtBottom = atBottom(scroller);
    const before = scroller.scrollTop;
    const step = Math.max(40, Math.round(scroller.clientHeight * between(stepRatio, random)));
    scroller.scrollTop = before + step;
    steps++;

    await sleep(between(delayMs, random));
    if (signal?.aborted) return acc.result(steps, 'aborted');

    const added = readVisible();
    const moved = scroller.scrollTop !== before;
    stale = added > 0 ? 0 : stale + 1;

    // At the bottom and nothing new rendered (lazy loading can grow the list,
    // so one extra read happens after first reaching the bottom).
    if (wasAtBottom && !moved && added === 0) return acc.result(steps, 'bottom');
    if (stale >= staleLimit) return acc.result(steps, atBottom(scroller) ? 'bottom' : 'stale');
  }
}
