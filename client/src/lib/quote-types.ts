import type { Quote } from "@shared/schema";

export interface HiddenFee {
  name: string;
  amount: number;
  severity: "warning" | "info";
}

export interface NormalizedQuote {
  id: string;
  vendorName: string;
  fileName: string;
  /** USD-converted totals (always). */
  originalTotal: number;
  adjustedTotal: number;
  /** Detected source currency (ISO 4217). "USD" when not foreign. */
  currency: string;
  /** 1 unit of source currency = X USD. Stored as string to preserve precision. */
  fxRate: string;
  /** Raw amounts in the original currency (for display alongside USD). */
  originalTotalSource: number;
  adjustedTotalSource: number;
  hiddenFees: HiddenFee[];
  category: string;
  summary: string;
  tips: string[];
  typicalBenchmark: string;
}

export function normalizeHiddenFees(raw: unknown): HiddenFee[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const o = item as Record<string, unknown>;
      const name = typeof o.name === "string" ? o.name : "Fee";
      const amount = typeof o.amount === "number" && !Number.isNaN(o.amount) ? o.amount : 0;
      const sev = o.severity === "info" ? "info" : "warning";
      return { name, amount, severity: sev } as HiddenFee;
    })
    .filter((x): x is HiddenFee => x !== null);
}

export type ServerQuote = Quote & { budgetItemId?: string | null };

/** Convert the server-side `quotes` row (hiddenFees stored as JSON text) into the client-side shape. */
export function serverQuoteToNormalized(q: ServerQuote): NormalizedQuote {
  let fees: HiddenFee[] = [];
  try {
    fees = normalizeHiddenFees(JSON.parse(q.hiddenFees || "[]"));
  } catch {
    fees = [];
  }
  return {
    id: q.id,
    vendorName: q.vendorName,
    fileName: q.fileName,
    originalTotal: q.originalTotal,
    adjustedTotal: q.adjustedTotal,
    currency: q.currency ?? "USD",
    fxRate: q.fxRate ?? "1",
    originalTotalSource: q.originalTotalSource ?? q.originalTotal,
    adjustedTotalSource: q.adjustedTotalSource ?? q.adjustedTotal,
    hiddenFees: fees,
    category: q.category,
    summary: q.summary,
    tips: q.tips ?? [],
    typicalBenchmark: q.typicalBenchmark,
  };
}
