// Contribution data for one GitHub user, read from the public calendar on
// their profile. No token needed: it shows exactly what anyone can see there.

import { cacheLife } from "next/cache";

export type Day = { date: string; count: number; level: number };

export type Streak = { days: number; start?: string; end?: string };

export type Contributions = {
  /** The last year, oldest first, exactly as the profile calendar shows it. */
  days: Day[];
  total: number;
  thisWeek: { count: number; start: string; end: string };
  bestDay: { count: number; date: string };
  longestStreak: Streak;
  currentStreak: Streak;
};

/** GitHub's own username rule: letters, digits and single inner hyphens, up to 39 characters. */
export const USERNAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

// A current streak that reaches back past the last year makes us read earlier
// years, one request each. This caps how far back we go.
const MAX_EXTRA_YEARS = 10;

/** Returns null when GitHub has no such user. Cached for an hour per user. */
export async function getContributions(username: string): Promise<Contributions | null> {
  "use cache";
  cacheLife("hours");

  const days = await fetchCalendar(username);
  if (!days) return null;

  // Every day we know about, so streaks can run past the start of the last year.
  const known = new Map(days.map((day) => [day.date, day.count]));
  let history = sorted(known);
  let current = currentStreak(history);
  for (let extra = 0; extra < MAX_EXTRA_YEARS && current.start === history[0].date; extra++) {
    // The calendar year holding the day before the oldest one we have.
    const year = new Date(Date.parse(`${history[0].date}T00:00:00Z`) - 86_400_000).getUTCFullYear();
    const earlier = await fetchCalendar(username, String(year));
    if (!earlier) break;
    for (const day of earlier) if (!known.has(day.date)) known.set(day.date, day.count);
    const before = history.length;
    history = sorted(known);
    if (history.length === before) break;
    current = currentStreak(history);
  }

  const lastWeek = days.slice(-1 - weekday(days.at(-1)!.date));
  const best = days.reduce((top, day) => (day.count > top.count ? day : top), days[0]);

  return {
    days,
    total: sum(days),
    thisWeek: { count: sum(lastWeek), start: lastWeek[0].date, end: lastWeek.at(-1)!.date },
    bestDay: { count: best.count, date: best.date },
    longestStreak: longestStreak(history),
    currentStreak: current,
  };
}

/** One year of the calendar: the last year, or the calendar year given. */
async function fetchCalendar(username: string, year?: string): Promise<Day[] | null> {
  if (!USERNAME.test(username)) return null;
  const query = year ? `?from=${year}-01-01&to=${year}-12-31` : "";
  const response = await fetch(`https://github.com/users/${username}/contributions${query}`, {
    headers: { "User-Agent": "beautiful-github" },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  return parseCalendar(await response.text());
}

/**
 * Each day is a table cell with its date and colour level. The exact count is
 * in a tooltip that points back at the cell's id.
 */
export function parseCalendar(html: string): Day[] {
  const counts = new Map<string, number>();
  for (const [, id, text] of html.matchAll(/<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    const number = text.trim().match(/^([\d,]+) contributions?\b/);
    counts.set(id, number ? Number(number[1].replaceAll(",", "")) : 0);
  }

  const days: Day[] = [];
  for (const [cell] of html.matchAll(/<td\b[^>]*\bContributionCalendar-day\b[^>]*>/g)) {
    const date = attribute(cell, "data-date");
    const id = attribute(cell, "id");
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    days.push({ date, count: (id && counts.get(id)) || 0, level: Number(attribute(cell, "data-level") ?? 0) });
  }
  if (!days.length) throw new Error("Couldn't read the contribution calendar");
  return days.sort((a, b) => a.date.localeCompare(b.date));
}

function attribute(tag: string, name: string) {
  return tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
}

function sorted(known: Map<string, number>) {
  return [...known].map(([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date));
}

/** Counts back from the last day. A last day with nothing yet doesn't break the streak: the day isn't over. */
function currentStreak(history: { date: string; count: number }[]): Streak {
  let end = history.length - 1;
  if (history[end]?.count === 0) end--;
  let start = end;
  while (start >= 0 && history[start].count > 0) start--;
  const days = end - start;
  return days ? { days, start: history[start + 1].date, end: history[end].date } : { days: 0 };
}

function longestStreak(history: { date: string; count: number }[]): Streak {
  let best: Streak = { days: 0 };
  let start = 0;
  history.forEach((day, i) => {
    if (day.count === 0) start = i + 1;
    else if (i - start + 1 > best.days) best = { days: i - start + 1, start: history[start].date, end: day.date };
  });
  return best;
}

const sum = (days: Day[]) => days.reduce((total, day) => total + day.count, 0);

/** 0 is Sunday, like the calendar's rows. */
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
