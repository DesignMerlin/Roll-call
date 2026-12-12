/** Shared popup layout pieces built from shadcn/ui primitives. */
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckIcon } from '@/components/icons/animated';
import { AnimatedNumber } from '@/components/animated-number';
import { cn } from '@/lib/utils';

export const enter = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.22, ease: 'easeOut' },
} as const;

/** A compact card section with an optional step number. */
export function Section({
  title,
  description,
  step,
  done,
  action,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  step?: number;
  done?: boolean;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <motion.div layout="position" {...enter}>
      <Card className={cn('gap-3 rounded-xl py-4 shadow-xs', className)}>
        <CardHeader className="gap-1 px-4">
          <CardTitle className="flex items-center gap-2 text-[13.5px] tracking-tight">
            {step != null && <StepDot n={step} done={done} />}
            {title}
          </CardTitle>
          {description && <CardDescription className="text-xs leading-relaxed">{description}</CardDescription>}
          {action && <CardAction>{action}</CardAction>}
        </CardHeader>
        {children && <CardContent className="px-4">{children}</CardContent>}
      </Card>
    </motion.div>
  );
}

export function StepDot({ n, done, active }: { n: number; done?: boolean; active?: boolean }) {
  return (
    <span
      className={cn(
        'grid size-5 shrink-0 place-items-center rounded-full text-[10.5px] font-semibold transition-colors',
        done ? 'bg-primary text-primary-foreground' : active ? 'bg-primary/15 text-primary ring-2 ring-primary/25' : 'bg-muted text-muted-foreground',
      )}
    >
      {done ? <CheckIcon size={11} className="stroke-[3]" /> : n}
    </span>
  );
}

export function Stat({
  label,
  value,
  tone = 'default',
  hint,
}: {
  label: string;
  value: number;
  tone?: 'default' | 'good' | 'muted' | 'warn';
  hint?: string;
}) {
  return (
    <div className="rounded-lg border bg-muted/40 px-3 py-2.5" title={hint}>
      <AnimatedNumber
        value={value}
        className={cn(
          'block text-xl font-semibold tabular-nums leading-tight tracking-tight',
          tone === 'good' && 'text-primary',
          tone === 'muted' && 'text-muted-foreground',
          tone === 'warn' && 'text-amber-600 dark:text-amber-400',
        )}
      />
      <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{label}</div>
    </div>
  );
}
