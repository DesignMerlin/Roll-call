// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { collectMembers, MemberAccumulator, type RowReader } from '../src/content/collector';

const ROW_HEIGHT = 72;
const VIEWPORT = 500;
const OVERSCAN = 2;

interface FakeListOptions {
  members: string[];
  /** Rows at or beyond this index never render (simulates a broken list). */
  renderLimit?: number;
  /** Only this many members are "loaded" until the bottom is first reached. */
  initiallyLoaded?: number;
}

/**
 * A jsdom element that behaves like a virtualised list: jsdom has no layout,
 * so scrollTop/clientHeight/scrollHeight are defined by hand and the rendered
 * rows are swapped whenever scrollTop changes.
 */
function makeVirtualList({ members, renderLimit = Infinity, initiallyLoaded }: FakeListOptions) {
  const scroller = document.createElement('div');
  const list = document.createElement('div');
  list.setAttribute('role', 'list');
  scroller.appendChild(list);
  document.body.appendChild(scroller);

  let loaded = initiallyLoaded ?? members.length;
  let top = 0;
  const scrollHeight = () => loaded * ROW_HEIGHT;
  const maxTop = () => Math.max(0, scrollHeight() - VIEWPORT);

  const render = () => {
    list.replaceChildren();
    const first = Math.max(0, Math.floor(top / ROW_HEIGHT) - OVERSCAN);
    const last = Math.min(loaded, Math.ceil((top + VIEWPORT) / ROW_HEIGHT) + OVERSCAN, renderLimit);
    for (let i = first; i < last; i++) {
      const row = document.createElement('div');
      row.setAttribute('role', 'listitem');
      const title = document.createElement('span');
      title.setAttribute('title', members[i]);
      title.textContent = members[i];
      const about = document.createElement('span');
      about.textContent = 'Hey there! I am using WhatsApp.';
      row.append(title, about);
      list.appendChild(row);
    }
  };

  Object.defineProperty(scroller, 'clientHeight', { get: () => VIEWPORT });
  Object.defineProperty(scroller, 'scrollHeight', { get: scrollHeight });
  Object.defineProperty(scroller, 'scrollTop', {
    get: () => top,
    set: (v: number) => {
      top = Math.min(Math.max(0, v), maxTop());
      // Lazy loading: reaching the bottom loads the rest.
      if (top >= maxTop() && loaded < members.length) loaded = members.length;
      render();
    },
  });
  render();
  return { scroller, list };
}

const reader: RowReader = {
  getRows: (root) => [...root.querySelectorAll('[role="listitem"]')],
  readRow: (row) => [
    ...[...row.querySelectorAll('[title]')].map((el) => el.getAttribute('title') ?? ''),
    ...[...row.querySelectorAll('span')].map((el) => el.textContent ?? ''),
  ],
};

const fast = { sleep: async () => {}, random: () => 0.5 };

function nigerianNumber(i: number): string {
  // +234 803 1xx xxxx, formatted the way WhatsApp Web shows it.
  const n = String(1000000 + i).slice(1);
  return `‪+234 803 1${n.slice(0, 2)} ${n.slice(2)}‬`;
}

describe('collectMembers with a virtualised list', () => {
  it('collects every member exactly once and stops at the bottom', async () => {
    const members = ['You', 'Chidi Okafor', 'Aunty Ngozi 💐', '+234 000', ...Array.from({ length: 246 }, (_, i) => nigerianNumber(i))];
    const { scroller, list } = makeVirtualList({ members });
    const progress: number[] = [];

    const result = await collectMembers({
      scroller,
      listRoot: list,
      reader,
      ...fast,
      onProgress: (p) => progress.push(p.collected),
    });

    expect(result.numbers).toHaveLength(246);
    expect(new Set(result.numbers).size).toBe(246);
    expect(result.numbers[0]).toBe('+2348031000000');
    expect(result.names).toEqual(['You', 'Chidi Okafor', 'Aunty Ngozi 💐']);
    expect(result.invalid).toBe(1);
    expect(result.stoppedBy).toBe('bottom');
    // Rows overlap between steps, so far more rows are read than members exist.
    expect(result.rowsSeen).toBeGreaterThan(members.length);
    // Progress is monotonic and ends at the final count.
    expect(progress.at(-1)).toBe(246);
    expect([...progress].sort((a, b) => a - b)).toEqual(progress);
  });

  it('deduplicates the same number shown in different formats', async () => {
    const members = ['+234 803 123 4567', '‪+234-803-123-4567‬', '+2348031234567', '+44 7911 123456'];
    const { scroller, list } = makeVirtualList({ members });
    const result = await collectMembers({ scroller, listRoot: list, reader, ...fast });
    expect(result.numbers).toEqual(['+2348031234567', '+447911123456']);
  });

  it('stops after 3 consecutive steps that reveal nothing new', async () => {
    const members = Array.from({ length: 300 }, (_, i) => nigerianNumber(i));
    // Rows past index 40 never render: scrolling keeps "working" but adds nothing.
    const { scroller, list } = makeVirtualList({ members, renderLimit: 40 });
    const result = await collectMembers({ scroller, listRoot: list, reader, ...fast });
    expect(result.numbers).toHaveLength(40);
    expect(result.stoppedBy).toBe('stale');
    // A few steps to get past row 40, then exactly 3 stale steps.
    expect(result.steps).toBeLessThan(15);
  });

  it('keeps going when the list grows after reaching the bottom', async () => {
    const members = Array.from({ length: 120 }, (_, i) => nigerianNumber(i));
    const { scroller, list } = makeVirtualList({ members, initiallyLoaded: 30 });
    const result = await collectMembers({ scroller, listRoot: list, reader, ...fast });
    expect(result.numbers).toHaveLength(120);
  });

  it('stops promptly when aborted', async () => {
    const members = Array.from({ length: 500 }, (_, i) => nigerianNumber(i));
    const { scroller, list } = makeVirtualList({ members });
    const controller = new AbortController();
    let calls = 0;
    const result = await collectMembers({
      scroller,
      listRoot: list,
      reader,
      signal: controller.signal,
      random: () => 0.5,
      sleep: async () => {
        if (++calls === 4) controller.abort();
      },
    });
    expect(result.stoppedBy).toBe('aborted');
    expect(result.numbers.length).toBeLessThan(500);
    expect(result.numbers.length).toBeGreaterThan(0);
  });

  it('waits between steps with jitter inside 300–600ms', async () => {
    const members = Array.from({ length: 60 }, (_, i) => nigerianNumber(i));
    const { scroller, list } = makeVirtualList({ members });
    const waits: number[] = [];
    let r = 0;
    await collectMembers({
      scroller,
      listRoot: list,
      reader,
      random: () => (r = (r + 0.37) % 1),
      sleep: async (ms) => void waits.push(ms),
    });
    expect(waits.length).toBeGreaterThan(2);
    for (const w of waits) {
      expect(w).toBeGreaterThanOrEqual(300);
      expect(w).toBeLessThanOrEqual(600);
    }
    expect(new Set(waits.map(Math.round)).size).toBeGreaterThan(1);
  });
});

describe('MemberAccumulator', () => {
  it('reports whether a row added something new', () => {
    const acc = new MemberAccumulator('NG');
    expect(acc.add(['+234 803 123 4567'])).toBe(true);
    expect(acc.add(['08031234567'])).toBe(false);
    expect(acc.add(['Chidi'])).toBe(true);
    expect(acc.add(['chidi'])).toBe(false);
    expect(acc.add([''])).toBe(false);
    expect(acc.progress(0)).toMatchObject({ collected: 1, unresolvedNames: 1, rowsSeen: 5 });
  });
});
