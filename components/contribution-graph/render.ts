// Draws the contribution graph as one self-contained SVG: a 3D skyline of the
// last year, two stat cards, and the classic heatmap. GitHub READMEs can't run
// scripts, so everything is drawn up front and only CSS picks the colours.

import { weekday, type Contributions, type Streak } from "./data";

export type Theme = "auto" | "dark" | "light";
export type Scale = "linear" | "log";

const WIDTH = 900;
const PAD = 24;
const INNER = WIDTH - 2 * PAD;
const FONT = `-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",Helvetica,Arial,sans-serif`;

// Five colour levels, the same ones GitHub gives each day.
const PALETTES = {
  dark: {
    bg: "#0d1117",
    border: "#30363d",
    fg: "#e6edf3",
    muted: "#8d96a0",
    accent: "#5fc76a",
    levels: ["#1a2620", "#1e4d2b", "#2a7a3a", "#3fa34d", "#73d677"],
  },
  light: {
    bg: "#ffffff",
    border: "#d1d9e0",
    fg: "#1f2328",
    muted: "#59636e",
    accent: "#1a7f37",
    levels: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"],
  },
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function renderGraph(username: string, data: Contributions, options: { theme: Theme; scale: Scale }) {
  const { days } = data;
  const firstSunday = addDays(days[0].date, -weekday(days[0].date));
  const cells = days.map((day) => ({ ...day, week: Math.floor(daysBetween(firstSunday, day.date) / 7), row: weekday(day.date) }));
  const weeks = cells.at(-1)!.week + 1;

  const header = `
    <rect x="${PAD}" y="${PAD + 5}" width="14" height="14" rx="3" class="c4"/>
    <text x="${PAD + 24}" y="${PAD + 17}" font-size="17" class="fg"><tspan font-weight="600">${number(data.total)} ${data.total === 1 ? "contribution" : "contributions"}</tspan><tspan class="mu"> in the last year</tspan></text>
    <text x="${WIDTH - PAD}" y="${PAD + 17}" font-size="14" text-anchor="end" class="mu">@${escape(username)}</text>`;

  const skylineTop = PAD + 48;
  const skyline = drawSkyline(cells, options.scale, skylineTop, 400);

  const cardsTop = skyline.bottom + 28;
  const cards = drawCards(data, cardsTop);

  const heatmapTop = cardsTop + 172 + 30;
  const heatmap = drawHeatmap(cells, weeks, heatmapTop);
  const height = Math.ceil(heatmap.bottom + PAD);

  const summary = `${username}'s GitHub contributions: ${number(data.total)} in the last year, longest streak ${data.longestStreak.days} days`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" role="img" aria-labelledby="title">
  <title id="title">${escape(summary)}</title>
  <style>${styles(options.theme)}</style>
  <rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${height - 1}" rx="12" class="bg"/>
  ${header}
  ${skyline.svg}
  ${cards}
  ${heatmap.svg}
</svg>`;
}

/** A small card in the same frame, for a missing user or an outage. */
export function renderMessage(title: string, detail: string, theme: Theme) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="110" viewBox="0 0 ${WIDTH} 110" role="img" aria-labelledby="title">
  <title id="title">${escape(`${title}. ${detail}`)}</title>
  <style>${styles(theme)}</style>
  <rect x="0.5" y="0.5" width="${WIDTH - 1}" height="109" rx="12" class="bg"/>
  <text x="${PAD}" y="${PAD + 23}" font-size="17" font-weight="600" class="fg">${escape(title)}</text>
  <text x="${PAD}" y="${PAD + 52}" font-size="14" class="mu">${escape(detail)}</text>
</svg>`;
}

// --- skyline -----------------------------------------------------------------

type Cell = { date: string; count: number; level: number; week: number; row: number };

// A camera turned 30° from the weeks axis and looking down 40°. Weeks run
// down-right, days run down-left, height runs up.
const TURN = Math.PI / 6;
const TILT = (40 * Math.PI) / 180;
const project = (x: number, y: number, z: number): [number, number] => [
  Math.cos(TURN) * x - Math.sin(TURN) * y,
  (Math.sin(TURN) * x + Math.cos(TURN) * y) * Math.sin(TILT) - z * Math.cos(TILT),
];

const TALLEST = 6.5; // the busiest day, in cell widths
const FLAT = 0.18; // days with no contributions are thin tiles
const GAP = 0.05; // space around each box, in cell widths

function drawSkyline(cells: Cell[], scale: Scale, top: number, maxHeight: number) {
  const most = Math.max(1, ...cells.map((cell) => cell.count));
  const height = (count: number) => {
    if (!count) return FLAT;
    const share = scale === "log" ? Math.log1p(count) / Math.log1p(most) : count / most;
    return 0.5 + share * (TALLEST - 0.5);
  };

  // Back to front, so nearer boxes cover farther ones.
  const boxes = [...cells]
    .sort((a, b) => a.week + a.row - (b.week + b.row) || a.week - b.week)
    .map((cell) => {
      const [x0, x1, y0, y1, h] = [cell.week + GAP, cell.week + 1 - GAP, cell.row + GAP, cell.row + 1 - GAP, height(cell.count)];
      return {
        level: cell.level,
        top: [project(x0, y0, h), project(x1, y0, h), project(x1, y1, h), project(x0, y1, h)],
        right: [project(x1, y0, 0), project(x1, y1, 0), project(x1, y1, h), project(x1, y0, h)],
        front: [project(x0, y1, 0), project(x1, y1, 0), project(x1, y1, h), project(x0, y1, h)],
      };
    });

  const points = boxes.flatMap((box) => [...box.top, ...box.right, ...box.front]);
  const [minX, maxX] = extent(points.map(([x]) => x));
  const [minY, maxY] = extent(points.map(([, y]) => y));
  const size = Math.min(INNER / (maxX - minX), maxHeight / (maxY - minY));
  const left = PAD + (INNER - (maxX - minX) * size) / 2;
  const path = (corners: [number, number][]) =>
    `M${corners.map(([x, y]) => `${round(left + (x - minX) * size)} ${round(top + (y - minY) * size)}`).join("L")}Z`;

  const svg = boxes
    .map((box) => `<path class="f${box.level}" d="${path(box.front)}"/><path class="r${box.level}" d="${path(box.right)}"/><path class="c${box.level}" d="${path(box.top)}"/>`)
    .join("");
  return { svg: `<g>${svg}</g>`, bottom: top + (maxY - minY) * size };
}

// --- stat cards --------------------------------------------------------------

function drawCards(data: Contributions, top: number) {
  const height = 172;
  const left = { x: PAD, w: 480 };
  const right = { x: PAD + 480 + 16, w: INNER - 480 - 16 };
  const { days, total, thisWeek, bestDay } = data;

  const column = (x: number, label: string, value: string, unit: string, notes: string[]) => `
    <text x="${x}" y="${top + 72}" font-size="14" font-weight="600" class="fg">${label}</text>
    <text x="${x}" y="${top + 106}" font-size="26" font-weight="700" class="ac">${value}${unit ? `<tspan font-size="15" font-weight="500"> ${unit}</tspan>` : ""}</text>
    ${notes.map((note, i) => `<text x="${x}" y="${top + 131 + i * 19}" font-size="13" class="mu">${note}</text>`).join("")}`;

  const divider = (x: number) => `<line x1="${x}" y1="${top + 58}" x2="${x}" y2="${top + 140}" class="ln"/>`;

  const third = (left.w - 40) / 3;
  const half = (right.w - 40) / 2;
  const streak = (s: Streak) =>
    s.start && s.end ? [`${date(s.start, true)} –`, date(s.end, true)] : ["No streak right now"];

  return `
    <rect x="${left.x + 0.5}" y="${top + 0.5}" width="${left.w - 1}" height="${height - 1}" rx="8" class="card"/>
    ${cube(left.x + 20, top + 19)}
    <text x="${left.x + 46}" y="${top + 33}" font-size="17" font-weight="600" class="fg">Contributions</text>
    <text x="${left.x + left.w - 20}" y="${top + 33}" font-size="13" text-anchor="end" class="mu">${range(days[0].date, days.at(-1)!.date, true)}</text>
    ${column(left.x + 20, "Total", number(total), "", [`${(total / days.length).toFixed(2)} per day`])}
    ${divider(left.x + 20 + third - 14)}
    ${column(left.x + 20 + third, "This week", number(thisWeek.count), "", [range(thisWeek.start, thisWeek.end)])}
    ${divider(left.x + 20 + 2 * third - 14)}
    ${column(left.x + 20 + 2 * third, "Best day", number(bestDay.count), "", [bestDay.count ? date(bestDay.date) : "Nothing yet"])}

    <rect x="${right.x + 0.5}" y="${top + 0.5}" width="${right.w - 1}" height="${height - 1}" rx="8" class="card"/>
    ${flame(right.x + 20, top + 19)}
    <text x="${right.x + 46}" y="${top + 33}" font-size="17" font-weight="600" class="fg">Streaks</text>
    ${column(right.x + 20, "Longest", number(data.longestStreak.days), plural(data.longestStreak.days, "day"), streak(data.longestStreak))}
    ${divider(right.x + 20 + half - 14)}
    ${column(right.x + 20 + half, "Current", number(data.currentStreak.days), plural(data.currentStreak.days, "day"), streak(data.currentStreak))}`;
}

const cube = (x: number, y: number) =>
  `<path transform="translate(${x} ${y})" d="M9 1 16 5V13L9 17 2 13V5ZM2 5 9 9 16 5M9 9V17" fill="none" stroke-width="1.6" stroke-linejoin="round" class="ic"/>`;

const flame = (x: number, y: number) =>
  `<path transform="translate(${x} ${y})" d="M9 1C10 5 15 7 15 12A6 5.5 0 0 1 3 12C3 9 5 7.5 6 5.5 6.5 8 8 9 9 9 9.5 6.5 8.5 4 9 1Z" fill="none" stroke-width="1.6" stroke-linejoin="round" class="ic"/>`;

// --- heatmap -----------------------------------------------------------------

function drawHeatmap(cells: Cell[], weeks: number, top: number) {
  const pitch = 15;
  const box = 12;
  const labels = 32;
  const width = labels + weeks * pitch - (pitch - box);
  const left = PAD + (INNER - width) / 2;
  const gridTop = top + 20;
  const x = (week: number) => left + labels + week * pitch;
  const y = (row: number) => gridTop + row * pitch;

  // A month's name goes over its first full week. A month with less than three
  // weeks before the next name (the cut-off one at the start) gets none.
  const starts = cells
    .filter((cell, i) => cell.row === 0 && (i === 0 || cell.date.slice(5, 7) !== cells[i - 7]?.date.slice(5, 7)))
    .map((cell) => ({ week: cell.week, month: Number(cell.date.slice(5, 7)) - 1 }));
  const months = starts
    .filter((start, i) => (starts[i + 1]?.week ?? weeks) - start.week >= 3)
    .map(({ week, month }) => `<text x="${x(week)}" y="${top + 10}" font-size="12" class="fg">${MONTHS[month]}</text>`);

  const rows = [1, 3, 5].map(
    (row, i) => `<text x="${left}" y="${y(row) + 10}" font-size="12" class="fg">${["Mon", "Wed", "Fri"][i]}</text>`,
  );
  const squares = cells.map(
    (cell) => `<rect x="${x(cell.week)}" y="${y(cell.row)}" width="${box}" height="${box}" rx="2" class="c${cell.level}"/>`,
  );

  const legendY = y(7) + 12;
  const legendRight = x(weeks - 1) + box;
  const legend = [0, 1, 2, 3, 4].map(
    (level) => `<rect x="${legendRight - 34 - (5 - level) * pitch}" y="${legendY - 10}" width="${box}" height="${box}" rx="2" class="c${level}"/>`,
  );

  return {
    svg: `
    ${months.join("")}
    ${rows.join("")}
    ${squares.join("")}
    <text x="${legendRight - 40 - 5 * pitch}" y="${legendY}" font-size="12" text-anchor="end" class="mu">Less</text>
    ${legend.join("")}
    <text x="${legendRight}" y="${legendY}" font-size="12" text-anchor="end" class="mu">More</text>`,
    bottom: legendY + 4,
  };
}

// --- colours -----------------------------------------------------------------

function styles(theme: Theme) {
  const base = `text{font-family:${FONT}}.card{fill:none}`;
  if (theme !== "auto") return base + rules(PALETTES[theme]);
  return `${base}${rules(PALETTES.light)}@media (prefers-color-scheme:dark){${rules(PALETTES.dark)}}`;
}

function rules(palette: (typeof PALETTES)["dark"]) {
  return [
    `.bg{fill:${palette.bg};stroke:${palette.border}}`,
    `.card,.ln{stroke:${palette.border}}`,
    `.fg{fill:${palette.fg}}.mu{fill:${palette.muted}}.ac{fill:${palette.accent}}.ic{stroke:${palette.accent}}`,
    // c: top faces and heatmap squares, f: the left side, r: the darker right side.
    ...palette.levels.map((color, i) => `.c${i}{fill:${color}}.f${i}{fill:${shade(color, 0.82)}}.r${i}{fill:${shade(color, 0.64)}}`),
  ].join("");
}

function shade(hex: string, amount: number) {
  const rgb = parseInt(hex.slice(1), 16);
  const channel = (shift: number) => Math.round(((rgb >> shift) & 255) * amount).toString(16).padStart(2, "0");
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

// --- formatting --------------------------------------------------------------

const number = (n: number) => n.toLocaleString("en-US");
const plural = (n: number, word: string) => (n === 1 ? word : `${word}s`);
const round = (n: number) => Math.round(n * 10) / 10;
const extent = (values: number[]) => [Math.min(...values), Math.max(...values)];

function date(iso: string, withYear = false) {
  const [year, month, day] = iso.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}${withYear ? `, ${year}` : ""}`;
}

/** "Dec 20 – 26", "Nov 29 – Dec 5", or with years "Dec 28, 2025 – Dec 26, 2026". */
function range(start: string, end: string, withYears = false) {
  if (withYears) return `${date(start, true)} – ${date(end, true)}`;
  if (start.slice(0, 7) === end.slice(0, 7)) return `${date(start)} – ${Number(end.slice(8))}`;
  return `${date(start)} – ${date(end)}`;
}

function addDays(iso: string, n: number) {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

function escape(text: string) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
