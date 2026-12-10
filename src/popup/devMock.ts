/**
 * DEV ONLY: a fake `chrome` so the popup can run in a normal browser tab via
 * `npm run dev:popup`. Never included in the production build.
 *
 * URL params:
 *   ?s=idle|running|done|stopped|error   extraction state (default: done)
 *   ?tab=other                            pretend the active tab isn't WhatsApp
 *   ?c=1                                  pretend contacts were remembered
 */
export function installChromeMock() {
  const q = new URLSearchParams(location.search);
  const status = (q.get('s') ?? 'done') as 'idle' | 'running' | 'done' | 'stopped' | 'error';
  const numbers = Array.from({ length: 212 }, (_, i) => `+447700900${String(i).padStart(3, '0')}`);
  const result = {
    collected: numbers.length,
    unresolvedNames: 4,
    invalid: 2,
    rowsSeen: 900,
    steps: 30,
    numbers,
    names: ['You', 'Chidi Okafor', 'Emeka', 'Bola Adeyemi'],
    invalidRaw: ['+234 000', '+1 23'],
    stoppedBy: 'bottom',
  };
  const state = {
    status,
    groupName: 'Riverside Runners',
    expected: 230,
    progress: status === 'running' ? { ...result, collected: 143 } : result,
    result: status === 'running' || status === 'idle' || status === 'error' ? null : result,
    error: status === 'error' ? "Couldn't find the members list — WhatsApp may have updated. Make sure the 'View all members' panel is open." : null,
  };
  const contacts = {
    fileName: 'contacts.vcf',
    list: [
      { name: 'Chidi Okafor', phones: ['+1 415 555 0101'] },
      { name: 'Emeka', phones: ['+1 415 555 0102'] },
      { name: 'Emeka', phones: ['+1 415 555 0103'] },
      { name: 'Bola Ade Adeyemi', phones: ['+1 415 555 0104'] },
    ],
  };
  const store: Record<string, unknown> = { contacts: q.get('c') ? contacts : undefined };
  const listeners: ((msg: unknown, sender: unknown) => void)[] = [];

  const mock = {
    tabs: {
      query: async () => [{ id: 1, url: q.get('tab') === 'other' ? 'https://example.com/' : 'https://web.whatsapp.com/' }],
      sendMessage: async (_id: number, m: { type: string }) => {
        if (m.type === 'WAX_STATE') return state;
        if (m.type === 'WAX_CHECK') return { panelOpen: true, groupName: state.groupName, expected: 230, message: '' };
        if (m.type === 'WAX_START') {
          // Simulate a short run that finishes with the mock result.
          let n = 0;
          const tick = setInterval(() => {
            n += 40;
            const done = n >= 218;
            const s = { ...state, status: done ? 'done' : 'running', result: done ? result : null, progress: { ...result, collected: Math.min(n, 212) } };
            listeners.forEach((l) => l({ type: 'WAX_PROGRESS', state: s }, { tab: { id: 1 } }));
            if (done) clearInterval(tick);
          }, 400);
        }
        return { ok: true };
      },
      create: async () => ({}),
      update: async () => ({}),
    },
    windows: { update: async () => ({}) },
    runtime: {
      onMessage: {
        addListener: (l: (msg: unknown, sender: unknown) => void) => listeners.push(l),
        removeListener: (l: (msg: unknown, sender: unknown) => void) => listeners.splice(listeners.indexOf(l), 1),
      },
    },
    storage: {
      local: {
        get: async (k: string) => ({ [k]: store[k] }),
        set: async (o: Record<string, unknown>) => Object.assign(store, o),
        remove: async (k: string) => void delete store[k],
      },
    },
    scripting: { executeScript: async () => [] },
    downloads: {
      download: async ({ url, filename }: { url: string; filename: string }) => {
        const a = Object.assign(document.createElement('a'), { href: url, download: filename });
        a.click();
        return 1;
      },
    },
  };
  (globalThis as unknown as { chrome: unknown }).chrome = mock;
}
