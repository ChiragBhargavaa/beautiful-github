// Draws the GitHub forest as one self-contained SVG: the last year as a little
// floating island with a tree for every day you contributed, two stat cards,
// and the classic heatmap. GitHub READMEs can't run scripts, so it's all drawn
// up front. CSS picks the frame colours and, if asked, grows the trees in.

import { weekday, type Contributions, type Streak } from "./data";

export type Theme = "auto" | "dark" | "light";
export type Options = { theme: Theme; seasons: boolean; animate: boolean };

const WIDTH = 900;
const PAD = 24;
const INNER = WIDTH - 2 * PAD;
const FONT = `-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",Helvetica,Arial,sans-serif`;

// The frame, text and heatmap follow light or dark mode. The forest itself
// keeps its own colours in both.
const FRAMES = {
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

// Each pair is a lit side and a shaded side.
const FOREST = {
  trunk: ".tk{fill:#7a4f2a}",
  pine: ".pl{fill:#3e9a5c}.pd{fill:#236a3f}",
  snow: ".sn{fill:#f4f8fb}",
  spring: ".sl{fill:#a3dc76}.sd{fill:#62b04b}",
  blossom: ".bl{fill:#f8bbd2}.bd{fill:#e389ad}",
  summer: ".ul{fill:#62c15b}.ud{fill:#378b44}",
  orange: ".ol{fill:#f4a845}.od{fill:#cc7626}",
  red: ".rl{fill:#e9664d}.rd{fill:#b3402f}",
  yellow: ".yl{fill:#f6d24e}.yd{fill:#cca22b}",
  details: ".fp{fill:#f28cb1}.fw{fill:#fff}.gt{fill:#3f8f3c}.rk{fill:#9aa3a8}.rh{fill:#c3cacd}.ms{fill:#f1e6d0}.mc{fill:#d8443a}.st{fill:#f5c542}",
  ground: ".d1{fill:#9a6a3c}.d2{fill:#76502d}.d3{fill:#6e5a4a}.d4{fill:#54453a}.sh{fill:#0b2410;fill-opacity:.22}",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function renderForest(username: string, data: Contributions, options: Options) {
  const { days } = data;
  const firstSunday = addDays(days[0].date, -weekday(days[0].date));
  const cells = days.map((day) => ({ ...day, week: Math.floor(daysBetween(firstSunday, day.date) / 7), row: weekday(day.date) }));
  const weeks = cells.at(-1)!.week + 1;

  const header = `
    <rect x="${PAD}" y="${PAD + 5}" width="14" height="14" rx="3" class="c4"/>
    <text x="${PAD + 24}" y="${PAD + 17}" font-size="17" class="fg"><tspan font-weight="600">${number(data.total)} ${data.total === 1 ? "contribution" : "contributions"}</tspan><tspan class="mu"> in the last year</tspan></text>
    <text x="${WIDTH - PAD}" y="${PAD + 17}" font-size="14" text-anchor="end" class="mu">@${escape(username)}</text>`;

  const forestTop = PAD + 48;
  const forest = drawForest(cells, weeks, firstSunday, data.bestDay, options.seasons, forestTop, 420);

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
  | { poly: Pt[]; cls?: string; fill?: string }
  | { circle: Pt; r: number; cls: string }
  | { ellipse: Pt; rx: number; ry: number; cls: string };
/** What stands on one day's spot. `grow` is its week, for the grow-in animation. */
type Item = { shapes: Shape[]; grow?: number };
type Season = "winter" | "spring" | "summer" | "autumn";

// A camera turned 30° from the weeks axis and looking down 40°. Weeks run
// down-right, days run down-left, height runs up.
const TURN = Math.PI / 6;
const TILT = (40 * Math.PI) / 180;
const UP = Math.cos(TILT); // how tall one unit of height looks
const project = (x: number, y: number, z: number): Pt => [
  Math.cos(TURN) * x - Math.sin(TURN) * y,
  (Math.sin(TURN) * x + Math.cos(TURN) * y) * Math.sin(TILT) - z * UP,
];

// Tree height by GitHub's colour level, so one huge day can't shrink the rest.
// Within a level, busier days grow up to SPREAD taller, so taller always means busier.
const LEVEL_HEIGHT = [0, 1.4, 2.6, 3.8, 5.0];
const SPREAD = 1.1;
const GRASS = 0.12; // the green strip along the island's edge
const DEPTH = 0.9; // how thick the island is

// Ground colour through the year, by day of the year: snow, thaw, spring,
// summer, golden autumn, brown November, snow again.
const GROUND: [number, string][] = [
  [0, "#e8eef3"], [50, "#e2eaef"], [72, "#b6d488"], [100, "#93cd6a"], [150, "#7cc458"],
  [225, "#70b953"], [258, "#9db64f"], [292, "#c6a64c"], [322, "#a88b55"], [346, "#e1e8ed"], [366, "#e8eef3"],
];

function drawForest(cells: Cell[], weeks: number, firstSunday: string, best: Contributions["bestDay"], seasons: boolean, top: number, maxHeight: number) {
  const span = new Map<number, [number, number]>();
  for (const cell of cells) {
    if (!cell.count) continue;
    const level = Math.max(1, cell.level);
    const [low, high] = span.get(level) ?? [cell.count, cell.count];
    span.set(level, [Math.min(low, cell.count), Math.max(high, cell.count)]);
  }
  const height = (cell: Cell) => {
    const level = Math.max(1, cell.level);
    const [low, high] = span.get(level)!;
    return LEVEL_HEIGHT[level] + (high > low ? ((cell.count - low) / (high - low)) * SPREAD : SPREAD / 2);
  };

  // The island: one tile per day, the whole grid, coloured by the season.
  const ground: Shape[] = [];
  const groundAt = (week: number, row: number) => {
    const date = addDays(firstSunday, week * 7 + row);
    return shade(seasons ? groundColor(date) : GROUND[4][1], (week + row) % 2 ? 0.985 : 1);
  };
  for (let week = 0; week < weeks; week++) {
    for (let row = 0; row < 7; row++) {
      ground.push({ poly: [project(week, row, 0), project(week + 1, row, 0), project(week + 1, row + 1, 0), project(week, row + 1, 0)], fill: groundAt(week, row) });
    }
    ground.push({ poly: [project(week, 7, 0), project(week + 1, 7, 0), project(week + 1, 7, -GRASS), project(week, 7, -GRASS)], fill: shade(groundAt(week, 6), 0.82) });
  }
  for (let row = 0; row < 7; row++) {
    ground.push({ poly: [project(weeks, row, 0), project(weeks, row + 1, 0), project(weeks, row + 1, -GRASS), project(weeks, row, -GRASS)], fill: shade(groundAt(weeks - 1, row), 0.66) });
  }
  const middle = -GRASS - (DEPTH - GRASS) * 0.55;
  ground.push(
    { poly: [project(0, 7, -GRASS), project(weeks, 7, -GRASS), project(weeks, 7, middle), project(0, 7, middle)], cls: "d1" },
    { poly: [project(0, 7, middle), project(weeks, 7, middle), project(weeks, 7, -DEPTH), project(0, 7, -DEPTH)], cls: "d3" },
    { poly: [project(weeks, 0, -GRASS), project(weeks, 7, -GRASS), project(weeks, 7, middle), project(weeks, 0, middle)], cls: "d2" },
    { poly: [project(weeks, 0, middle), project(weeks, 7, middle), project(weeks, 7, -DEPTH), project(weeks, 0, -DEPTH)], cls: "d4" },
  );

  // Everything standing on the island, back to front so nearer things cover farther ones.
  const shadows: Shape[] = [];
  const items: Item[] = [...cells]
    .sort((a, b) => a.week + a.row - (b.week + b.row) || a.week - b.week)
    .map((cell) => {
      const random = noise(cell.date);
      const x = cell.week + 0.5 + (random(1) - 0.5) * 0.2;
      const y = cell.row + 0.5 + (random(2) - 0.5) * 0.2;
      const season: Season = seasons ? seasonOf(cell.date) : "summer";
      if (!cell.count) return { shapes: detail(project(x, y, 0), season, random) };

      // Busier days grow a small grove: the day's tree, plus smaller ones around it.
      // [offset across weeks, offset across days, size]
      const h = height(cell);
      const spots: [number, number, number][] =
        cell.level >= 4 ? [[0, -0.2, 1], [-0.27, 0.18, 0.55], [0.26, 0.14, 0.5]]
        : cell.level === 3 ? [[-0.12, -0.12, 1], [0.24, 0.22, 0.55]]
        : [[0, 0, 1]];
      const trees = spots
        .map(([dx, dy, size], i) => {
          const at = project(x + dx, y + dy, 0);
          const pick = (n: number) => random(n + i * 10);
          // The quietest days grow a bush or a sapling. Winter is all pines.
          const tree =
            cell.level <= 1 ? (pick(3) < 0.5 ? bush(at, season, pick) : pine(at, h, season))
            : season === "winter" || pick(3) < 0.5 ? pine(at, h * size, season)
            : leafy(at, h * size, season, pick);
          shadows.push({ ellipse: [at[0] + tree.width * 0.12, at[1] + 0.03], rx: tree.width * 0.44, ry: tree.width * 0.18, cls: "sh" });
          if (i === 0 && cell.date === best.date && best.count) tree.shapes.push({ poly: star([at[0], tree.top - 0.38], 0.34), cls: "st" });
          return { at, shapes: tree.shapes };
        })
        .sort((a, b) => a.at[1] - b.at[1]);
      return { shapes: trees.flatMap((tree) => tree.shapes), grow: cell.week };
    });

  // Fit the whole scene into the space we have.
  const all = [...ground, ...shadows, ...items.flatMap((item) => item.shapes)];
  const xs: number[] = [];
  const ys: number[] = [];
  for (const shape of all) {
    if ("poly" in shape) {
      for (const [x, y] of shape.poly) {
        xs.push(x);
        ys.push(y);
      }
    } else {
      const [[x, y], rx, ry] = "circle" in shape ? [shape.circle, shape.r, shape.r] : [shape.ellipse, shape.rx, shape.ry];
      xs.push(x - rx, x + rx);
      ys.push(y - ry, y + ry);
    }
  }
  const [minX, maxX] = extent(xs);
  const [minY, maxY] = extent(ys);
  const size = Math.min(INNER / (maxX - minX), maxHeight / (maxY - minY));
  const left = PAD + (INNER - (maxX - minX) * size) / 2;
  const X = (x: number) => round(left + (x - minX) * size);
  const Y = (y: number) => round(top + (y - minY) * size);
  const draw = (shape: Shape) => {
    if ("poly" in shape) {
      const paint = shape.fill ? `fill="${shape.fill}" stroke="${shape.fill}"` : `class="${shape.cls}"`;
      return `<path ${paint} d="M${shape.poly.map(([x, y]) => `${X(x)} ${Y(y)}`).join("L")}Z"/>`;
    }
    if ("circle" in shape) return `<circle class="${shape.cls}" cx="${X(shape.circle[0])}" cy="${Y(shape.circle[1])}" r="${round(shape.r * size)}"/>`;
    return `<ellipse class="${shape.cls}" cx="${X(shape.ellipse[0])}" cy="${Y(shape.ellipse[1])}" rx="${round(shape.rx * size)}" ry="${round(shape.ry * size)}"/>`;
  };

  const svg = [
    `<g stroke-width=".6" stroke-linejoin="round">${ground.map(draw).join("")}</g>`,
    shadows.map(draw).join(""),
    items
      .filter((item) => item.shapes.length)
      .map((item) => (item.grow === undefined ? item.shapes.map(draw).join("") : `<g class="g w${item.grow}">${item.shapes.map(draw).join("")}</g>`))
      .join(""),
  ].join("");
  return { svg: `<g>${svg}</g>`, bottom: top + (maxY - minY) * size };
}

/** A pine: a trunk and two or three tiers, lit from the left. Snow on top in winter. */
function pine([x, y]: Pt, h: number, season: Season) {
  const tall = h * UP;
  const width = 0.65 + 0.12 * h;
  const trunk = tall * 0.2;
  const trunkWidth = Math.max(0.07, width * 0.13);
  const shapes: Shape[] = [{ poly: [[x - trunkWidth / 2, y - trunk], [x + trunkWidth / 2, y - trunk], [x + trunkWidth / 2, y + 0.03], [x - trunkWidth / 2, y + 0.03]], cls: "tk" }];

  const bottom = y - trunk * 0.7;
  const foliage = bottom - (y - tall);
  const tiers = h < 1.6 ? 2 : 3;
  const [step, tierHeight] = tiers === 3 ? [0.27, 0.46] : [0.4, 0.6];
  for (let i = 0; i < tiers; i++) {
    const low = bottom - i * foliage * step;
    const high = low - foliage * tierHeight;
    const half = (width / 2) * (1 - i * 0.22);
    const sag = half * 0.22;
    shapes.push(
      { poly: [[x, high], [x - half, low], [x, low + sag]], cls: "pl" },
      { poly: [[x, high], [x, low + sag], [x + half, low]], cls: "pd" },
    );
    if (season === "winter") {
      const cap = foliage * tierHeight * 0.4;
      shapes.push({ poly: [[x, high], [x - half * 0.42, high + cap], [x, high + cap * 0.85], [x + half * 0.42, high + cap]], cls: "sn" });
    }
  }
  return { shapes, width, top: y - tall };
}

/** A round leafy tree, coloured by the season: blossom in spring, red and gold in autumn. */
function leafy([x, y]: Pt, h: number, season: Season, random: (n: number) => number) {
  const tall = h * UP;
  const radius = Math.min(0.28 + 0.09 * h, tall * 0.4);
  const middle = y - tall + radius;
  const trunkWidth = 0.08 + 0.02 * h;
  const [lit, dark] = leaves(season, random);
  return {
    shapes: [
      { poly: [[x - trunkWidth / 2, middle + radius * 0.2], [x + trunkWidth / 2, middle + radius * 0.2], [x + trunkWidth / 2, y + 0.03], [x - trunkWidth / 2, y + 0.03]], cls: "tk" },
      { circle: [x + radius * 0.08, middle + radius * 0.06], r: radius, cls: dark },
      { circle: [x - radius * 0.2, middle - radius * 0.2], r: radius * 0.68, cls: lit },
    ] as Shape[],
    width: radius * 2,
    top: y - tall,
  };
}

/** A low bush for the quietest days. */
function bush([x, y]: Pt, season: Season, random: (n: number) => number) {
  const [lit, dark] = season === "winter" ? ["sn", "pd"] : leaves(season, random);
  return {
    shapes: [
      { circle: [x + 0.14, y - 0.15], r: 0.22, cls: dark },
      { circle: [x - 0.14, y - 0.12], r: 0.2, cls: dark },
      { circle: [x - 0.07, y - 0.26], r: 0.17, cls: lit },
    ] as Shape[],
    width: 0.64,
    top: y - 0.43,
  };
}

function leaves(season: Season, random: (n: number) => number) {
  if (season === "spring") return random(5) < 0.3 ? ["bl", "bd"] : ["sl", "sd"];
  if (season === "autumn") return [["ol", "od"], ["rl", "rd"], ["yl", "yd"]][Math.floor(random(5) * 3)];
  return ["ul", "ud"];
}

/** Small things on days with no contributions: flowers, grass, rocks, leaves, mushrooms. */
function detail([x, y]: Pt, season: Season, random: (n: number) => number): Shape[] {
  const roll = random(6);
  const rock: Shape[] = [
    { ellipse: [x, y - 0.03], rx: 0.13, ry: 0.08, cls: "rk" },
    { ellipse: [x - 0.03, y - 0.06], rx: 0.07, ry: 0.035, cls: season === "winter" ? "sn" : "rh" },
  ];
  if (season === "winter") return roll < 0.12 ? rock : [];
  if (season === "autumn") {
    if (roll < 0.25) return [[-0.15, 0.02, "ol"], [0.08, -0.06, "rl"], [0.17, 0.05, "yl"]].map(([dx, dy, cls]) => ({ circle: [x + (dx as number), y + (dy as number)], r: 0.06, cls: cls as string }));
    if (roll < 0.32) return [
      { poly: [[x - 0.03, y - 0.12], [x + 0.03, y - 0.12], [x + 0.03, y], [x - 0.03, y]], cls: "ms" },
      { circle: [x, y - 0.13], r: 0.09, cls: "mc" },
      { circle: [x - 0.03, y - 0.16], r: 0.022, cls: "fw" },
    ];
    return roll < 0.36 ? rock : [];
  }
  if (roll < 0.2) {
    const colours = ["st", "fp", "fw"];
    return [[-0.15, 0.02], [0.08, -0.06], [0.17, 0.05]].map(([dx, dy], i) => ({ circle: [x + dx, y + dy], r: 0.06, cls: colours[Math.floor(random(7 + i) * 3)] }));
  }
  if (roll < 0.3) return [
    { poly: [[x - 0.12, y], [x - 0.08, y - 0.17], [x - 0.04, y]], cls: "gt" },
    { poly: [[x - 0.05, y], [x, y - 0.22], [x + 0.05, y]], cls: "gt" },
    { poly: [[x + 0.04, y], [x + 0.09, y - 0.15], [x + 0.13, y]], cls: "gt" },
  ];
  return roll < 0.35 ? rock : [];
}

function star([x, y]: Pt, size: number): Pt[] {
  return Array.from({ length: 10 }, (_, i) => {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 ? size * 0.42 : size;
    return [x + Math.cos(angle) * r, y + Math.sin(angle) * r * 0.95];
  });
}

function seasonOf(date: string): Season {
  const month = Number(date.slice(5, 7));
  return month === 12 || month <= 2 ? "winter" : month <= 5 ? "spring" : month <= 8 ? "summer" : "autumn";
}

function groundColor(date: string) {
  const day = daysBetween(`${date.slice(0, 4)}-01-01`, date);
  const next = GROUND.findIndex(([at]) => at > day);
  const [from, a] = GROUND[next - 1];
  const [to, b] = GROUND[next];
  return mix(a, b, (day - from) / (to - from));
}

/** Repeatable random numbers for one day, so the same day always grows the same tree. */
function noise(date: string) {
  let seed = 2166136261;
  for (const char of date) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return (n: number) => {
    let t = Math.imul(seed ^ (n * 0x9e3779b9), 0x85ebca6b);
    t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
    return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
  };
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
    ${column(left.x + 20 + 2 * third, "Best day", number(bestDay.count), "", [bestDay.count ? `${date(bestDay.date)}, the star` : "Nothing yet"])}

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

// --- styles ------------------------------------------------------------------

/** `grow` is the number of weeks to grow in, or 0 for no animation. */
function styles(theme: Theme, grow: number) {
  // Trees grow in week by week when the image loads, unless the viewer asked for less motion.
  // Off unless asked for: anything that snapshots the image as it loads would catch an empty island.
  const delays = Array.from({ length: grow }, (_, week) => `.w${week}{animation-delay:${round(0.2 + week * 0.03)}s}`).join("");
  const motion = `@keyframes grow{from{transform:scale(0)}}@media (prefers-reduced-motion:no-preference){.g{transform-box:fill-box;transform-origin:50% 100%;animation:grow .7s cubic-bezier(.3,1.45,.55,1) backwards}${delays}}`;
  const base = `text{font-family:${FONT}}.card{fill:none}${Object.values(FOREST).join("")}${grow ? motion : ""}`;
  if (theme !== "auto") return base + rules(FRAMES[theme]);
  return `${base}${rules(FRAMES.light)}@media (prefers-color-scheme:dark){${rules(FRAMES.dark)}}`;
}

function rules(frame: (typeof FRAMES)["dark"]) {
  return [
    `.bg{fill:${frame.bg};stroke:${frame.border}}`,
    `.card,.ln{stroke:${frame.border}}`,
    `.fg{fill:${frame.fg}}.mu{fill:${frame.muted}}.ac{fill:${frame.accent}}.ic{stroke:${frame.accent}}`,
    ...frame.levels.map((color, i) => `.c${i}{fill:${color}}`),
  ].join("");
}

// --- colour and formatting helpers -------------------------------------------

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
