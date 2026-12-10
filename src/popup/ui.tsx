import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ');
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden="true">
      <defs>
        <linearGradient id="wax-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#25D366" />
          <stop offset="1" stopColor="#128C7E" />
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="30" fill="url(#wax-g)" />
      <path
        d="M30 28h68a12 12 0 0 1 12 12v40a12 12 0 0 1-12 12H56l-18 14v-14h-8a12 12 0 0 1-12-12V40a12 12 0 0 1 12-12z"
        fill="#fff"
      />
      <circle cx="38" cy="45" r="6" fill="#25D366" />
      <rect x="50" y="41" width="44" height="8" rx="4" fill="#075E54" />
      <circle cx="38" cy="62" r="6" fill="#25D366" />
      <rect x="50" y="58" width="34" height="8" rx="4" fill="#075E54" />
      <circle cx="38" cy="79" r="6" fill="#25D366" opacity=".55" />
      <rect x="50" y="75" width="24" height="8" rx="4" fill="#075E54" opacity=".55" />
    </svg>
  );
}

const paths = {
  check: 'M20 6 9 17l-5-5',
  x: 'M18 6 6 18M6 6l12 12',
  alert: 'M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  copy: 'M8 8h12v12H8zM4 16V4h12',
  download: 'M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2',
  play: 'M7 4v16l13-8z',
  stop: 'M6 6h12v12H6z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4.3-4.3',
  upload: 'M12 21V9m0 0-4 4m4-4 4 4M4 7V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  external: 'M14 4h6v6m0-6L10 14M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0',
  spinner: 'M12 3a9 9 0 1 0 9 9',
} as const;

export function Icon({ name, className = 'size-4' }: { name: keyof typeof paths; className?: string }) {
  return (
    <svg
      className={cx(className, name === 'spinner' && 'animate-spin')}
      viewBox="0 0 24 24"
      fill={name === 'play' || name === 'stop' ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  variant = 'secondary',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-medium transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'primary' && 'bg-wa-action text-white hover:bg-wa-action-hover',
        variant === 'secondary' && 'border border-wa-line bg-white text-wa-action hover:bg-wa-bg',
        variant === 'ghost' && 'h-7 px-2 text-wa-action hover:bg-wa-bg',
        variant === 'danger' && 'border border-wa-danger/30 bg-white text-wa-danger hover:bg-wa-danger/5',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Card({
  title,
  step,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  step?: number;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx('rounded-xl bg-white p-4 shadow-[0_1px_2px_rgb(11_20_26/0.08)]', className)}>
      {title && (
        <header className="mb-3 flex items-center gap-2">
          {step != null && (
            <span className="grid size-5 place-items-center rounded-full bg-wa-bubble text-[11px] font-semibold text-wa-dark">
              {step}
            </span>
          )}
          <h2 className="text-[13px] font-semibold tracking-tight text-wa-ink">{title}</h2>
          {action && <div className="ml-auto">{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, tone = 'default', hint }: { label: string; value: ReactNode; tone?: 'default' | 'good' | 'muted'; hint?: string }) {
  return (
    <div className="rounded-lg bg-wa-bg px-3 py-2.5" title={hint}>
      <div
        className={cx(
          'text-lg font-semibold tabular-nums leading-tight tracking-tight',
          tone === 'good' && 'text-wa-action',
          tone === 'muted' && 'text-wa-muted',
        )}
      >
        {value}
      </div>
      <div className="mt-0.5 text-[11px] leading-snug text-wa-muted">{label}</div>
    </div>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'error' | 'success'; children: ReactNode }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx(
        'flex items-start gap-2 rounded-lg px-3 py-2 text-[12px] leading-snug',
        tone === 'info' && 'bg-wa-bg text-wa-muted',
        tone === 'error' && 'bg-wa-danger/8 text-wa-danger',
        tone === 'success' && 'bg-wa-bubble text-wa-dark',
      )}
    >
      <Icon name={tone === 'success' ? 'check' : 'alert'} className="mt-px size-3.5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
