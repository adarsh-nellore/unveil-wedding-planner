// Server-side personalized timeline template + deterministic status heuristic.
//
// Used by POST /api/milestones/seed-personalized.

import type { Vendor, Quote, BudgetCategory } from "@shared/schema";

export type Status = "not_started" | "in_progress" | "done";

export interface TaskTemplate {
  label: string;
  monthsBeforeWedding: number;
  categoryId?: string;             // gates inclusion to enabled categories
  doneSignal?: "budget" | "weddingDate";
}

// Category id → display name. Must match BUDGET_CATEGORY_DEFS in
// client/src/lib/budget-categories.ts. Names come from the AI-generated
// budget_categories rows and are matched case-insensitively.
const CATEGORY_NAME_BY_ID: Record<string, string> = {
  venue: "Venue",
  catering: "Catering",
  photography: "Photography",
  videography: "Videography",
  florals: "Florals & Decor",
  attire: "Attire",
  beauty: "Hair & Makeup",
  entertainment: "Entertainment",
  transportation: "Transportation",
  officiant: "Officiant",
  stationery: "Stationery",
  cake: "Cake & Desserts",
  rehearsal: "Rehearsal Dinner",
  lighting: "Lighting & AV",
  planner: "Wedding Planner",
  honeymoon: "Honeymoon",
  favors: "Favors",
  photobooth: "Photo Booth",
};

const CORE: TaskTemplate[] = [
  { label: "Set your total budget", monthsBeforeWedding: 12, doneSignal: "budget" },
  { label: "Choose your wedding date", monthsBeforeWedding: 12, doneSignal: "weddingDate" },
  { label: "Start your guest list", monthsBeforeWedding: 11 },
  { label: "Send save-the-dates", monthsBeforeWedding: 8 },
  { label: "Finalize guest list & send invitations", monthsBeforeWedding: 4 },
  { label: "Confirm all vendor details", monthsBeforeWedding: 2 },
  { label: "Create ceremony day-of timeline", monthsBeforeWedding: 2 },
  { label: "Pick up wedding rings", monthsBeforeWedding: 0 },
  { label: "Submit final headcount to caterer", monthsBeforeWedding: 0 },
  { label: "Deliver vendor final payments", monthsBeforeWedding: 0 },
];

const CATEGORY: Record<string, TaskTemplate[]> = {
  venue: [{ label: "Book your venue", monthsBeforeWedding: 12, categoryId: "venue" }],
  photography: [
    { label: "Get engagement photos taken", monthsBeforeWedding: 10, categoryId: "photography" },
    { label: "Book photographer", monthsBeforeWedding: 9, categoryId: "photography" },
  ],
  videography: [{ label: "Book videographer", monthsBeforeWedding: 9, categoryId: "videography" }],
  catering: [{ label: "Book caterer", monthsBeforeWedding: 9, categoryId: "catering" }],
  attire: [
    { label: "Shop for wedding attire", monthsBeforeWedding: 8, categoryId: "attire" },
    { label: "Final dress fitting", monthsBeforeWedding: 2, categoryId: "attire" },
  ],
  beauty: [{ label: "Book hair & makeup team", monthsBeforeWedding: 7, categoryId: "beauty" }],
  entertainment: [{ label: "Book entertainment (band or DJ)", monthsBeforeWedding: 5, categoryId: "entertainment" }],
  florals: [{ label: "Book florist & decor", monthsBeforeWedding: 4, categoryId: "florals" }],
  cake: [{ label: "Schedule cake tastings", monthsBeforeWedding: 4, categoryId: "cake" }],
  transportation: [{ label: "Book transportation", monthsBeforeWedding: 4, categoryId: "transportation" }],
  officiant: [{ label: "Confirm officiant & ceremony script", monthsBeforeWedding: 4, categoryId: "officiant" }],
  stationery: [{ label: "Order invitations & stationery", monthsBeforeWedding: 7, categoryId: "stationery" }],
  rehearsal: [{ label: "Plan rehearsal dinner", monthsBeforeWedding: 2, categoryId: "rehearsal" }],
  lighting: [{ label: "Confirm lighting & AV plan", monthsBeforeWedding: 2, categoryId: "lighting" }],
  planner: [{ label: "Onboard wedding planner", monthsBeforeWedding: 12, categoryId: "planner" }],
  honeymoon: [{ label: "Book honeymoon", monthsBeforeWedding: 9, categoryId: "honeymoon" }],
  favors: [{ label: "Order guest favors", monthsBeforeWedding: 2, categoryId: "favors" }],
  photobooth: [{ label: "Reserve photo booth", monthsBeforeWedding: 4, categoryId: "photobooth" }],
};

const DEFAULT_ENABLED_IDS = new Set(["venue", "catering", "photography", "florals", "attire"]);

export function enabledCategoryIdsFromBudget(rows: Pick<BudgetCategory, "name">[]): Set<string> {
  if (rows.length === 0) return new Set(DEFAULT_ENABLED_IDS);
  const ids = new Set<string>();
  for (const row of rows) {
    const norm = row.name.toLowerCase().trim();
    for (const [id, name] of Object.entries(CATEGORY_NAME_BY_ID)) {
      if (name.toLowerCase() === norm) ids.add(id);
    }
  }
  return ids.size > 0 ? ids : new Set(DEFAULT_ENABLED_IDS);
}

// Parses a user's free-form weddingDate (ISO, "May 2027", "Jun 14, 2027" …) into a Date.
// Returns null if nothing usable.
export function parseWeddingDate(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) return parsed;
  // Try "Month YYYY" via Date.parse fallback already handled. Last resort: ISO month "YYYY-MM".
  const ym = /^(\d{4})-(\d{1,2})$/.exec(trimmed);
  if (ym) return new Date(parseInt(ym[1], 10), parseInt(ym[2], 10) - 1, 1);
  return null;
}

function clampToYyyymm(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function monthsBefore(weddingDate: Date, n: number): Date {
  return new Date(weddingDate.getFullYear(), weddingDate.getMonth() - n, 1);
}

function currentMonthDate(today: Date): Date {
  return new Date(today.getFullYear(), today.getMonth(), 1);
}

export interface SeedInputs {
  weddingDateRaw: string | null | undefined;
  budgetCategories: Pick<BudgetCategory, "name">[];
  vendors: Pick<Vendor, "category">[];
  quotes: Pick<Quote, "category">[];
  hasBudget: boolean;     // true iff /api/budget or /api/budget/categories has any row
  today?: Date;
}

export interface SeededTask {
  label: string;
  timeframe: string;      // "YYYY-MM" or "unscheduled"
  status: Status;
  done: boolean;
  sortOrder: number;
}

// Builds the personalized seed list.
export function buildPersonalizedSeed(inputs: SeedInputs): SeededTask[] {
  const today = inputs.today ?? new Date();
  const wedding = parseWeddingDate(inputs.weddingDateRaw);
  const enabled = enabledCategoryIdsFromBudget(inputs.budgetCategories);

  // Build category presence sets from existing signals.
  const vendorCats = new Set(
    inputs.vendors.map((v) => v.category.toLowerCase().trim()).filter(Boolean),
  );
  const quoteCats = new Set(
    inputs.quotes.map((q) => (q.category || "").toLowerCase().trim()).filter(Boolean),
  );

  function categoryHasActivity(categoryId: string): boolean {
    const displayName = CATEGORY_NAME_BY_ID[categoryId]?.toLowerCase() ?? "";
    if (!displayName) return false;
    return vendorCats.has(displayName) || quoteCats.has(displayName);
  }

  const templates: TaskTemplate[] = [...CORE];
  for (const id of Array.from(enabled)) {
    const cat = CATEGORY[id];
    if (cat) templates.push(...cat);
  }

  const currentMonth = currentMonthDate(today);

  const seeded: SeededTask[] = templates.map((t, i) => {
    let timeframe = "unscheduled";
    if (wedding) {
      const target = monthsBefore(wedding, t.monthsBeforeWedding);
      // Clamp to current month so we never bucket into the past.
      const clamped = target < currentMonth ? currentMonth : target;
      timeframe = clampToYyyymm(clamped);
    }
    let status: Status = "not_started";
    if (t.doneSignal === "weddingDate" && wedding) status = "done";
    else if (t.doneSignal === "budget" && inputs.hasBudget) status = "done";
    else if (t.categoryId && categoryHasActivity(t.categoryId)) status = "in_progress";
    return {
      label: t.label,
      timeframe,
      status,
      done: status === "done",
      sortOrder: i,
    };
  });

  return seeded;
}
