/**
 * Shared currency catalog. The order matters — USD first as the default,
 * then the most common foreign currencies seen in user-uploaded quotes.
 * Keep tight (~10 options) to avoid overwhelming a small select.
 */
export const CURRENCY_OPTIONS = [
  { code: "USD", label: "USD ($)" },
  { code: "MXN", label: "MXN ($)" },
  { code: "EUR", label: "EUR (€)" },
  { code: "GBP", label: "GBP (£)" },
  { code: "INR", label: "INR (₹)" },
  { code: "CAD", label: "CAD ($)" },
  { code: "AUD", label: "AUD ($)" },
  { code: "JPY", label: "JPY (¥)" },
  { code: "BRL", label: "BRL (R$)" },
  { code: "AED", label: "AED (د.إ)" },
] as const;

export type CurrencyCode = (typeof CURRENCY_OPTIONS)[number]["code"];
export const DEFAULT_CURRENCY: CurrencyCode = "USD";

export function isKnownCurrency(code: string): code is CurrencyCode {
  return CURRENCY_OPTIONS.some((c) => c.code === code);
}
