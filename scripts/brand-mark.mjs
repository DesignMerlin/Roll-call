// Rollcall master mark: "Scanline R", an R drawn only in horizontal rows, like lines in a list.
// 128-unit grid · rows 11 tall on a 17-unit rhythm (6-unit gaps) · fully rounded ends.
export const ROWS = [
  [30, 24, 50], // top of bowl
  [30, 41, 20], [72, 41, 22], // stem · right of bowl
  [30, 58, 60], // bowl closes
  [30, 75, 20], [64, 75, 22], // stem · leg
  [30, 92, 20], [76, 92, 22], // stem · leg foot
];
export const mark = (fill) => `<g fill="${fill}">${ROWS.map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="11" rx="5.5"/>`).join('')}</g>`;
export const GRADIENT = ['#25D366', '#128C7E'];
export const appIcon = (bg = 'url(#g)') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <title>Rollcall</title>
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${GRADIENT[0]}"/><stop offset="1" stop-color="${GRADIENT[1]}"/></linearGradient></defs>
  <rect width="128" height="128" rx="30" fill="${bg}"/>
  ${mark('#FFFFFF')}
</svg>
`;
export const markOnly = (fill) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="22 16 84 95">
  <title>Rollcall</title>
  ${mark(fill)}
</svg>
`;
