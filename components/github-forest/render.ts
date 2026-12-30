// Draws the GitHub forest as one self-contained SVG: the last year's
// contribution calendar as a small plinth with a tree on every day you
// contributed, two stat cards, and the classic heatmap.
//
// The forest reads like the heatmap: GitHub gives each day a level from 0 to
// 4, and each level always grows the same tree in that level's green. GitHub
// READMEs can't run scripts, so everything is drawn up front and CSS only
// picks light or dark colours (and, if asked, grows the trees in).

import { weekday, type Contributions, type Streak } from "@/lib/contributions";

export type Theme = "auto" | "dark" | "light";
export type Options = { theme: Theme; animate: boolean };

const WIDTH = 900;
const PAD = 24;
const INNER = WIDTH - 2 * PAD;
const FONT = `-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",Helvetica,Arial,sans-serif`;

// GitHub's own heatmap greens, level 0 to 4, plus the frame and ground around them.
const PALETTES = {
  dark: {
    bg: "#0d1117",
    border: "#30363d",
    fg: "#e6edf3",
    muted: "#8d96a0",
    accent: "#3fb950",
    levels: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"],
    // The two quietest greens are lifted for the plants, or they'd vanish on the dark ground.
    plants: ["", "#24703f", "#2b9248", "#26a641", "#39d353"],
    tile: "#1c232c",
    gap: "#141920",
    front: "#171c23",
    side: "#11151b",
    trunk: "#6b4f3a",
    shadow: ".45",
  },
  light: {
    bg: "#ffffff",
    border: "#d1d9e0",
    fg: "#1f2328",
    muted: "#59636e",
    accent: "#1a7f37",
    levels: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"],
    plants: ["", "#9be9a8", "#40c463", "#30a14e", "#216e39"],
    tile: "#ebedf0",
    gap: "#dde1e6",
    front: "#d5dbe1",
    side: "#c4cbd2",
    trunk: "#8b6a4f",
    shadow: ".14",
  },
};

// One plant per level, always the same one. Levels 1 and 2 are flowering
// bushes, 3 and 4 are textured pines. Level 0 grows nothing. Sizes are in
// calendar squares; the widths size the shadows.
const WIDTHS = [0, 0.52, 0.8, 0.9, 1.06];
const PINES: Record<number, { height: number; tiers: number }> = { 3: { height: 2.9, tiers: 3 }, 4: { height: 4.3, tiers: 4 } };
// [x, y, radius, lit or shaded] for each clump of leaves, then [x, y, colour] for each flower.
const BUSHES: Record<number, { leaves: [number, number, number, "p" | "s"][]; flowers: [number, number, string][] }> = {
  1: {
    leaves: [[0.1, -0.13, 0.16, "s"], [-0.1, -0.11, 0.15, "s"], [-0.03, -0.21, 0.13, "p"]],
    flowers: [[-0.11, -0.19, "fp"], [0.09, -0.22, "fy"]],
  },
  2: {
    leaves: [[0.17, -0.16, 0.21, "s"], [-0.17, -0.14, 0.2, "s"], [0.02, -0.27, 0.22, "s"], [-0.08, -0.33, 0.16, "p"], [0.13, -0.24, 0.13, "p"]],
    flowers: [[-0.21, -0.2, "fp"], [0.03, -0.41, "fw"], [0.21, -0.25, "fy"], [-0.05, -0.15, "fp"], [0.11, -0.33, "fp"]],
  },
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function renderForest(username: string, data: Contributions, options: Options) {
  const { days } = data;
  const firstSunday = addDays(days[0].date, -weekday(days[0].date));
  const cells = days.map((day) => ({ ...day, week: Math.floor(daysBetween(firstSunday, day.date) / 7), row: weekday(day.date) }));
  const weeks = cells.at(-1)!.week + 1;

  const header = `
    <rect x="${PAD}" y="${PAD + 5}" width="14" height="14" rx="3" class="l4"/>
    <text x="${PAD + 24}" y="${PAD + 17}" font-size="17" class="fg"><tspan font-weight="600">${number(data.total)} ${data.total === 1 ? "contribution" : "contributions"}</tspan><tspan class="mu"> in the last year</tspan></text>
    <text x="${WIDTH - PAD}" y="${PAD + 17}" font-size="14" text-anchor="end" class="mu">@${escape(username)}</text>`;

  const forestTop = PAD + 48;
  const forest = drawForest(cells, weeks, forestTop, 400);

  const cardsTop = forest.bottom + 28;
  const cards = drawCards(data, cardsTop);

  const heatmapTop = cardsTop + 172 + 30;
  const heatmap = drawHeatmap(cells, weeks, heatmapTop);
  const height = Math.ceil(heatmap.bottom + PAD);

  const summary = `${username}'s GitHub forest: ${number(data.total)} contributions in the last year, longest streak ${data.longestStreak.days} days`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" role="img" aria-labelledby="title">
  <title id="title">${escape(summary)}</title>
  <style>${styles(options.theme, options.animate ? weeks : 0)}</style>
  <rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${height - 1}" rx="12" class="bg"/>
  ${header}
  ${forest.svg}
  ${cards}
  ${heatmap.svg}
</svg>`;
}

/** A small card in the same frame, for a missing user or an outage. */
export function renderMessage(title: string, detail: string, theme: Theme) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="110" viewBox="0 0 ${WIDTH} 110" role="img" aria-labelledby="title">
  <title id="title">${escape(`${title}. ${detail}`)}</title>
  <style>${styles(theme, 0)}</style>
  <rect x="0.5" y="0.5" width="${WIDTH - 1}" height="109" rx="12" class="bg"/>
  <text x="${PAD}" y="${PAD + 23}" font-size="17" font-weight="600" class="fg">${escape(title)}</text>
  <text x="${PAD}" y="${PAD + 52}" font-size="14" class="mu">${escape(detail)}</text>
</svg>`;
}

// --- the forest ---------------------------------------------------------------

type Cell = { date: string; count: number; level: number; week: number; row: number };
type Pt = [number, number];
type Shape =
  | { poly: Pt[]; cls: string }
  | { line: [Pt, Pt]; cls: string }
  | { circle: Pt; r: number; cls: string }
  | { ellipse: Pt; rx: number; ry: number; cls: string };

// A camera turned 30° from the weeks axis and looking down 40°. Weeks run
// down-right, days run down-left, height runs up.
const TURN = Math.PI / 6;
const TILT = (40 * Math.PI) / 180;
const UP = Math.cos(TILT); // how tall one unit of height looks
const project = (x: number, y: number, z: number): Pt => [
  Math.cos(TURN) * x - Math.sin(TURN) * y,
  (Math.sin(TURN) * x + Math.cos(TURN) * y) * Math.sin(TILT) - z * UP,
];

const DEPTH = 0.5; // thickness of the plinth
const GAP = 0.07; // space between squares, like the heatmap's

function drawForest(cells: Cell[], weeks: number, top: number, maxHeight: number) {
  // The plinth: the whole calendar grid, with a square for every day.
  const ground: Shape[] = [
    { poly: [project(0, 7, 0), project(weeks, 7, 0), project(weeks, 7, -DEPTH), project(0, 7, -DEPTH)], cls: "gf" },
    { poly: [project(weeks, 0, 0), project(weeks, 7, 0), project(weeks, 7, -DEPTH), project(weeks, 0, -DEPTH)], cls: "gs" },
    { poly: [project(0, 0, 0), project(weeks, 0, 0), project(weeks, 7, 0), project(0, 7, 0)], cls: "gg" },
  ];
  for (const cell of cells) ground.push({ poly: square(cell.week, cell.row), cls: "gt" });

  // Trees, back to front so nearer ones cover farther ones.
  const shadows: Shape[] = [];
  const trees = [...cells]
    .filter((cell) => cell.level > 0)
    .sort((a, b) => a.week + a.row - (b.week + b.row) || a.week - b.week)
    .map((cell) => {
      const base = project(cell.week + 0.5, cell.row + 0.5, 0);
      const width = WIDTHS[cell.level];
      shadows.push({ ellipse: [base[0] + width * 0.1, base[1] + 0.02], rx: width * 0.46, ry: width * 0.2, cls: "sh" });
      return { week: cell.week, shapes: plant(base, cell.level) };
    });

  // Fit the scene into the space we have.
  const all = [...ground, ...shadows, ...trees.flatMap((tree) => tree.shapes)];
  const corners = all.flatMap(cornersOf);
  const xs = corners.map(([x]) => x);
  const ys = corners.map(([, y]) => y);
  const [minX, maxX] = extent(xs);
  const [minY, maxY] = extent(ys);
  const size = Math.min(INNER / (maxX - minX), maxHeight / (maxY - minY));
  const left = PAD + (INNER - (maxX - minX) * size) / 2;
  const bottom = top + (maxY - minY) * size;

  const draw = (shape: Shape, X: (x: number) => number, Y: (y: number) => number) => {
    const at = ([x, y]: Pt) => `${round(X(x))} ${round(Y(y))}`;
    if ("poly" in shape) return `<path class="${shape.cls}" d="M${shape.poly.map(at).join("L")}Z"/>`;
    if ("line" in shape) return `<path class="${shape.cls}" d="M${at(shape.line[0])}L${at(shape.line[1])}"/>`;
    if ("circle" in shape) return `<circle class="${shape.cls}" cx="${round(X(shape.circle[0]))}" cy="${round(Y(shape.circle[1]))}" r="${round(shape.r * size)}"/>`;
    return `<ellipse class="${shape.cls}" cx="${round(X(shape.ellipse[0]))}" cy="${round(Y(shape.ellipse[1]))}" rx="${round(shape.rx * size)}" ry="${round(shape.ry * size)}"/>`;
  };
  const X = (x: number) => left + (x - minX) * size;
  const Y = (y: number) => top + (y - minY) * size;

  // The key: Less, the five levels, More. It sits in the empty corner under
  // the start of the year, drawn at the same size as the forest.
  const slot = 1.5 * size;
  const keyLeft = PAD + 40;
  const keyBase = bottom - 6;
  const key = [0, 1, 2, 3, 4]
    .map((level) => {
      const at = keyLeft + level * slot + slot / 2;
      const KX = (x: number) => at + x * size;
      const KY = (y: number) => keyBase + y * size;
      const tile: Shape = { poly: square(-0.5, -0.5), cls: "gt" }; // centred on the slot
      return [tile, ...(level ? plant([0, 0], level) : [])].map((shape) => draw(shape, KX, KY)).join("");
    })
    .join("");

  const svg = `
    <g>${ground.map((shape) => draw(shape, X, Y)).join("")}${shadows.map((shape) => draw(shape, X, Y)).join("")}</g>
    <g>${trees.map((tree) => `<g class="g w${tree.week}">${tree.shapes.map((shape) => draw(shape, X, Y)).join("")}</g>`).join("")}</g>
    <text x="${keyLeft - 6}" y="${keyBase + 4}" font-size="12" text-anchor="end" class="mu">Less</text>
    ${key}
    <text x="${keyLeft + 5 * slot + 6}" y="${keyBase + 4}" font-size="12" class="mu">More</text>`;
  return { svg, bottom: bottom + 8 };
}

/** One day's square on top of the plinth, with a little space around it. */
function square(week: number, row: number): Pt[] {
  const [a, b] = [GAP, 1 - GAP];
  return [project(week + a, row + a, 0), project(week + b, row + a, 0), project(week + b, row + b, 0), project(week + a, row + b, 0)];
}

/** The corners of a shape's bounding box, for fitting the scene. */
function cornersOf(shape: Shape): Pt[] {
  if ("poly" in shape) return shape.poly;
  if ("line" in shape) return shape.line;
  const [[x, y], rx, ry] = "circle" in shape ? [shape.circle, shape.r, shape.r] : [shape.ellipse, shape.rx, shape.ry];
  return [[x - rx, y - ry], [x + rx, y + ry]];
}

/** The plant for one level, standing at `base`. */
function plant(base: Pt, level: number): Shape[] {
  return level >= 3 ? pine(base, level) : bush(base, level);
}

/** A round bush dotted with flowers, lit from the left. */
function bush([x, y]: Pt, level: number): Shape[] {
  const { leaves, flowers } = BUSHES[level];
  return [
    ...leaves.map(([dx, dy, r, side]): Shape => ({ circle: [x + dx, y + dy], r, cls: `${side}${level}` })),
    ...flowers.map(([dx, dy, cls]): Shape => ({ circle: [x + dx, y + dy], r: 0.05, cls })),
  ];
}

/**
 * A pine: a trunk and stacked tiers, lit from the left. Each tier has a
 * jagged hem and a few strokes of needles, light on the lit side and dark on
 * the shaded side.
 */
function pine([x, y]: Pt, level: number): Shape[] {
  const { height, tiers } = PINES[level];
  const width = WIDTHS[level];
  const tall = height * UP;
  const trunk = tall * 0.18;
  const trunkWidth = Math.max(0.06, width * 0.13);
  const shapes: Shape[] = [
    { poly: [[x - trunkWidth / 2, y - trunk], [x + trunkWidth / 2, y - trunk], [x + trunkWidth / 2, y + 0.02], [x - trunkWidth / 2, y + 0.02]], cls: "tk" },
  ];

  const bottom = y - trunk * 0.7;
  const foliage = bottom - (y - tall);
  const tierHeight = 1.6 / (tiers + 0.5);
  const step = (1 - tierHeight) / (tiers - 1);
  for (let i = 0; i < tiers; i++) {
    const low = bottom - i * foliage * step;
    const high = low - foliage * tierHeight;
    const half = (width / 2) * (1 - (i * 0.62) / tiers);
    const sag = half * 0.22;
    const tooth = foliage * tierHeight * 0.16;
    // Points along the hem from the tier's corner to its middle, every other one pulled up into a tooth.
    const hem = (side: -1 | 1) =>
      Array.from({ length: 6 }, (_, k): Pt => {
        const t = (k + 1) / 6;
        return [x + side * half * (1 - t), low + sag * t - (k % 2 === 0 ? tooth : 0)];
      });
    const th = low - high;
    shapes.push(
      { poly: [[x, high], [x - half, low], ...hem(-1)], cls: `p${level}` },
      { poly: [[x, high], [x, low + sag], ...hem(1).reverse().slice(1), [x + half, low]], cls: `s${level}` },
      { line: [[x - half * 0.16, high + th * 0.32], [x - half * 0.5, low - th * 0.2]], cls: `x${level}` },
      { line: [[x + half * 0.2, high + th * 0.36], [x + half * 0.5, low - th * 0.18]], cls: `y${level}` },
    );
  }
  return shapes;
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
    ${treeIcon(left.x + 20, top + 18)}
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

const treeIcon = (x: number, y: number) =>
  `<path transform="translate(${x} ${y})" d="M9 1 14 8H11.5L15.5 14H2.5L6.5 8H4ZM9 14V18" fill="none" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" class="ic"/>`;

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
    (cell) => `<rect x="${x(cell.week)}" y="${y(cell.row)}" width="${box}" height="${box}" rx="2" class="l${cell.level}"/>`,
  );

  const legendY = y(7) + 12;
  const legendRight = x(weeks - 1) + box;
  const legend = [0, 1, 2, 3, 4].map(
    (level) => `<rect x="${legendRight - 34 - (5 - level) * pitch}" y="${legendY - 10}" width="${box}" height="${box}" rx="2" class="l${level}"/>`,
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

// --- styles ------------------------------------------------------------------

/** `grow` is the number of weeks to grow in, or 0 for no animation. */
function styles(theme: Theme, grow: number) {
  // Trees grow in week by week when the image loads, unless the viewer asked for less motion.
  // Off unless asked for: anything that snapshots the image as it loads would catch an empty plinth.
  const delays = Array.from({ length: grow }, (_, week) => `.w${week}{animation-delay:${round(0.2 + week * 0.03)}s}`).join("");
  const motion = `@keyframes grow{from{transform:scale(0)}}@media (prefers-reduced-motion:no-preference){.g{transform-box:fill-box;transform-origin:50% 100%;animation:grow .7s cubic-bezier(.3,1.45,.55,1) backwards}${delays}}`;
  const base = `text{font-family:${FONT}}.card{fill:none}${grow ? motion : ""}`;
  if (theme !== "auto") return base + rules(PALETTES[theme]);
  return `${base}${rules(PALETTES.light)}@media (prefers-color-scheme:dark){${rules(PALETTES.dark)}}`;
}

function rules(palette: (typeof PALETTES)["dark"]) {
  return [
    `.bg{fill:${palette.bg};stroke:${palette.border}}`,
    `.card,.ln{stroke:${palette.border}}`,
    `.fg{fill:${palette.fg}}.mu{fill:${palette.muted}}.ac{fill:${palette.accent}}.ic{stroke:${palette.accent}}`,
    `.gt{fill:${palette.tile}}.gg{fill:${palette.gap}}.gf{fill:${palette.front}}.gs{fill:${palette.side}}`,
    `.tk{fill:${palette.trunk}}.sh{fill:#000;fill-opacity:${palette.shadow}}`,
    // l: the heatmap squares.
    ...palette.levels.map((color, i) => `.l${i}{fill:${color}}`),
    // p: the lit side of each plant, s: the shaded side.
    ...palette.plants.slice(1).map((color, i) => `.p${i + 1}{fill:${color}}.s${i + 1}{fill:${shade(color, 0.78)}}`),
    // Needle strokes on the pines: x on the lit side, y on the shaded side.
    ...[3, 4].map((i) => `.x${i},.y${i}{fill:none;stroke-width:.8;stroke-linecap:round}.x${i}{stroke:${mix(palette.plants[i], "#ffffff", 0.35)}}.y${i}{stroke:${shade(palette.plants[i], 0.55)}}`),
    // Flowers on the bushes.
    `.fp{fill:#f778ba}.fy{fill:#e3b341}.fw{fill:#ffffff}`,
  ].join("");
}

// --- helpers -----------------------------------------------------------------

function shade(hex: string, amount: number) {
  const rgb = parseInt(hex.slice(1), 16);
  const channel = (shift: number) => Math.round(((rgb >> shift) & 255) * amount).toString(16).padStart(2, "0");
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

function mix(a: string, b: string, t: number) {
  const [x, y] = [parseInt(a.slice(1), 16), parseInt(b.slice(1), 16)];
  const channel = (shift: number) => Math.round(((x >> shift) & 255) * (1 - t) + ((y >> shift) & 255) * t).toString(16).padStart(2, "0");
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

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
