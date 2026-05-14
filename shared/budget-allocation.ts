export type WeddingStyle = "intimate" | "standard" | "premium" | "luxury";

export const CATEGORY_BASE_WEIGHTS: Record<string, number> = {
  venue: 28,
  catering: 28,
  photography: 12,
  videography: 8,
  florals: 8,
  attire: 6,
  beauty: 3,
  entertainment: 8,
  transportation: 3,
  officiant: 2,
  stationery: 2,
  cake: 2,
  rehearsal: 4,
  lighting: 3,
  planner: 6,
  honeymoon: 10,
  favors: 2,
  photobooth: 2,
};

export const STYLE_BASE_BUDGET: Record<WeddingStyle, number> = {
  intimate: 20000,
  standard: 45000,
  premium: 75000,
  luxury: 150000,
};

export interface EnabledCategoryInput {
  id: string;
  name: string;
}

export interface AllocatedCategory {
  name: string;
  target: number;
  sortOrder: number;
}

export function inferTotalBudget(style: WeddingStyle): number {
  return STYLE_BASE_BUDGET[style];
}

export function allocateBudgetFallback(
  totalBudget: number,
  enabled: EnabledCategoryInput[],
): AllocatedCategory[] {
  if (enabled.length === 0) return [];
  const weighted = enabled.map((c) => ({
    ...c,
    w: CATEGORY_BASE_WEIGHTS[c.id] ?? 5,
  }));
  const totalW = weighted.reduce((s, c) => s + c.w, 0);
  return weighted.map((c, i) => ({
    name: c.name,
    target: Math.max(500, Math.round((totalBudget * c.w / totalW) / 500) * 500),
    sortOrder: i,
  }));
}
