import { apiRequest } from "@/lib/queryClient";
import {
  type HiddenFee,
  type NormalizedQuote,
  normalizeHiddenFees,
} from "@/lib/quote-types";

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function parseTipsFromResponse(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is string => typeof x === "string")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Shared entry point for every quote upload (Quote Analysis page, dashboard
 * VendorPanel, dashboard category upload). Builds the multipart-ish payload
 * (text + optional base64 file), POSTs to /api/ai/analyze-quote, and returns
 * a NormalizedQuote with USD-converted totals + source-currency context.
 */
export async function analyzeQuoteWithAI(
  quoteText: string,
  vendorName: string,
  category: string,
  file?: File | null,
  currencyHint: string = "USD",
): Promise<NormalizedQuote> {
  let fileData: { base64: string; mimeType: string; fileName: string } | undefined;
  if (file) {
    fileData = {
      base64: await fileToBase64(file),
      mimeType: file.type || "application/octet-stream",
      fileName: file.name,
    };
  }

  const response = await apiRequest("POST", "/api/ai/analyze-quote", {
    quoteText,
    vendorName,
    category,
    fileData,
    currencyHint,
  });

  const data = await response.json() as {
    vendorName?: string;
    currency?: string;
    fxRate?: string;
    originalTotal?: number;
    adjustedTotal?: number;
    originalTotalSource?: number;
    adjustedTotalSource?: number;
    hiddenFees?: HiddenFee[];
    summary?: string;
    tips?: unknown;
    typicalBenchmark?: string;
  };

  const num = (v: unknown, fallback = 0) =>
    typeof v === "number" && Number.isFinite(v) ? v : fallback;

  const originalTotal = num(data.originalTotal);
  const adjustedTotal = num(data.adjustedTotal, originalTotal);

  // Prefer the AI-extracted vendor name when the caller hasn't typed one.
  const aiVendor = typeof data.vendorName === "string" ? data.vendorName.trim() : "";
  const callerVendor = (vendorName || "").trim();
  const resolvedVendor = callerVendor && !/^unknown vendor$/i.test(callerVendor)
    ? callerVendor
    : (aiVendor || callerVendor || "Unknown Vendor");

  return {
    id: Math.random().toString(36).slice(2),
    vendorName: resolvedVendor,
    fileName: file?.name ?? (quoteText ? "Pasted quote" : "Unknown"),
    originalTotal,
    adjustedTotal,
    currency: typeof data.currency === "string" && data.currency.length === 3 ? data.currency.toUpperCase() : "USD",
    fxRate: typeof data.fxRate === "string" ? data.fxRate : "1",
    originalTotalSource: num(data.originalTotalSource, originalTotal),
    adjustedTotalSource: num(data.adjustedTotalSource, adjustedTotal),
    hiddenFees: normalizeHiddenFees(data.hiddenFees),
    category,
    summary: typeof data.summary === "string" ? data.summary : "",
    tips: parseTipsFromResponse(data.tips),
    typicalBenchmark: typeof data.typicalBenchmark === "string" ? data.typicalBenchmark : "",
  };
}

/** Tiny helper for currency-aware display. */
export function formatSourceCurrency(amount: number, currency: string): string {
  if (currency === "USD") return `$${amount.toLocaleString()}`;
  // Render as e.g. "MXN 400,000". Avoid Intl.NumberFormat-with-currency since
  // we don't want symbol-based confusion ($ vs MX$).
  return `${currency} ${amount.toLocaleString()}`;
}
