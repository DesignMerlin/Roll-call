import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { matchNames, normalizeName, parseContactsFile, type Contact } from '@/lib/contacts';
import type { ContentToPopup, ExtractionState, PanelCheck } from '@/lib/messages';
import type { CountryCode } from '@/lib/normalize';
import { cn } from '@/lib/utils';
import { AnimatedButton } from '@/components/animated-button';
import { CountryCombobox } from '@/components/country-combobox';
import { Logo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  ChevronDownIcon,
  AlertIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FileSheetIcon,
  PlayIcon,
  RefreshIcon,
  ScanListIcon,
  SearchIcon,
  ShieldCheckIcon,
  StopIcon,
  UsersIcon,
} from '@/components/icons/animated';
import { FileDropzone } from '@/components/upload/file-dropzone';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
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
import { enter, Section, Stat, StepDot } from './layout';
import { NeedsReview } from './Review';

type TabStatus = 'loading' | 'not-whatsapp' | 'ready';
interface ImportedContacts {
  fileName: string;
  list: Contact[];
}

const SETUP_STEPS = [
  'Open the group chat in WhatsApp Web.',
  'Click the group name to open Group info.',
  'In Members, click “View all” (or “See all”).',
  'Keep that list open, then click Check.',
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
  const [contactsError, setContactsError] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [remember, setRemember] = useState(false);
  const [decisions, setDecisions] = useState<Record<string, string | null>>({});
  const [copied, setCopied] = useState(false);
  const [busyExport, setBusyExport] = useState<'csv' | 'xlsx' | null>(null);

  // ── Initial load: find the tab, restore preferences and any running job. ──
  useEffect(() => {
    (async () => {
      setCountry(await loadPref<CountryCode>('defaultCountry', 'NG'));
      const saved = await loadPref<ImportedContacts | null>('contacts', null);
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

  // ── Contacts import ──
  const onContactsFile = async (file: File) => {
    setParsing(true);
    setContactsError(null);
    try {
      const list = parseContactsFile(file.name, await file.text());
      if (!list.length) {
        setContactsError('No contacts with phone numbers found. Use a Google Contacts CSV or a .vcf file.');
        return;
      }
      const c = { fileName: file.name, list };
      setContacts(c);
      setDecisions({});
      if (remember) void savePref('contacts', c);
      toast.success(`Imported ${list.length.toLocaleString()} contacts`);
    } catch {
      setContactsError("Couldn't read that file.");
    } finally {
      setParsing(false);
    }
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
    try {
      await navigator.clipboard.writeText(finalNumbers.join('\n'));
      setCopied(true);
      toast.success(`Copied ${finalNumbers.length.toLocaleString()} numbers`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy. Try the download instead.");
    }
  };

  const onExport = async (kind: 'csv' | 'xlsx') => {
    setBusyExport(kind);
    try {
      const name = state?.groupName ?? check?.groupName ?? 'whatsapp-group';
      // Loaded on demand: SheetJS is large and only needed at export time.
      const { downloadCsv, downloadXlsx } = await import('@/lib/exporters');
      await (kind === 'csv' ? downloadCsv(finalNumbers, name) : downloadXlsx(finalNumbers, name));
      toast.success(kind === 'csv' ? 'CSV ready to save' : 'Excel file ready to save');
    } catch (e) {
      toast.error(`Download failed: ${(e as Error).message}`);
    } finally {
      setBusyExport(null);
    }
  };

  const groupName = state?.groupName ?? check?.groupName ?? null;
  const expected = state?.expected ?? check?.expected ?? null;
  const p = state?.progress;
  const seen = p ? p.collected + p.unresolvedNames + p.invalid : 0;
  const pct = expected && p ? Math.min(100, Math.round((seen / expected) * 100)) : null;
  const panelReady = !!check?.panelOpen || !!result || running;
  const totalRead = result ? result.numbers.length + result.names.length + result.invalidRaw.length : 0;

  const status: { label: string; tone: 'idle' | 'live' | 'done' | 'error' } =
    tabStatus !== 'ready'
      ? { label: 'Not connected', tone: 'idle' }
      : running
        ? { label: 'Extracting', tone: 'live' }
        : state?.status === 'error'
          ? { label: 'Needs attention', tone: 'error' }
          : result
            ? { label: state?.status === 'stopped' ? 'Stopped' : 'Done', tone: 'done' }
            : panelReady
              ? { label: 'Ready', tone: 'done' }
              : { label: 'Waiting', tone: 'idle' };

  return (
    <div className="flex min-h-[220px] flex-col">
      {/* ── Header ── */}
      <header className="sticky top-0 z-10 border-b bg-card/90 px-4 pt-3 pb-3 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <Logo size={32} />
          <div className="min-w-0 flex-1">
            <h1 className="text-[15px] leading-tight font-semibold tracking-tight">Rollcall</h1>
            <p className="truncate text-xs text-muted-foreground">{groupName ?? 'Group contacts to CSV & Excel'}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <StatusPill {...status} />
            <ThemeToggle />
          </div>
        </div>
        {tabStatus === 'ready' && <Stepper step={result && !running ? 3 : panelReady ? 2 : 1} />}
      </header>

      <main className="flex flex-col gap-3 p-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {tabStatus === 'loading' && (
            <motion.div key="loading" {...enter} className="space-y-3">
              <Skeleton className="h-36 rounded-xl" />
              <Skeleton className="h-28 rounded-xl" />
            </motion.div>
          )}

          {tabStatus === 'not-whatsapp' && <NotWhatsApp key="not-wa" />}

          {tabStatus === 'ready' && (
            <motion.div key="ready" className="flex flex-col gap-3">
              {/* ── 1. Open the members list ── */}
              <Section
                step={1}
                done={panelReady}
                title="Open the members list"
                description={panelReady ? undefined : 'Rollcall reads the full list, so it needs to be open in WhatsApp Web.'}
                action={
                  panelReady && (
                    <AnimatedButton variant="ghost" size="sm" className="h-7 text-xs" icon={RefreshIcon} iconSize={13} onClick={onCheck} disabled={checking || running}>
                      Check again
                    </AnimatedButton>
                  )
                }
              >
                {panelReady ? (
                  <div className="flex items-center gap-2.5 rounded-lg bg-accent px-3 py-2 text-xs text-accent-foreground">
                    <UsersIcon size={16} active />
                    <span className="font-medium">
                      Members list found{expected ? ` · ${expected.toLocaleString()} members` : ''}
                    </span>
                  </div>
                ) : (
                  <>
                    <ol className="mb-3 space-y-2">
                      {SETUP_STEPS.map((s, i) => (
                        <li key={s} className="flex items-start gap-2.5 text-[12.5px] leading-snug">
                          <span className="mt-px grid size-4.5 shrink-0 place-items-center rounded-full border text-[10px] font-medium text-muted-foreground tabular-nums">
                            {i + 1}
                          </span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ol>
                    <AnimatedButton variant="outline" className="w-full" icon={checking ? undefined : SearchIcon} loop={checking} onClick={onCheck} disabled={checking}>
                      {checking ? 'Checking…' : 'Check'}
                    </AnimatedButton>
                    <AnimatePresence>
                      {check && !check.panelOpen && (
                        <motion.div {...enter} className="mt-3">
                          <Alert variant="destructive" className="py-2.5">
                            <AlertIcon active loop size={16} />
                            <AlertTitle className="text-xs">Members list not found</AlertTitle>
                            <AlertDescription className="text-xs">{check.message}</AlertDescription>
                          </Alert>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </>
                )}
              </Section>

              {/* ── 2. Extract ── */}
              <Section step={2} done={!!result && !running} title="Extract numbers">
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-normal text-muted-foreground">Default country for local numbers</Label>
                    <CountryCombobox value={country} onChange={onCountry} disabled={running} />
                  </div>

                  {running ? (
                    <AnimatedButton variant="outline" className="h-10 w-full border-destructive/40 text-destructive hover:bg-destructive/5 hover:text-destructive" icon={StopIcon} iconSize={14} onClick={onStop}>
                      Stop
                    </AnimatedButton>
                  ) : (
                    <AnimatedButton className="h-10 w-full text-[13.5px]" icon={result ? RefreshIcon : PlayIcon} iconSize={result ? 16 : 14} onClick={onExtract}>
                      {result ? 'Extract again' : 'Extract numbers'}
                    </AnimatedButton>
                  )}

                  <AnimatePresence>
                    {p && state?.status !== 'error' && (
                      <motion.div {...enter} aria-live="polite" className="rounded-lg border bg-muted/40 p-3">
                        <div className="mb-2 flex items-center gap-2 text-xs">
                          {running ? <ScanListIcon loop size={15} className="text-primary" /> : <CheckIcon size={15} className="text-primary" />}
                          <span className="font-medium">{running ? 'Scrolling the list…' : state?.status === 'stopped' ? 'Stopped' : 'Finished'}</span>
                          <span className="ml-auto tabular-nums text-muted-foreground">
                            {seen.toLocaleString()}
                            {expected ? ` / ~${expected.toLocaleString()}` : ''} members
                          </span>
                        </div>
                        <Progress
                          value={pct ?? (running ? 35 : 100)}
                          className="h-1.5 bg-primary/15"
                          indicatorClassName={cn('bg-brand', running && 'progress-stripes')}
                        />
                        {running && <p className="mt-2 text-[11px] text-muted-foreground">Keep the WhatsApp tab open. You can close this popup.</p>}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {state?.status === 'error' && state.error && (
                    <Alert variant="destructive" className="py-2.5">
                      <AlertIcon active loop size={16} />
                      <AlertTitle className="text-xs">Couldn't extract</AlertTitle>
                      <AlertDescription className="text-xs">{state.error}</AlertDescription>
                    </Alert>
                  )}
                </div>
              </Section>

              {error && (
                <Alert variant="destructive" className="py-2.5">
                  <AlertIcon active size={16} />
                  <AlertDescription className="text-xs">{error}</AlertDescription>
                </Alert>
              )}

              {/* ── Results ── */}
              <AnimatePresence>
                {result && !running && (
                  <motion.div key="results" className="flex flex-col gap-3" {...enter}>
                    <Section title="Results">
                      <div className="grid grid-cols-2 gap-2">
                        <Stat label="Numbers collected" value={result.numbers.length} tone="good" />
                        <Stat label={expected ? `of ~${expected.toLocaleString()} members read` : 'Members read'} value={totalRead} />
                        <Stat label="Saved contacts (names only)" value={result.names.length} tone="muted" />
                        <Stat label="Invalid, left out" value={result.invalidRaw.length} tone="muted" />
                      </div>
                      {expected != null && totalRead < expected * 0.95 && (
                        <Alert className="mt-3 border-amber-500/30 bg-amber-500/5 py-2.5">
                          <AlertIcon size={16} className="text-amber-600 dark:text-amber-400" />
                          <AlertDescription className="text-xs">
                            Fewer members than expected. WhatsApp hides some numbers (for example in Communities). You can also try Extract again.
                          </AlertDescription>
                        </Alert>
                      )}
                      {match && (
                        <div className="mt-3 grid grid-cols-3 gap-2 border-t pt-3">
                          <Stat label="Matched automatically" value={match.auto.length} tone="good" />
                          <Stat label="Confirmed by you" value={confirmedNumbers.length} tone="good" />
                          <Stat label="Still unresolved" value={Math.max(0, namedMembers - resolvedNames)} tone="muted" />
                        </div>
                      )}
                    </Section>

                    {namedMembers > 0 && (
                      <Section
                        title="Match saved contacts"
                        description={`${namedMembers} member${namedMembers === 1 ? ' shows' : 's show'} by name, because they're saved in your phone. Import your contacts to fill in their numbers.`}
                        action={<Badge variant="outline" className="text-[10px] text-muted-foreground">Optional</Badge>}
                      >
                        <FileDropzone
                          accept={['csv', 'vcf', 'vcard']}
                          file={contacts ? { name: contacts.fileName, detail: `${contacts.list.length.toLocaleString()} contacts with numbers` } : null}
                          busy={parsing}
                          error={contactsError}
                          title="Drop your contacts file, or click to browse"
                          hint="Google Contacts or vCard"
                          onFile={onContactsFile}
                          onRemove={onClearContacts}
                        />
                        <div className="mt-3 flex items-center gap-2">
                          <Checkbox id="remember" checked={remember} onCheckedChange={(v) => onRemember(v === true)} />
                          <Label htmlFor="remember" className="text-xs font-normal text-muted-foreground">
                            Remember contacts on this device
                          </Label>
                        </div>
                        <p className="mt-2 text-[11px] text-muted-foreground">Read in this popup only. Never uploaded.</p>
                      </Section>
                    )}

                    {match && <NeedsReview match={match} decisions={decisions} onDecide={onDecide} />}

                    {/* ── 3. Export ── */}
                    <Section
                      step={3}
                      title="Export"
                      description={`${finalNumbers.length.toLocaleString()} unique numbers in international format.`}
                      action={
                        <AnimatedButton
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          icon={copied ? CheckIcon : CopyIcon}
                          iconSize={13}
                          onClick={onCopy}
                          disabled={!finalNumbers.length}
                        >
                          {copied ? 'Copied' : 'Copy all'}
                        </AnimatedButton>
                      }
                    >
                      {finalNumbers.length ? (
                        <ScrollArea className="h-36 rounded-lg border bg-muted/30">
                          <ol className="py-1">
                            {finalNumbers.map((n, i) => (
                              <li key={n} className="flex items-center gap-3 px-3 py-[3px] font-mono text-xs">
                                <span className="w-7 text-right text-[10px] text-muted-foreground tabular-nums">{i + 1}</span>
                                {n}
                              </li>
                            ))}
                          </ol>
                        </ScrollArea>
                      ) : (
                        <div className="rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
                          No phone numbers were visible in this group.
                        </div>
                      )}
                      <div className="mt-3 grid gap-2">
                        <AnimatedButton className="h-10 w-full" icon={DownloadIcon} loop={busyExport === 'csv'} onClick={() => onExport('csv')} disabled={!finalNumbers.length || !!busyExport}>
                          Download CSV
                        </AnimatedButton>
                        <AnimatedButton variant="outline" className="h-10 w-full" icon={FileSheetIcon} loop={busyExport === 'xlsx'} onClick={() => onExport('xlsx')} disabled={!finalNumbers.length || !!busyExport}>
                          Download Excel (.xlsx)
                        </AnimatedButton>
                      </div>
                    </Section>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="mt-auto flex items-start gap-2 border-t bg-card px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
        <ShieldCheckIcon size={14} className="mt-0.5 text-primary" />
        <p>Runs only in your browser. Nothing is uploaded. Only contact people who've consented to hear from you.</p>
      </footer>
    </div>
  );
}

function StatusPill({ label, tone }: { label: string; tone: 'idle' | 'live' | 'done' | 'error' }) {
  return (
    <motion.span
      key={label}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium',
        tone === 'live' && 'border-brand/40 bg-accent text-accent-foreground',
        tone === 'done' && 'border-primary/25 bg-accent text-accent-foreground',
        tone === 'error' && 'border-destructive/30 bg-destructive/5 text-destructive',
        tone === 'idle' && 'text-muted-foreground',
      )}
    >
      <span className="relative flex size-1.5">
        {tone === 'live' && <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand opacity-75" />}
        <span
          className={cn(
            'relative inline-flex size-1.5 rounded-full',
            tone === 'live' || tone === 'done' ? 'bg-brand' : tone === 'error' ? 'bg-destructive' : 'bg-muted-foreground/50',
          )}
        />
      </span>
      {label}
    </motion.span>
  );
}

const STEPS = ['Open list', 'Extract', 'Export'];

function Stepper({ step }: { step: 1 | 2 | 3 }) {
  return (
    <div className="mt-3 flex items-center">
      {STEPS.map((label, i) => {
        const n = (i + 1) as 1 | 2 | 3;
        const done = n < step;
        return (
          <div key={label} className="flex flex-1 items-center last:flex-none">
            <div className="flex items-center gap-1.5">
              <StepDot n={n} done={done} active={n === step} />
              <span className={cn('text-[11px] font-medium', n <= step ? 'text-foreground' : 'text-muted-foreground')}>{label}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div className="mx-2 h-0.5 flex-1 overflow-hidden rounded-full bg-muted">
                <motion.div className="h-full bg-brand" initial={false} animate={{ width: n < step ? '100%' : '0%' }} transition={{ duration: 0.45, ease: 'easeOut' }} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function NotWhatsApp() {
  return (
    <motion.div {...enter}>
      <div className="flex flex-col items-center rounded-xl border bg-card px-5 py-8 text-center shadow-xs">
        <div className="relative mb-4">
          <motion.span
            className="absolute inset-0 rounded-[22px] bg-brand/30"
            animate={{ scale: [1, 1.35], opacity: [0.5, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
          />
          <Logo size={56} />
        </div>
        <h2 className="text-[15px] font-semibold tracking-tight">Open WhatsApp Web first</h2>
        <p className="mt-1.5 mb-5 max-w-[260px] text-xs leading-relaxed text-muted-foreground">
          Rollcall works on web.whatsapp.com. Open it in this window, then click the Rollcall icon again.
        </p>
        <AnimatedButton icon={ExternalLinkIcon} onClick={openWhatsApp}>
          Open WhatsApp Web
        </AnimatedButton>
        <HowItWorks />
      </div>
    </motion.div>
  );
}

function HowItWorks() {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mt-4 w-full text-left">
      <CollapsibleTrigger asChild>
        <Button variant="ghost" size="sm" className="mx-auto flex h-7 gap-1 text-xs text-muted-foreground">
          How it works
          <ChevronDownIcon size={14} active={open} />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
        <ol className="mt-2 space-y-2 rounded-lg bg-muted/50 p-3 text-xs">
          {['Open a group’s full members list.', 'Click Extract. Rollcall scrolls and reads it.', 'Download a CSV or Excel file of numbers.'].map((s, i) => (
            <li key={s} className="flex gap-2">
              <StepDot n={i + 1} />
              <span className="pt-0.5">{s}</span>
            </li>
          ))}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  );
}
