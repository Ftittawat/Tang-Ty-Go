// Date voting (client + server): members mark when they're free, and we look for days that fit most people.

/** Inclusive days, "YYYY-MM-DD". */
export type DateRange = { start: string; end: string };
/** The rough period being voted on: whole months ("YYYY-MM"), and how long the trip should be. */
export type VotePeriod = { from: string; to: string; days: number };

export const VOTE_MONTHS_MAX = 12;
export const VOTE_DAYS_MAX = 30;
export const VOTE_RANGES_MAX = 50;

const DAY = 86_400_000;

/** "YYYY-MM-DD" → days since 1970 (NaN unless it's a real date), so ranges are plain numbers. */
export function dayNo(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return NaN;
  const n = Date.parse(`${iso}T00:00:00Z`) / DAY;
  return dayISO(n) === iso ? n : NaN;
}
export const dayISO = (n: number) => (Number.isFinite(n) ? new Date(n * DAY).toISOString().slice(0, 10) : "");

/** "2026-11" + 3 → "2027-02" */
export function addMonths(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

export function monthsBetween(from: string, to: string) {
  const [a, b] = [from, to].map((s) => s.split("-").map(Number));
  return (b[0] - a[0]) * 12 + b[1] - a[1];
}

/** First and last day of the period, as day numbers. */
export const periodDays = (p: VotePeriod) => ({ first: dayNo(`${p.from}-01`), last: dayNo(`${addMonths(p.to, 1)}-01`) - 1 });

export const isMonth = (v: string) => /^20\d{2}-(0[1-9]|1[0-2])$/.test(v);

export function periodError(p: VotePeriod) {
  if (!isMonth(p.from) || !isMonth(p.to)) return "เลือกเดือนเริ่มและเดือนสิ้นสุดด้วยนะ";
  const n = monthsBetween(p.from, p.to);
  if (n < 0) return "เดือนสิ้นสุดต้องไม่ก่อนเดือนเริ่ม";
  if (n >= VOTE_MONTHS_MAX) return `เลือกช่วงได้ไม่เกิน ${VOTE_MONTHS_MAX} เดือน`;
  if (!Number.isInteger(p.days) || p.days < 1 || p.days > VOTE_DAYS_MAX) return `จำนวนวันต้องอยู่ระหว่าง 1–${VOTE_DAYS_MAX}`;
  return null;
}

/** Sorted, with overlapping and back-to-back ranges joined. */
export function mergeRanges(ranges: DateRange[]): DateRange[] {
  const out: { a: number; b: number }[] = [];
  for (const { a, b } of ranges.map((r) => ({ a: dayNo(r.start), b: dayNo(r.end) })).sort((x, y) => x.a - y.a)) {
    const prev = out.at(-1);
    if (prev && a <= prev.b + 1) prev.b = Math.max(prev.b, b);
    else out.push({ a, b });
  }
  return out.map(({ a, b }) => ({ start: dayISO(a), end: dayISO(b) }));
}

export type Votes = Record<number, DateRange[]>; // by member id

/** Who is free on each day from `first` to `last`. */
function freeByDay(votes: Votes, memberIds: number[], first: number, last: number) {
  const days: number[][] = Array.from({ length: Math.max(0, last - first + 1) }, () => []);
  for (const id of memberIds) {
    for (const r of votes[id] ?? []) {
      for (let d = Math.max(first, dayNo(r.start)); d <= Math.min(last, dayNo(r.end)); d++) days[d - first].push(id);
    }
  }
  return days;
}

/** Runs of days with the same number of people free (days with nobody are skipped), for the summary row. */
export function overlapRuns(votes: Votes, memberIds: number[], first: number, last: number) {
  const runs: { a: number; b: number; count: number }[] = [];
  freeByDay(votes, memberIds, first, last).forEach((ids, i) => {
    const prev = runs.at(-1);
    if (ids.length === 0) return;
    if (prev && prev.b === first + i - 1 && prev.count === ids.length) prev.b++;
    else runs.push({ a: first + i, b: first + i, count: ids.length });
  });
  return runs;
}

export type Suggestion = DateRange & { memberIds: number[] };

/**
 * Stretches of at least `days` days that the same people can make from beginning to end:
 * most people first, then the longest, then the soonest.
 */
export function suggestDates(votes: Votes, memberIds: number[], first: number, last: number, days: number, max = 3): Suggestion[] {
  const free = freeByDay(votes, memberIds, first, last);
  const found = new Map<string, { a: number; b: number; ids: number[] }>();
  for (let i = 0; i + days <= free.length; i++) {
    const ids = free[i].filter((id) => free.slice(i + 1, i + days).every((d) => d.includes(id)));
    if (ids.length === 0) continue;
    // Widen to everything these people share, so overlapping windows end up as one stretch.
    const allFree = (d?: number[]) => !!d && ids.every((id) => d.includes(id));
    let a = i;
    let b = i + days - 1;
    while (allFree(free[a - 1])) a--;
    while (allFree(free[b + 1])) b++;
    found.set(`${a}-${b}-${ids.join()}`, { a: first + a, b: first + b, ids });
  }
  return [...found.values()]
    .sort((x, y) => y.ids.length - x.ids.length || y.b - y.a - (x.b - x.a) || x.a - y.a)
    .slice(0, max)
    .map((f) => ({ start: dayISO(f.a), end: dayISO(f.b), memberIds: f.ids }));
}
