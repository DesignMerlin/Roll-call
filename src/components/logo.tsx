/**
 * Rollcall mark, "Scanline R": an R drawn only in horizontal rows, like lines in a list.
 * Same artwork as public/icons/icon.svg (source of truth: scripts/brand-mark.mjs).
 */
const ROWS: [x: number, y: number, w: number][] = [
  [30, 24, 50],
  [30, 41, 20], [72, 41, 22],
  [30, 58, 60],
  [30, 75, 20], [64, 75, 22],
  [30, 92, 20], [76, 92, 22],
];

export function LogoMark({ color = 'currentColor' }: { color?: string }) {
  return (
    <g fill={color}>
      {ROWS.map(([x, y, w]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={w} height={11} rx={5.5} />
      ))}
    </g>
  );
}

export function Logo({ size = 28, title }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} className="shrink-0">
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id="rc-logo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#25D366" />
          <stop offset="1" stopColor="#128C7E" />
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="30" fill="url(#rc-logo)" />
      <LogoMark color="#fff" />
    </svg>
  );
}
