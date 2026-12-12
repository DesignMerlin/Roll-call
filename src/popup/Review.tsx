/** "Needs review" list for contact matches that need the user's decision. */
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { MatchResult, ReviewItem, ReviewReason } from '@/lib/contacts';
import { AnimatedButton } from '@/components/animated-button';
import { CheckIcon, ChevronDownIcon, RefreshIcon } from '@/components/icons/animated';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';
import { Section } from './layout';

const reasonLabel: Record<ReviewReason, string> = {
  'duplicate-name': 'Same name, several contacts',
  fuzzy: 'Similar name',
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
  const actionable = match.review.filter((r) => r.options.length > 0);
  const unmatched = match.review.filter((r) => r.options.length === 0);
  const pending = actionable.filter((r) => !(r.memberName in decisions));
  const decided = actionable.filter((r) => r.memberName in decisions);
  if (!match.review.length) return null;

  return (
    <Section
      title="Needs review"
      description="Pick the right number, or skip. Similar names are never added without you."
      action={
        <Badge variant={pending.length ? 'default' : 'secondary'} className="tabular-nums">
          {pending.length ? `${pending.length} to check` : 'All done'}
        </Badge>
      }
    >
      <div className="space-y-2">
        <AnimatePresence initial={false}>
          {pending.map((item) => (
            <motion.div
              key={item.memberName}
              layout
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
              <ReviewRow item={item} onDecide={onDecide} />
            </motion.div>
          ))}
        </AnimatePresence>

        {pending.length === 0 && actionable.length > 0 && (
          <p className="flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-xs text-accent-foreground">
            <CheckIcon size={14} /> Every suggested match has been reviewed.
          </p>
        )}

        {decided.length > 0 && (
          <Disclosure label={`${decided.length} reviewed`}>
            <ul className="space-y-1">
              {decided.map((item) => (
                <li key={item.memberName} className="flex items-center gap-2 rounded-md bg-muted/60 py-1 pr-1 pl-3 text-xs">
                  <span className="min-w-0 flex-1 truncate">{item.memberName}</span>
                  <span className={cn('font-mono text-[11px]', decisions[item.memberName] ? 'text-foreground' : 'text-muted-foreground')}>
                    {decisions[item.memberName] ?? 'skipped'}
                  </span>
                  <AnimatedButton
                    variant="ghost"
                    size="xs"
                    icon={RefreshIcon}
                    iconSize={12}
                    onClick={() => onDecide(item.memberName, undefined)}
                  >
                    Undo
                  </AnimatedButton>
                </li>
              ))}
            </ul>
          </Disclosure>
        )}

        {unmatched.length > 0 && (
          <Disclosure label={`${unmatched.length} name${unmatched.length === 1 ? '' : 's'} with no match`}>
            <div className="flex flex-wrap gap-1">
              {unmatched.map((u) => (
                <Badge key={u.memberName} variant="outline" className="font-normal text-muted-foreground" title={reasonLabel[u.reason]}>
                  {u.memberName}
                </Badge>
              ))}
            </div>
          </Disclosure>
        )}
      </div>
    </Section>
  );
}

function Disclosure({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <Button variant="ghost" size="sm" className="-ml-2 h-7 gap-1 px-2 text-xs text-muted-foreground">
          <ChevronDownIcon size={14} active={open} />
          {open ? 'Hide' : 'Show'} {label}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-1 data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

function ReviewRow({ item, onDecide }: { item: ReviewItem; onDecide: (memberName: string, n: string | null) => void }) {
  const [picked, setPicked] = useState(item.options.length === 1 ? item.options[0] : '');
  const nameFor = (n: string) =>
    item.candidates
      .filter((c) => c.numbers.includes(n))
      .map((c) => c.contactName)
      .join(', ');
  const groupId = `pick-${item.memberName.replace(/\W+/g, '-')}`;

  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{item.memberName}</span>
        <Badge variant="secondary" className="shrink-0 text-[10px] font-medium">
          {reasonLabel[item.reason]}
        </Badge>
      </div>
      <RadioGroup value={picked} onValueChange={setPicked} aria-label={`Number for ${item.memberName}`} className="gap-1">
        {item.options.map((n, i) => (
          <Label
            key={n}
            htmlFor={`${groupId}-${i}`}
            className={cn(
              'flex cursor-pointer items-center gap-2.5 rounded-md border border-transparent px-2 py-1.5 text-xs font-normal transition-colors',
              picked === n ? 'border-primary/30 bg-accent' : 'hover:bg-muted',
            )}
          >
            <RadioGroupItem value={n} id={`${groupId}-${i}`} />
            <span className="font-mono">{n}</span>
            <span className="ml-auto truncate text-[11px] text-muted-foreground">{nameFor(n)}</span>
          </Label>
        ))}
      </RadioGroup>
      <div className="mt-2 flex justify-end gap-1.5">
        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => onDecide(item.memberName, null)}>
          Skip
        </Button>
        <AnimatedButton size="sm" className="h-7 text-xs" icon={CheckIcon} iconSize={13} disabled={!picked} onClick={() => onDecide(item.memberName, picked)}>
          Use number
        </AnimatedButton>
      </div>
    </div>
  );
}
