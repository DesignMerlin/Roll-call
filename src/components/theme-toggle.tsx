import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { ComputerIcon, Moon02Icon, Sun03Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { setTheme, useTheme, type ThemeChoice } from '@/popup/theme';

const OPTIONS: { value: ThemeChoice; label: string; icon: IconSvgElement }[] = [
  { value: 'light', label: 'Light', icon: Sun03Icon },
  { value: 'dark', label: 'Dark', icon: Moon02Icon },
  { value: 'system', label: 'System', icon: ComputerIcon },
];

/** Header button that opens a Light / Dark / System menu. */
export function ThemeToggle() {
  const { choice, resolved } = useTheme();
  const [open, setOpen] = useState(false);
  const label = `Theme: ${OPTIONS.find((o) => o.value === choice)!.label}`;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={label} title={label} className="relative size-8 shrink-0 overflow-hidden rounded-full text-muted-foreground hover:text-foreground">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={resolved}
              className="inline-flex"
              initial={{ y: resolved === 'dark' ? 14 : -14, rotate: resolved === 'dark' ? -60 : 60, opacity: 0 }}
              animate={{ y: 0, rotate: 0, opacity: 1 }}
              exit={{ y: resolved === 'dark' ? -14 : 14, rotate: resolved === 'dark' ? 60 : -60, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            >
              <HugeiconsIcon icon={resolved === 'dark' ? Moon02Icon : Sun03Icon} size={17} strokeWidth={1.8} />
            </motion.span>
          </AnimatePresence>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={6} className="w-40 p-1">
        <p className="px-2 pt-1 pb-1.5 text-[11px] font-medium text-muted-foreground">Appearance</p>
        <div role="radiogroup" aria-label="Theme">
          {OPTIONS.map((o) => {
            const selected = o.value === choice;
            return (
              <button
                key={o.value}
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  setTheme(o.value);
                  setOpen(false);
                }}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px] outline-none transition-colors hover:bg-accent focus-visible:bg-accent',
                  selected && 'font-medium text-accent-foreground',
                )}
              >
                <HugeiconsIcon icon={o.icon} size={15} strokeWidth={1.8} className={selected ? 'text-primary' : 'text-muted-foreground'} />
                {o.label}
                {selected && <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={2.2} className="ml-auto text-primary" />}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
