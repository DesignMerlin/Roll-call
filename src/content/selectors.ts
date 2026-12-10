/**
 * ─────────────────────────────────────────────────────────────────────────
 *  ALL WhatsApp Web DOM knowledge lives in this file.
 * ─────────────────────────────────────────────────────────────────────────
 * WhatsApp Web ships hashed, frequently changing class names, so nothing here
 * depends on classes. Instead we use, in order of preference:
 *   1. ARIA roles            (role="dialog", role="list", role="listitem" …)
 *   2. data-testid           (only if present — WhatsApp removed most of them)
 *   3. title attributes      (names/numbers are rendered as <span title="…">)
 *   4. structure             (a parent with many sibling rows that each
 *                             contain a titled span = the members list)
 *
 * When WhatsApp changes its DOM, this is the only file that should need
 * editing. See "Updating selectors" in the README.
 */
import type { RowReader } from './collector';

// ── 1. Where to look ──────────────────────────────────────────────────────

/**
 * Containers that may hold the full members list, most specific first.
 * "View all" opens a modal dialog in current WhatsApp Web; older builds
 * replaced the Group info drawer contents instead, so the whole app is the
 * last resort.
 */
export const PANEL_ROOT_SELECTORS = [
  '[role="dialog"]',
  '[data-testid*="participants" i]',
  '[data-testid*="members" i]',
  '#app',
] as const;

/**
 * Areas that contain long titled lists but are never the members list:
 * the chat list on the left and the open conversation.
 */
export const EXCLUDED_AREAS = ['#pane-side', '#side', '#main'] as const;

/** Explicit list containers we trust when present. */
export const LIST_ROLE_SELECTOR = '[role="list"], [role="grid"], [role="listbox"]';

/** A member row contains at least one element with a title attribute. */
export const ROW_MARKER_SELECTOR = '[title]';

/**
 * If the candidate panel still shows a "View all"/"See all" button, it is the
 * short preview inside Group info, not the full list.
 */
export const VIEW_ALL_RE = /^\s*(view|see) all\b/i;

/** Minimum rendered rows before a container counts as the members list. */
export const MIN_ROWS = 2;

// ── 2. Reading rows ───────────────────────────────────────────────────────

/**
 * Labels WhatsApp shows inside member rows that are not the member's
 * name or number. Ignored when reading a row.
 */
export const ROW_LABELS_TO_IGNORE = /^(group admin|admin|community admin|community owner|owner|you'?re an admin)$/i;

// ── 3. Header info ────────────────────────────────────────────────────────

/** The open chat's header; its first titled span is the group name. */
export const CHAT_HEADER_TITLE_SELECTOR = '#main header span[title], #main header [title]';

/** "250 members", "Group · 250 members", "1,024 participants". */
export const MEMBER_COUNT_RE = /(\d[\d,.\s  ]*)\s*(members|participants)\b/i;

// ───────────────────────────────────────────────────────────────────────────
// Implementation
// ───────────────────────────────────────────────────────────────────────────

export interface MembersPanel {
  /** Element whose scrollTop moves the list. */
  scroller: HTMLElement;
  /** Element whose direct children are the member rows. */
  listRoot: Element;
}

function isInsideExcluded(el: Element): boolean {
  return EXCLUDED_AREAS.some((sel) => el.closest(sel));
}

/** Inside, or wrapping, the chat list / conversation. */
function isExcluded(el: Element): boolean {
  return EXCLUDED_AREAS.some((sel) => el.closest(sel) || el.querySelector(sel));
}

function rowLikeChildren(el: Element): Element[] {
  return [...el.children].filter((c) => c.matches(ROW_MARKER_SELECTOR) || c.querySelector(ROW_MARKER_SELECTOR));
}

/** Within a root, find the element whose children are the most titled rows. */
function findListRoot(root: Element): Element | null {
  // Prefer explicit ARIA lists.
  for (const list of root.querySelectorAll(LIST_ROLE_SELECTOR)) {
    if (!isExcluded(list) && rowLikeChildren(list).length >= MIN_ROWS) return list;
  }
  // Structural fallback: the parent with the most row-like children.
  let best: Element | null = null;
  let bestCount = MIN_ROWS - 1;
  const parents = new Set<Element>();
  for (const titled of root.querySelectorAll(ROW_MARKER_SELECTOR)) {
    for (let el: Element | null = titled; el && el !== root; el = el.parentElement) {
      if (el.parentElement) parents.add(el.parentElement);
    }
  }
  for (const p of parents) {
    if (isExcluded(p)) continue;
    const n = rowLikeChildren(p).length;
    if (n > bestCount) {
      best = p;
      bestCount = n;
    }
  }
  return best;
}

/** Nearest ancestor (or self) that scrolls vertically. */
function findScroller(listRoot: Element): HTMLElement | null {
  for (let el: Element | null = listRoot; el; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue;
    const oy = getComputedStyle(el).overflowY;
    if ((oy === 'auto' || oy === 'scroll' || oy === 'overlay') && el.scrollHeight >= el.clientHeight) return el;
  }
  return listRoot.parentElement instanceof HTMLElement ? listRoot.parentElement : null;
}

function hasViewAllButton(scope: Element): boolean {
  for (const el of scope.querySelectorAll('[role="button"], button, a, div, span')) {
    if (el.children.length <= 1 && VIEW_ALL_RE.test(el.textContent ?? '')) return true;
  }
  return false;
}

/** Locate the open "View all members" list, or null if it isn't open. */
export function findMembersPanel(doc: Document): MembersPanel | null {
  for (const sel of PANEL_ROOT_SELECTORS) {
    for (const root of doc.querySelectorAll(sel)) {
      if (isInsideExcluded(root)) continue;
      const listRoot = findListRoot(root);
      if (!listRoot) continue;
      const scroller = findScroller(listRoot);
      if (!scroller || isExcluded(scroller)) continue;
      // The Group info preview (first few members + "View all") doesn't count.
      if (hasViewAllButton(scroller)) continue;
      return { scroller, listRoot };
    }
  }
  return null;
}

/** Reads member rows: title attributes first, then visible leaf text. */
export const memberRowReader: RowReader = {
  getRows: (listRoot) => rowLikeChildren(listRoot),
  readRow: (row) => {
    const texts: string[] = [];
    const push = (t: string | null | undefined) => {
      const s = t?.trim();
      if (s && !ROW_LABELS_TO_IGNORE.test(s) && !texts.includes(s)) texts.push(s);
    };
    if (row.matches(ROW_MARKER_SELECTOR)) push(row.getAttribute('title'));
    row.querySelectorAll(ROW_MARKER_SELECTOR).forEach((el) => push(el.getAttribute('title')));
    row.querySelectorAll('span').forEach((el) => {
      if (el.children.length === 0) push(el.textContent);
    });
    return texts;
  },
};

/** Group name from the open chat's header. */
export function readGroupName(doc: Document): string | null {
  const el = doc.querySelector(CHAT_HEADER_TITLE_SELECTOR);
  const name = el?.getAttribute('title')?.trim() || el?.textContent?.trim();
  return name || null;
}

/** Member count from any short "N members" text outside the chat list. */
export function readExpectedCount(doc: Document): number | null {
  const roots = [...doc.querySelectorAll('[role="dialog"]'), doc.body];
  for (const root of roots) {
    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? '';
      if (text.length > 80 || !node.parentElement || isInsideExcluded(node.parentElement)) continue;
      const m = MEMBER_COUNT_RE.exec(text);
      if (m) {
        const n = parseInt(m[1].replace(/\D/g, ''), 10);
        if (n > 0) return n;
      }
    }
  }
  return null;
}
