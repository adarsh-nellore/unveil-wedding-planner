// Client-side helpers for the monthly Tasks timeline.

import { format, parse, isValid, addMonths } from "date-fns";

const UNSCHEDULED = "unscheduled" as const;
export const UNSCHEDULED_BUCKET = UNSCHEDULED;

// Forgiving parse for the free-form users.weddingDate.
// Accepts ISO (2027-05-15), "May 2027", "Jun 14, 2027", "2027-05".
export function parseWeddingDate(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;

  // YYYY-MM (no day) — Date constructor would treat this as UTC and may shift; handle explicitly.
  const ym = /^(\d{4})-(\d{1,2})$/.exec(s);
  if (ym) {
    const d = new Date(parseInt(ym[1], 10), parseInt(ym[2], 10) - 1, 1);
    return isValid(d) ? d : null;
  }

  // ISO or anything Date() handles directly.
  const direct = new Date(s);
  if (isValid(direct) && !isNaN(direct.getTime())) return direct;

  // "Month YYYY"
  for (const fmt of ["MMMM yyyy", "MMM yyyy", "MMMM d, yyyy", "MMM d, yyyy"]) {
    const p = parse(s, fmt, new Date());
    if (isValid(p)) return p;
  }
  return null;
}

export function toYyyyMm(d: Date): string {
  return format(d, "yyyy-MM");
}

export function formatBucket(yyyymm: string): string {
  if (yyyymm === UNSCHEDULED) return "Unscheduled";
  const m = /^(\d{4})-(\d{2})$/.exec(yyyymm);
  if (!m) return yyyymm;
  const d = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, 1);
  return format(d, "LLLL yyyy");
}

// Inclusive list of YYYY-MM strings between today and the wedding month.
export function monthBuckets(today: Date, weddingDate: Date): string[] {
  const start = new Date(today.getFullYear(), today.getMonth(), 1);
  const end = new Date(weddingDate.getFullYear(), weddingDate.getMonth(), 1);
  if (end < start) return [toYyyyMm(start)];
  const out: string[] = [];
  let cursor = start;
  while (cursor <= end) {
    out.push(toYyyyMm(cursor));
    cursor = addMonths(cursor, 1);
  }
  return out;
}

const LEGACY_OFFSETS: Record<string, number> = {
  "12+ months": 12,
  "6-12 months": 9,
  "3-6 months": 4,
  "1-3 months": 2,
  "Week of": 0,
};

export function isLegacyTimeframe(raw: string): boolean {
  return raw in LEGACY_OFFSETS;
}

// Maps a legacy relative timeframe to a YYYY-MM relative to the wedding date.
// Returns null if the input is already a YYYY-MM or unrecognised.
export function coerceLegacyTimeframe(raw: string, weddingDate: Date, today: Date): string | null {
  if (!isLegacyTimeframe(raw)) return null;
  const offset = LEGACY_OFFSETS[raw];
  const target = new Date(weddingDate.getFullYear(), weddingDate.getMonth() - offset, 1);
  const earliest = new Date(today.getFullYear(), today.getMonth(), 1);
  const clamped = target < earliest ? earliest : target;
  return toYyyyMm(clamped);
}
