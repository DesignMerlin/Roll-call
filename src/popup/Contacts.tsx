import { useRef, useState } from 'react';
import { parseContactsFile, type Contact, type MatchResult, type ReviewItem, type ReviewReason } from '../lib/contacts';
import { Button, Card, Icon, Notice, cx } from './ui';

export interface ImportedContacts {
  fileName: string;
  list: Contact[];
}

export function ContactsImport({
  imported,
  remember,
  onImport,
  onClear,
  onRemember,
}: {
  imported: ImportedContacts | null;
  remember: boolean;
  onImport: (c: ImportedContacts) => void;
  onClear: () => void;
  onRemember: (v: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const list = parseContactsFile(file.name, text);
      if (!list.length) {
        setError('No contacts with phone numbers found. Use a Google Contacts CSV or a .vcf file.');
        return;
      }
      onImport({ fileName: file.name, list });
    } catch {
      setError("Couldn't read that file.");
    } finally {
      if (input.current) input.current.value = '';
    }
  };

  return (
    <Card title="Import my contacts" action={<span className="text-[11px] text-wa-muted">Optional</span>}>
      <p className="mb-3 text-[12px] leading-relaxed text-wa-muted">
        Match saved-contact names to numbers using your own contacts export (Google Contacts CSV or vCard .vcf). The file is
        read locally and never uploaded.
      </p>
      <input
        ref={input}
        type="file"
        accept=".csv,.vcf,.vcard,text/csv,text/vcard,text/x-vcard"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {imported ? (
        <div className="flex items-center gap-2 rounded-lg bg-wa-bg px-3 py-2">
          <Icon name="user" className="size-4 text-wa-action" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-medium">{imported.fileName}</div>
            <div className="text-[11px] text-wa-muted">{imported.list.length.toLocaleString()} contacts with numbers</div>
          </div>
          <Button variant="ghost" onClick={() => input.current?.click()}>
            Replace
          </Button>
          <Button variant="ghost" onClick={onClear} aria-label="Remove imported contacts">
            <Icon name="x" className="size-3.5" />
          </Button>
        </div>
      ) : (
        <Button className="w-full" onClick={() => input.current?.click()}>
          <Icon name="upload" /> Choose contacts file
        </Button>
      )}
      <label className="mt-3 flex cursor-pointer items-center gap-2 text-[12px] text-wa-muted">
        <input
          type="checkbox"
          checked={remember}
          onChange={(e) => onRemember(e.target.checked)}
          className="size-3.5 accent-[var(--color-wa-action)]"
        />
        Remember contacts on this device
      </label>
      {error && (
        <div className="mt-3">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
    </Card>
  );
}

const reasonLabel: Record<ReviewReason, string> = {
  'duplicate-name': 'Same name, several contacts',
  fuzzy: 'Similar name — confirm',
  'multiple-numbers': 'Several numbers',
  'no-match': 'No match',
  'no-valid-number': 'No valid number',
};

export function NeedsReview({
  match,
  decisions,
  onDecide,
}: {
  match: MatchResult;
  decisions: Record<string, string | null>;
  onDecide: (memberName: string, number: string | null | undefined) => void;
}) {
  const [showDone, setShowDone] = useState(false);
  const actionable = match.review.filter((r) => r.options.length > 0);
  const unmatched = match.review.filter((r) => r.options.length === 0);
  const pending = actionable.filter((r) => !(r.memberName in decisions));
  const decided = actionable.filter((r) => r.memberName in decisions);

  if (!match.review.length) return null;
  return (
    <Card
      title="Needs review"
      action={
        <span className="rounded-full bg-wa-bubble px-2 py-0.5 text-[11px] font-medium text-wa-dark">
          {pending.length} to check
        </span>
      }
    >
      {pending.length === 0 && actionable.length > 0 && <Notice tone="success">All suggested matches reviewed.</Notice>}
      <ul className="space-y-2">
        {pending.map((item) => (
          <ReviewRow key={item.memberName} item={item} onDecide={onDecide} />
        ))}
      </ul>

      {decided.length > 0 && (
        <div className="mt-3">
          <button
            type="button"
            className="text-[12px] font-medium text-wa-action hover:underline"
            onClick={() => setShowDone((v) => !v)}
          >
            {showDone ? 'Hide' : 'Show'} {decided.length} reviewed
          </button>
          {showDone && (
            <ul className="mt-2 space-y-1">
              {decided.map((item) => (
                <li key={item.memberName} className="flex items-center gap-2 rounded-lg bg-wa-bg px-3 py-1.5 text-[12px]">
                  <span className="min-w-0 flex-1 truncate">{item.memberName}</span>
                  <span className={cx('font-mono text-[11px]', decisions[item.memberName] ? 'text-wa-dark' : 'text-wa-muted')}>
                    {decisions[item.memberName] ?? 'skipped'}
                  </span>
                  <Button variant="ghost" className="!h-6 !px-1.5 text-[11px]" onClick={() => onDecide(item.memberName, undefined)}>
                    Undo
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {unmatched.length > 0 && (
        <details className="mt-3 text-[12px]">
          <summary className="cursor-pointer font-medium text-wa-muted">
            {unmatched.length} name{unmatched.length === 1 ? '' : 's'} with no usable match
          </summary>
          <ul className="mt-2 flex flex-wrap gap-1">
            {unmatched.map((u) => (
              <li key={u.memberName} className="rounded-full bg-wa-bg px-2 py-0.5 text-[11px] text-wa-muted" title={reasonLabel[u.reason]}>
                {u.memberName}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}

function ReviewRow({ item, onDecide }: { item: ReviewItem; onDecide: (memberName: string, n: string | null) => void }) {
  const [picked, setPicked] = useState<string>(item.options.length === 1 ? item.options[0] : '');
  const nameFor = (n: string) =>
    item.candidates
      .filter((c) => c.numbers.includes(n))
      .map((c) => c.contactName)
      .join(', ');
  return (
    <li className="rounded-lg border border-wa-line p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{item.memberName}</span>
        <span className="shrink-0 rounded-full bg-wa-bg px-2 py-0.5 text-[10px] font-medium text-wa-muted">
          {reasonLabel[item.reason]}
        </span>
      </div>
      <fieldset className="space-y-1">
        <legend className="sr-only">Number for {item.memberName}</legend>
        {item.options.map((n) => (
          <label
            key={n}
            className={cx(
              'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-[12px]',
              picked === n ? 'bg-wa-bubble' : 'hover:bg-wa-bg',
            )}
          >
            <input
              type="radio"
              name={`pick-${item.memberName}`}
              checked={picked === n}
              onChange={() => setPicked(n)}
              className="accent-[var(--color-wa-action)]"
            />
            <span className="font-mono">{n}</span>
            <span className="ml-auto truncate text-[11px] text-wa-muted">{nameFor(n)}</span>
          </label>
        ))}
      </fieldset>
      <div className="mt-2 flex justify-end gap-1.5">
        <Button variant="ghost" onClick={() => onDecide(item.memberName, null)}>
          Skip
        </Button>
        <Button variant="primary" className="!h-7 !px-3 text-[12px]" disabled={!picked} onClick={() => onDecide(item.memberName, picked)}>
          <Icon name="check" className="size-3.5" /> Use number
        </Button>
      </div>
    </li>
  );
}
