import { useCallback, useEffect, useMemo, useState } from 'react';
import { getCountries, getCountryCallingCode } from 'libphonenumber-js/max';
import { matchNames, normalizeName, type Contact } from '../lib/contacts';
import type { ContentToPopup, ExtractionState, PanelCheck } from '../lib/messages';
import type { CountryCode } from '../lib/normalize';
import {
  checkPanel,
  getActiveWaTab,
  getState,
  loadPref,
  openWhatsApp,
  savePref,
  startExtraction,
  stopExtraction,
} from './bridge';
import { ContactsImport, NeedsReview, type ImportedContacts } from './Contacts';
import { Button, Card, Icon, Logo, Notice, Stat, cx } from './ui';

type TabStatus = 'loading' | 'not-whatsapp' | 'ready';

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
const COUNTRIES = getCountries()
  .map((code) => ({ code, name: regionNames.of(code) ?? code, dial: getCountryCallingCode(code) }))
  .sort((a, b) => a.name.localeCompare(b.name));

const SETUP_STEPS = [
  'Open the group chat in WhatsApp Web.',
  'Click the group name at the top to open Group info.',
  'In the members section, click “View all” (or “See all”).',
  'Keep that panel open, then click Check.',
];

export function App() {
  const [tabStatus, setTabStatus] = useState<TabStatus>('loading');
  const [tabId, setTabId] = useState<number | null>(null);
  const [check, setCheck] = useState<PanelCheck | null>(null);
  const [checking, setChecking] = useState(false);
  const [state, setState] = useState<ExtractionState | null>(null);
  const [country, setCountry] = useState<CountryCode>('NG');
  const [error, setError] = useState<string | null>(null);
  const [contacts, setContacts] = useState<ImportedContacts | null>(null);
  const [remember, setRemember] = useState(false);
  const [decisions, setDecisions] = useState<Record<string, string | null>>({});
  const [copied, setCopied] = useState(false);
  const [busyExport, setBusyExport] = useState<'csv' | 'xlsx' | null>(null);

  // ── Initial load: find the tab, restore preferences and any running job. ──
  useEffect(() => {
    (async () => {
      setCountry(await loadPref<CountryCode>('defaultCountry', 'NG'));
      const saved = await loadPref<{ fileName: string; list: Contact[] } | null>('contacts', null);
      if (saved?.list?.length) {
        setContacts(saved);
        setRemember(true);
      }
      const tab = await getActiveWaTab();
      if (!tab?.id) return setTabStatus('not-whatsapp');
      setTabId(tab.id);
      setTabStatus('ready');
      // Only reads state if the script was injected earlier by the user.
      const existing = await getState(tab.id).catch(() => null);
      if (existing && existing.status !== 'idle') setState(existing);
    })();
  }, []);

  // ── Live progress from the content script. ──
  useEffect(() => {
    const listener = (msg: ContentToPopup, sender: chrome.runtime.MessageSender) => {
      if (msg?.type === 'WAX_PROGRESS' && sender.tab?.id === tabId) setState(msg.state);
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [tabId]);

  const running = state?.status === 'running';
  const result = state?.result ?? null;

  const onCheck = useCallback(async () => {
    if (tabId == null) return;
    setChecking(true);
    setError(null);
    try {
      setCheck(await checkPanel(tabId));
    } catch (e) {
      setError(`Couldn't reach the WhatsApp tab. Reload web.whatsapp.com and try again. (${(e as Error).message})`);
    } finally {
      setChecking(false);
    }
  }, [tabId]);

  const onExtract = async () => {
    if (tabId == null) return;
    setError(null);
    setDecisions({});
    try {
      await startExtraction(tabId, country);
    } catch (e) {
      setError(`Couldn't start: ${(e as Error).message}`);
    }
  };

  const onStop = () => tabId != null && stopExtraction(tabId).catch(() => {});

  const onCountry = (c: CountryCode) => {
    setCountry(c);
    void savePref('defaultCountry', c);
  };

  const onImport = (c: ImportedContacts) => {
    setContacts(c);
    setDecisions({});
    if (remember) void savePref('contacts', c);
  };
  const onClearContacts = () => {
    setContacts(null);
    setDecisions({});
    void savePref('contacts', null);
  };
  const onRemember = (v: boolean) => {
    setRemember(v);
    void savePref('contacts', v && contacts ? contacts : null);
  };

  // ── Contact matching ──
  const match = useMemo(
    () => (result && contacts ? matchNames(result.names, contacts.list, country) : null),
    [result, contacts, country],
  );
  const autoNumbers = match?.auto.map((a) => a.number) ?? [];
  const confirmedNumbers = Object.values(decisions).filter((n): n is string => !!n);
  const namedMembers = result ? result.names.filter((n) => normalizeName(n) !== 'you').length : 0;
  const resolvedNames = (match?.auto.length ?? 0) + confirmedNumbers.length;

  const finalNumbers = [...new Set([...(result?.numbers ?? []), ...autoNumbers, ...confirmedNumbers])];

  const onDecide = (memberName: string, number: string | null | undefined) =>
    setDecisions((d) => {
      const next = { ...d };
      if (number === undefined) delete next[memberName];
      else next[memberName] = number;
      return next;
    });

  const onCopy = async () => {
    await navigator.clipboard.writeText(finalNumbers.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const onExport = async (kind: 'csv' | 'xlsx') => {
    setBusyExport(kind);
    try {
      const name = state?.groupName ?? check?.groupName ?? 'whatsapp-group';
      // Loaded on demand: SheetJS is large and only needed at export time.
      const { downloadCsv, downloadXlsx } = await import('../lib/exporters');
      await (kind === 'csv' ? downloadCsv(finalNumbers, name) : downloadXlsx(finalNumbers, name));
    } catch (e) {
      setError(`Download failed: ${(e as Error).message}`);
    } finally {
      setBusyExport(null);
    }
  };

  const groupName = state?.groupName ?? check?.groupName ?? null;
  const expected = state?.expected ?? check?.expected ?? null;
  const p = state?.progress;
  const seen = p ? p.collected + p.unresolvedNames + p.invalid : 0;
  const pct = expected && p ? Math.min(100, Math.round((seen / expected) * 100)) : null;

  return (
    <div className="flex min-h-[200px] flex-col">
      <header className="flex items-center gap-2.5 bg-wa-action px-4 py-3 text-white">
        <Logo size={30} />
        <div className="min-w-0">
          <h1 className="text-[14px] font-semibold leading-tight tracking-tight">Rollcall</h1>
          <p className="truncate text-[11px] text-white/75">{groupName ?? 'Export group members’ numbers'}</p>
        </div>
      </header>

      <main className="flex flex-col gap-3 p-3">
        {tabStatus === 'loading' && (
          <Card>
            <div className="flex items-center gap-2 text-wa-muted">
              <Icon name="spinner" /> Loading…
            </div>
          </Card>
        )}

        {tabStatus === 'not-whatsapp' && (
          <Card>
            <div className="flex flex-col items-center px-2 py-4 text-center">
              <div className="mb-3 grid size-12 place-items-center rounded-full bg-wa-bubble text-wa-dark">
                <Icon name="external" className="size-5" />
              </div>
              <h2 className="text-[14px] font-semibold">Open WhatsApp Web first</h2>
              <p className="mt-1 mb-4 text-[12px] leading-relaxed text-wa-muted">
                This extension works on web.whatsapp.com. Open it in this window, then click the extension again.
              </p>
              <Button variant="primary" onClick={openWhatsApp}>
                Open WhatsApp Web
              </Button>
            </div>
          </Card>
        )}

        {tabStatus === 'ready' && (
          <>
            <Card title="Set up" step={1}>
              <ol className="mb-3 space-y-1.5">
                {SETUP_STEPS.map((s, i) => (
                  <li key={s} className="flex gap-2 text-[12px] leading-snug text-wa-ink">
                    <span className="mt-px w-3 shrink-0 text-right font-medium tabular-nums text-wa-muted">{i + 1}.</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
              <div className="flex items-center gap-2">
                <Button onClick={onCheck} disabled={checking || running}>
                  {checking ? <Icon name="spinner" /> : <Icon name="search" />} Check
                </Button>
                {check && (
                  <span
                    className={cx(
                      'flex items-center gap-1 text-[12px] font-medium',
                      check.panelOpen ? 'text-wa-action' : 'text-wa-danger',
                    )}
                  >
                    <Icon name={check.panelOpen ? 'check' : 'x'} className="size-3.5" />
                    {check.panelOpen
                      ? expected
                        ? `Members panel open · ${expected.toLocaleString()} members`
                        : 'Members panel open'
                      : 'Panel not found'}
                  </span>
                )}
              </div>
              {check && !check.panelOpen && (
                <div className="mt-3">
                  <Notice tone="error">{check.message}</Notice>
                </div>
              )}
            </Card>

            <Card title="Extract" step={2}>
              <label className="mb-3 block">
                <span className="mb-1 block text-[11px] font-medium text-wa-muted">Default country for local numbers</span>
                <select
                  value={country}
                  disabled={running}
                  onChange={(e) => onCountry(e.target.value as CountryCode)}
                  className="h-9 w-full rounded-lg border border-wa-line bg-white px-2.5 text-[13px] outline-none focus:border-wa-action"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} (+{c.dial})
                    </option>
                  ))}
                </select>
              </label>

              {running ? (
                <Button variant="danger" className="w-full" onClick={onStop}>
                  <Icon name="stop" className="size-3" /> Stop
                </Button>
              ) : (
                <Button variant="primary" className="w-full" onClick={onExtract}>
                  <Icon name="play" className="size-3" /> {result ? 'Extract again' : 'Extract'}
                </Button>
              )}

              {(running || (p && state?.status !== 'error')) && (
                <div className="mt-3" aria-live="polite">
                  <div className="mb-1.5 flex items-baseline justify-between text-[12px]">
                    <span className="font-medium">
                      {running ? 'Scrolling…' : state?.status === 'stopped' ? 'Stopped' : 'Finished'}
                    </span>
                    <span className="tabular-nums text-wa-muted">
                      Collected {seen.toLocaleString()}
                      {expected ? ` of ~${expected.toLocaleString()}` : ''} members
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-wa-bg">
                    <div
                      className={cx('h-full rounded-full bg-wa-green transition-[width] duration-300', running && 'progress-running')}
                      style={{ width: `${pct ?? (running ? 35 : 100)}%` }}
                    />
                  </div>
                  {running && (
                    <p className="mt-1.5 text-[11px] text-wa-muted">Keep the WhatsApp tab open. You can close this popup.</p>
                  )}
                </div>
              )}

              {state?.status === 'error' && state.error && (
                <div className="mt-3">
                  <Notice tone="error">{state.error}</Notice>
                </div>
              )}
            </Card>

            {error && <Notice tone="error">{error}</Notice>}

            {result && !running && (
              <>
                <Card title="Results" step={3}>
                  <div className="grid grid-cols-2 gap-2">
                    <Stat label="Numbers collected" value={result.numbers.length.toLocaleString()} tone="good" />
                    <Stat
                      label={expected ? `of ~${expected.toLocaleString()} expected members` : 'Members read'}
                      value={(result.numbers.length + result.names.length + result.invalidRaw.length).toLocaleString()}
                    />
                    <Stat label="Saved-contact names skipped" value={result.names.length.toLocaleString()} tone="muted" />
                    <Stat label="Invalid discarded" value={result.invalidRaw.length.toLocaleString()} tone="muted" />
                  </div>
                  {result.names.length > 0 && (
                    <p className="mt-3 text-[11px] leading-relaxed text-wa-muted">
                      Saved contacts show by name in WhatsApp Web, so their numbers aren’t visible. Import your contacts below to
                      match them.
                    </p>
                  )}
                  {expected != null && result.numbers.length + result.names.length + result.invalidRaw.length < expected * 0.95 && (
                    <div className="mt-3">
                      <Notice>
                        Fewer members than expected. Hidden numbers (communities, privacy settings) can’t be read — or try
                        Extract again.
                      </Notice>
                    </div>
                  )}
                  {match && (
                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-wa-line pt-3">
                      <Stat label="Matched automatically" value={match.auto.length} tone="good" />
                      <Stat label="Confirmed by you" value={confirmedNumbers.length} tone="good" />
                      <Stat label="Still unresolved" value={Math.max(0, namedMembers - resolvedNames)} tone="muted" />
                    </div>
                  )}
                </Card>

                {namedMembers > 0 && (
                  <ContactsImport
                    imported={contacts}
                    remember={remember}
                    onImport={onImport}
                    onClear={onClearContacts}
                    onRemember={onRemember}
                  />
                )}

                {match && <NeedsReview match={match} decisions={decisions} onDecide={onDecide} />}

                <Card
                  title="Numbers"
                  step={4}
                  action={
                    <Button variant="ghost" onClick={onCopy} disabled={!finalNumbers.length}>
                      <Icon name={copied ? 'check' : 'copy'} className="size-3.5" /> {copied ? 'Copied' : 'Copy all'}
                    </Button>
                  }
                >
                  {finalNumbers.length ? (
                    <ul className="scroll-thin max-h-40 overflow-y-auto rounded-lg bg-wa-bg py-1">
                      {finalNumbers.map((n, i) => (
                        <li key={n} className="flex items-center gap-3 px-3 py-1 font-mono text-[12px]">
                          <span className="w-6 text-right text-[10px] tabular-nums text-wa-muted">{i + 1}</span>
                          {n}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-lg bg-wa-bg px-3 py-4 text-center text-[12px] text-wa-muted">
                      No phone numbers were visible in this group.
                    </p>
                  )}
                  <div className="mt-3 grid gap-2">
                    <Button variant="primary" onClick={() => onExport('csv')} disabled={!finalNumbers.length || !!busyExport}>
                      {busyExport === 'csv' ? <Icon name="spinner" /> : <Icon name="download" />} Download CSV
                    </Button>
                    <Button onClick={() => onExport('xlsx')} disabled={!finalNumbers.length || !!busyExport}>
                      {busyExport === 'xlsx' ? <Icon name="spinner" /> : <Icon name="download" />} Download Excel (.xlsx)
                    </Button>
                  </div>
                  <p className="mt-2 text-center text-[11px] text-wa-muted">
                    {finalNumbers.length.toLocaleString()} unique numbers · E.164 · one column “phone_number”
                  </p>
                </Card>
              </>
            )}
          </>
        )}
      </main>

      <footer className="mt-auto flex items-start gap-2 border-t border-wa-line bg-white px-4 py-3 text-[11px] leading-relaxed text-wa-muted">
        <Icon name="lock" className="mt-0.5 size-3.5 shrink-0 text-wa-action" />
        <p>Runs only in your browser. Nothing is uploaded. Only contact people who’ve consented to hear from you.</p>
      </footer>
    </div>
  );
}
