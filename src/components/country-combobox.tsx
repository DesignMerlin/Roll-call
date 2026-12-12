import { useMemo, useState } from 'react';
import { getCountries, getCountryCallingCode } from 'libphonenumber-js/max';
import { HugeiconsIcon } from '@hugeicons/react';
import { Tick02Icon } from '@hugeicons/core-free-icons';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ChevronsUpDownIcon } from '@/components/icons/animated';
import type { CountryCode } from '@/lib/normalize';
import { cn } from '@/lib/utils';

const names = new Intl.DisplayNames(['en'], { type: 'region' });

/** Searchable country picker (shadcn Combobox: Popover + Command). */
export function CountryCombobox({ value, onChange, disabled }: { value: CountryCode; onChange: (c: CountryCode) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);
  const countries = useMemo(
    () =>
      getCountries()
        .map((code) => ({ code, name: names.of(code) ?? code, dial: getCountryCallingCode(code) }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [],
  );
  const current = countries.find((c) => c.code === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label="Default country for local numbers"
          disabled={disabled}
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
          className="h-10 w-full justify-between px-3 font-normal"
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 text-left">
            <Flag code={value} />
            <span className="truncate">{current?.name}</span>
            <span className="text-muted-foreground">+{current?.dial}</span>
          </span>
          <ChevronsUpDownIcon active={hover || open} className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-[300px] p-0" align="start">
        <Command
          filter={countryFilter}
        >
          <CommandInput placeholder="Search country or code…" />
          <CommandList className="max-h-56">
            <CommandEmpty>No country found.</CommandEmpty>
            <CommandGroup>
              {countries.map((c) => (
                <CommandItem
                  key={c.code}
                  value={`${c.name} ${c.code} ${c.dial}`}
                  onSelect={() => {
                    onChange(c.code);
                    setOpen(false);
                  }}
                >
                  <Flag code={c.code} />
                  <span className="truncate">{c.name}</span>
                  <span className="ml-auto text-xs text-muted-foreground">+{c.dial}</span>
                  <HugeiconsIcon icon={Tick02Icon} size={15} strokeWidth={2.2} className={cn('text-primary', c.code === value ? 'opacity-100' : 'opacity-0')} />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** SVG flag (flag emoji don't render on Windows). Files live in public/flags. */
function Flag({ code }: { code: string }) {
  return (
    <img
      src={`/flags/${code.toLowerCase()}.svg`}
      alt=""
      loading="lazy"
      decoding="async"
      width={20}
      height={15}
      className="h-[15px] w-5 shrink-0 rounded-[3px] object-cover shadow-[0_0_0_1px_rgb(0_0_0/0.08)]"
    />
  );
}

/** "+44" / "44" match dialling codes from the start; anything else matches name or ISO code. */
function countryFilter(itemValue: string, search: string): number {
  const q = search.trim().toLowerCase();
  if (!q) return 1;
  const dial = itemValue.split(' ').pop() ?? '';
  if (/^\+?\d+$/.test(q)) return dial.startsWith(q.replace('+', '')) ? 1 : 0;
  return itemValue.toLowerCase().includes(q) ? 1 : 0;
}
