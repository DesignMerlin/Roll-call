// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { collectMembers } from '../src/content/collector';
import { findMembersPanel, memberRowReader, readExpectedCount, readGroupName } from '../src/content/selectors';

/**
 * A hand-made approximation of WhatsApp Web's layout, with hashed-looking
 * class names that the selectors must not depend on.
 */
const row = (title: string, extra = '') =>
  `<div role="listitem" class="x1n2onr6"><div class="_ak8l"><span dir="auto" title="${title}" class="x1iyjqo2">${title}</span>${extra}</div></div>`;

const APP = `
<div id="app"><div class="_aigs">
  <div id="side"><div id="pane-side" style="overflow-y:auto"><div role="grid">
    ${['Family', 'Work', 'Lagos Runners', 'Mum', '+234 809 000 0000'].map((t) => `<div role="row"><span title="${t}">${t}</span></div>`).join('')}
  </div></div></div>
  <div id="main"><header><div><span dir="auto" title="Lagos Runners" class="x1iyjqo2">Lagos Runners</span></div></header>
    <div style="overflow-y:auto">${['a', 'b', 'c'].map((t) => `<div><span title="msg ${t}">msg</span></div>`).join('')}</div>
  </div>
  <div class="_aigv drawer"><div style="overflow-y:auto" class="preview">
    <span>Group · 250 members</span>
    <div>${row('You')}${row('+234 803 123 4567')}${row('Chidi Okafor')}</div>
    <div role="button"><span>View all (247 more)</span></div>
  </div></div>
</div></div>`;

const DIALOG = `
<div role="dialog" class="x9f619">
  <header><h1>250 members</h1><input placeholder="Search contacts"></header>
  <div class="scroll" style="overflow-y:auto"><div style="height:18000px;position:relative">
    <div role="list">
      ${row('You', '<div><span>Group admin</span></div>')}
      ${row('‪+234 803 123 4567‬', '<span>~ Tunde</span><span>Hey there! I am using WhatsApp.</span>')}
      ${row('Chidi Okafor', '<span>Busy</span>')}
      ${row('+44 7911 123456')}
    </div>
  </div></div>
</div>`;

beforeEach(() => {
  document.body.innerHTML = APP;
});

describe('findMembersPanel', () => {
  it('returns null when only Group info (with "View all") is open', () => {
    expect(findMembersPanel(document)).toBeNull();
  });

  it('never picks the chat list or the conversation', () => {
    document.querySelector('.drawer')!.remove();
    expect(findMembersPanel(document)).toBeNull();
  });

  it('finds the list inside the "View all" dialog', () => {
    document.body.insertAdjacentHTML('beforeend', DIALOG);
    const panel = findMembersPanel(document)!;
    expect(panel).not.toBeNull();
    expect(panel.listRoot.getAttribute('role')).toBe('list');
    expect(panel.scroller.classList.contains('scroll')).toBe(true);
  });

  it('falls back to structure when there are no ARIA roles', () => {
    document.body.insertAdjacentHTML('beforeend', DIALOG.replace(/ role="(list|listitem)"/g, ''));
    const panel = findMembersPanel(document)!;
    expect(memberRowReader.getRows(panel.listRoot)).toHaveLength(4);
  });
});

describe('memberRowReader', () => {
  it('reads titles first and drops admin labels', () => {
    document.body.insertAdjacentHTML('beforeend', DIALOG);
    const panel = findMembersPanel(document)!;
    const rows = memberRowReader.getRows(panel.listRoot).map((r) => memberRowReader.readRow(r));
    expect(rows[0]).toEqual(['You']);
    expect(rows[1]).toEqual(['‪+234 803 123 4567‬', '~ Tunde', 'Hey there! I am using WhatsApp.']);
    expect(rows[2]).toEqual(['Chidi Okafor', 'Busy']);
  });
});

describe('header info', () => {
  it('reads the group name and member count', () => {
    expect(readGroupName(document)).toBe('Lagos Runners');
    expect(readExpectedCount(document)).toBe(250);
  });
  it('handles thousands separators and returns null when absent', () => {
    document.body.innerHTML = '<div role="dialog"><h1>1,024 participants</h1></div>';
    expect(readExpectedCount(document)).toBe(1024);
    document.body.innerHTML = '<div>nothing here</div>';
    expect(readExpectedCount(document)).toBeNull();
    expect(readGroupName(document)).toBeNull();
  });
});

describe('end to end on the mock page', () => {
  it('collects numbers and names through the real selectors', async () => {
    document.body.insertAdjacentHTML('beforeend', DIALOG);
    const panel = findMembersPanel(document)!;
    const result = await collectMembers({ ...panel, reader: memberRowReader, sleep: async () => {} });
    expect(result.numbers).toEqual(['+2348031234567', '+447911123456']);
    expect(result.names).toEqual(['You', 'Chidi Okafor']);
  });
});
