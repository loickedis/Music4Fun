import type { PlayEvent, Period } from "./types";

export const EVENTS_KEY = "m4f:events";

const MS_PER_DAY = 86400000;

function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

export function periodStart(period: Period, now: Date = new Date()): Date {
  switch (period) {
    case "day":
      return startOfDay(now);
    case "week": {
      const s = startOfDay(now);
      const dow = (s.getDay() + 6) % 7;
      s.setDate(s.getDate() - dow);
      return s;
    }
    case "month":
      return new Date(now.getFullYear(), now.getMonth(), 1);
    case "year":
      return new Date(now.getFullYear(), 0, 1);
  }
}

const PERIOD_LABELS: Record<Period, string> = {
  day: "aujourd'hui",
  week: "cette semaine",
  month: "ce mois-ci",
  year: "cette année",
};

export function periodLabel(period: Period): string {
  return PERIOD_LABELS[period];
}

export function dayKeyOf(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export type TopEntry = {
  key: string;
  label: string;
  sub: string;
  count: number;
  ms: number;
};

export type Summary = {
  rangeLabel: string;
  listens: number;
  minutes: number;
  distinctArtists: number;
  topTracks: TopEntry[];
  topAlbums: TopEntry[];
  topArtists: TopEntry[];
  perDay: Record<string, number>;
};

function group(events: PlayEvent[], keyFn: (e: PlayEvent) => string, labelFn: (e: PlayEvent) => string, subFn: (e: PlayEvent) => string): TopEntry[] {
  const map = new Map<string, TopEntry>();
  for (const e of events) {
    const key = keyFn(e);
    const entry = map.get(key) ?? { key, label: labelFn(e), sub: subFn(e), count: 0, ms: 0 };
    entry.count += 1;
    entry.ms += e.ms;
    map.set(key, entry);
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count || b.ms - a.ms);
}

export function summarize(events: PlayEvent[], period: Period, now: Date = new Date()): Summary {
  const start = periodStart(period, now).getTime();
  const inRange = events.filter((e) => new Date(e.t).getTime() >= start);
  const ms = inRange.reduce((acc, e) => acc + e.ms, 0);

  const perDay: Record<string, number> = {};
  for (const e of inRange) {
    const k = dayKeyOf(new Date(e.t));
    perDay[k] = (perDay[k] ?? 0) + e.ms;
  }

  return {
    rangeLabel: PERIOD_LABELS[period],
    listens: inRange.length,
    minutes: ms / 60000,
    distinctArtists: new Set(inRange.map((e) => e.artist)).size,
    topTracks: group(inRange, (e) => e.trackId, (e) => e.title, (e) => e.artist).slice(0, 5),
    topAlbums: group(inRange, (e) => `${e.artist}::${e.album}`, (e) => e.album, (e) => e.artist).slice(0, 5),
    topArtists: group(inRange, (e) => e.artist, (e) => e.artist, () => "Artiste").slice(0, 5),
    perDay,
  };
}

export type HeatmapDay = { key: string; minutes: number; date: Date };

export function heatmapDays(events: PlayEvent[], weeks = 13, now: Date = new Date()): HeatmapDay[] {
  const perDay: Record<string, number> = {};
  for (const e of events) {
    const k = dayKeyOf(new Date(e.t));
    perDay[k] = (perDay[k] ?? 0) + e.ms;
  }
  const today = startOfDay(now);
  const dow = (today.getDay() + 6) % 7;
  const lastMonday = new Date(today);
  lastMonday.setDate(today.getDate() - dow);
  const days: HeatmapDay[] = [];
  const totalDays = weeks * 7;
  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(lastMonday);
    d.setDate(lastMonday.getDate() - i);
    if (d.getTime() > today.getTime()) continue;
    const key = dayKeyOf(d);
    days.push({ key, minutes: (perDay[key] ?? 0) / 60000, date: d });
  }
  return days;
}

export function yearlyStats(events: PlayEvent[], year: number): Summary {
  const inRange = events.filter((e) => new Date(e.t).getFullYear() === year);
  const ms = inRange.reduce((acc, e) => acc + e.ms, 0);
  return {
    rangeLabel: `en ${year}`,
    listens: inRange.length,
    minutes: ms / 60000,
    distinctArtists: new Set(inRange.map((e) => e.artist)).size,
    topTracks: group(inRange, (e) => e.trackId, (e) => e.title, (e) => e.artist).slice(0, 5),
    topAlbums: group(inRange, (e) => `${e.artist}::${e.album}`, (e) => e.album, (e) => e.artist).slice(0, 5),
    topArtists: group(inRange, (e) => e.artist, (e) => e.artist, () => "Artiste").slice(0, 5),
    perDay: {},
  };
}

export function yearsWithData(events: PlayEvent[]): number[] {
  const years = new Set<number>();
  for (const e of events) years.add(new Date(e.t).getFullYear());
  return Array.from(years).sort((a, b) => b - a);
}

export function lastActiveDays(events: PlayEvent[], now: Date = new Date()): number {
  const todayKey = dayKeyOf(now);
  for (let i = 0; i < 3650; i++) {
    const d = new Date(todayKey);
    d.setDate(now.getDate() - i);
    const k = dayKeyOf(d);
    const has = events.some((e) => dayKeyOf(new Date(e.t)) === k);
    if (has) return i;
  }
  return -1;
}

export { MS_PER_DAY };
