import { useState, useRef, useEffect, useMemo } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { analyzeQuoteWithAI } from "@/lib/analyze-quote";
import { CURRENCY_OPTIONS } from "@/lib/currencies";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { QuoteAnalysisPanel } from "@/components/QuoteAnalysisPanel";
import {
  type HiddenFee,
  type NormalizedQuote,
  type ServerQuote,
  serverQuoteToNormalized,
  normalizeHiddenFees as sharedNormalizeHiddenFees,
} from "@/lib/quote-types";
import {
  UploadCloud, CheckCircle2, AlertTriangle, X,
  ChevronDown, ChevronUp, Copy, FileText, Plus, GitCompare, Library, ArrowRight,
} from "lucide-react";

interface QuoteEntry {
  entryId: string;
  vendorName: string;
  category: string;
  file: File | null;
  quoteText: string;
  quotedAmount: string;
  /** User-specified source currency for this quote. Defaults to USD. */
  currencyHint: string;
  status: "empty" | "ready" | "analyzing" | "done";
  result: NormalizedQuote | null;
  analyzeError: string | null;
}

type EmailTemplateType =
  | "initial-inquiry"
  | "follow-up-no-response"
  | "follow-up-after-quote"
  | "booking-confirmation"
  | "clarification"
  | "negotiation";

const TEMPLATE_LABELS: Record<EmailTemplateType, string> = {
  "initial-inquiry": "Initial Inquiry",
  "follow-up-no-response": "Follow-Up (No Response)",
  "follow-up-after-quote": "Follow-Up After Quote",
  "booking-confirmation": "Booking Confirmation",
  clarification: "Request Clarification",
  negotiation: "Negotiate Price",
};

const VENDOR_CATEGORIES = [
  "Venue", "Catering", "Photography", "Videography",
  "Florals & Decor", "Attire", "Hair & Makeup", "Entertainment",
  "Transportation", "Officiant", "Cake & Desserts", "Other",
];

// ─── AI helpers ───────────────────────────────────────────────────────────────
// analyzeQuoteWithAI lives in client/src/lib/analyze-quote.ts — single source
// of truth shared with the dashboard's upload paths.

interface QuoteComparePayload {
  vendorName: string;
  category: string;
  originalTotal: number;
  adjustedTotal: number;
  hiddenFees: HiddenFee[];
  summary: string;
  tips: string[];
  typicalBenchmark: string;
}

interface QuoteComparisonInsights {
  overview: string;
  differences: string[];
  valueTake: string;
  finePrintWatchouts: string[];
  questionsToAsk: string[];
}

function quoteResultToComparePayload(q: NormalizedQuote): QuoteComparePayload {
  return {
    vendorName: q.vendorName,
    category: q.category,
    originalTotal: q.originalTotal,
    adjustedTotal: q.adjustedTotal,
    hiddenFees: q.hiddenFees,
    summary: q.summary,
    tips: q.tips,
    typicalBenchmark: q.typicalBenchmark,
  };
}

function normalizeInsightsStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is string => typeof x === "string")
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseCompareInsights(raw: unknown): QuoteComparisonInsights {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid comparison payload");
  }
  const d = raw as Record<string, unknown>;
  return {
    overview: typeof d.overview === "string" ? d.overview : "",
    differences: normalizeInsightsStringArray(d.differences),
    valueTake: typeof d.valueTake === "string" ? d.valueTake : "",
    finePrintWatchouts: normalizeInsightsStringArray(d.finePrintWatchouts),
    questionsToAsk: normalizeInsightsStringArray(d.questionsToAsk),
  };
}

async function compareQuotesWithAI(a: QuoteComparePayload, b: QuoteComparePayload): Promise<QuoteComparisonInsights> {
  const response = await fetch("/api/ai/compare-quotes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ quoteA: a, quoteB: b }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({ message: "Comparison failed" }));
    throw new Error((err as { message?: string }).message || "Comparison failed");
  }
  const json = await response.json();
  return parseCompareInsights(json);
}

function ComparisonSummary({
  qa,
  qb,
  insights,
  onSave,
  saved,
  saving,
}: {
  qa: NormalizedQuote;
  qb: NormalizedQuote;
  insights: QuoteComparisonInsights;
  onSave: () => void;
  saved: boolean;
  saving: boolean;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const winner = qa.adjustedTotal <= qb.adjustedTotal ? qa : qb;
  const diff = Math.abs(qa.adjustedTotal - qb.adjustedTotal);
  const hasExtras =
    insights.differences.length > 0 ||
    insights.valueTake.trim().length > 0 ||
    insights.finePrintWatchouts.length > 0 ||
    insights.questionsToAsk.length > 0;

  const rows: { label: string; a: string; b: string }[] = [
    { label: "Vendor", a: qa.vendorName, b: qb.vendorName },
    { label: "Quoted total", a: `$${qa.originalTotal.toLocaleString()}`, b: `$${qb.originalTotal.toLocaleString()}` },
    { label: "True all-in", a: `$${qa.adjustedTotal.toLocaleString()}`, b: `$${qb.adjustedTotal.toLocaleString()}` },
    { label: "Hidden fees", a: String(qa.hiddenFees.length), b: String(qb.hiddenFees.length) },
  ];

  return (
    <div className="space-y-4 text-sm max-h-[70vh] overflow-y-auto pr-1">
      <div className="rounded-xl border border-primary/30 bg-primary/[0.04] px-4 py-3">
        <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Best all-in value</p>
        <p className="text-lg font-serif font-bold text-foreground mt-0.5">
          {winner.vendorName} — ${winner.adjustedTotal.toLocaleString()}
          {diff > 0 && <span className="text-xs font-normal text-muted-foreground ml-2">${diff.toLocaleString()} cheaper</span>}
        </p>
      </div>

      <div className="rounded-xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-muted-foreground text-[10px] uppercase tracking-widest">
            <tr>
              <th className="text-left font-bold px-4 py-2"></th>
              <th className="text-left font-bold px-4 py-2">{qa.vendorName}</th>
              <th className="text-left font-bold px-4 py-2">{qb.vendorName}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.label} className={i % 2 === 0 ? "" : "bg-muted/20"}>
                <td className="px-4 py-2 text-muted-foreground">{r.label}</td>
                <td className="px-4 py-2 text-foreground">{r.a}</td>
                <td className="px-4 py-2 text-foreground">{r.b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {insights.overview.trim() && (
        <p className="text-sm text-foreground leading-relaxed">{insights.overview}</p>
      )}

      {hasExtras && (
        <div className="rounded-xl border border-border overflow-hidden">
          <button
            type="button"
            onClick={() => setDetailsOpen((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-muted/30 transition-colors"
          >
            <span className="text-xs font-medium text-muted-foreground">Show full breakdown</span>
            {detailsOpen ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
          </button>
          {detailsOpen && (
            <div className="px-4 pb-4 pt-2 border-t border-border space-y-4 animate-in fade-in slide-in-from-top-1 duration-150">
              {insights.differences.length > 0 && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5">Key differences</p>
                  <ul className="list-disc pl-5 space-y-1 text-foreground">
                    {insights.differences.map((t, i) => <li key={i}>{t}</li>)}
                  </ul>
                </div>
              )}
              {insights.valueTake.trim() && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5">Value & trade-offs</p>
                  <p className="text-foreground leading-relaxed">{insights.valueTake}</p>
                </div>
              )}
              {insights.finePrintWatchouts.length > 0 && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-amber-700 mb-1.5">Fine print watchouts</p>
                  <ul className="list-disc pl-5 space-y-1 text-foreground">
                    {insights.finePrintWatchouts.map((t, i) => <li key={i}>{t}</li>)}
                  </ul>
                </div>
              )}
              {insights.questionsToAsk.length > 0 && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5">Questions to ask</p>
                  <ul className="list-disc pl-5 space-y-1 text-foreground">
                    {insights.questionsToAsk.map((t, i) => <li key={i}>{t}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-1 border-t border-border">
        <Button
          type="button"
          size="sm"
          variant={saved ? "outline" : "default"}
          className="rounded-full gap-1.5"
          disabled={saved || saving}
          onClick={onSave}
        >
          {saved ? (
            <><CheckCircle2 className="w-3.5 h-3.5" /> Saved to library</>
          ) : saving ? (
            <>
              <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin inline-block align-middle" />
              Saving…
            </>
          ) : (
            <><Plus className="w-3.5 h-3.5" /> Save comparison</>
          )}
        </Button>
      </div>
    </div>
  );
}

// ─── Email template generators ────────────────────────────────────────────────

function generateInitialInquiryEmail(
  vendorName: string,
  category: string,
  date: string,
  guestCount: string
): string {
  return `Subject: Wedding ${category} Inquiry – [Your Names], ${date || "[Wedding Date]"}

Dear ${vendorName || "[Vendor Name]"} Team,

My partner and I are planning our wedding${date ? ` on ${date}` : ""} and are looking for an exceptional ${category.toLowerCase()} vendor. We came across your work and were genuinely impressed.

Here are a few details about our celebration:
  - Date: ${date || "[Wedding Date]"}
  - Guest Count: ${guestCount || "[Estimated Guests]"}
  - Location: [Wedding Venue / City]
  - Style: [Your Wedding Style]
  - Budget Range: [$X,XXX – $X,XXX] for this category

We'd love to learn more about your packages, availability for our date, and what makes your approach unique.

Could you share your pricing guide or set up a brief call this week?

We appreciate your time and look forward to hearing from you.

Warm regards,
[Your Names]
[Phone / Email]`;
}

function generateFollowUpNoResponseEmail(vendorName: string, category: string): string {
  return `Subject: Following Up – Wedding ${category} Inquiry

Dear ${vendorName || "[Vendor Name]"} Team,

I hope this message finds you well! I reached out about a week ago regarding our upcoming wedding and wanted to follow up in case my previous message got lost.

We're still very interested in working with you for our ${category.toLowerCase()} needs and would love to hear back at your earliest convenience.

Could you let us know if our date is available and whether you'd like to connect for a quick call?

Thank you so much — we really admire your work!

Warm regards,
[Your Names]`;
}

function generateFollowUpAfterQuoteEmail(vendorName: string, category: string): string {
  return `Subject: Questions About Your Proposal – [Your Names]

Dear ${vendorName || "[Vendor Name]"} Team,

Thank you so much for sending over your proposal — we've reviewed it carefully and have a few questions before we're ready to move forward.

1. Package Inclusions: Could you clarify exactly what's included in the quoted price? We want to make sure we're not missing any add-ons or required extras.
2. Payment Schedule: What does your typical payment timeline look like?
3. Overtime / Additional Hours: Is there an option to extend coverage, and what is the hourly rate?
4. Cancellation Policy: What happens if we need to adjust our plans?
5. Substitutions: Will you personally be our ${category.toLowerCase()} vendor on the day, or might a colleague step in?

We're genuinely excited about the possibility of working with you and hope to finalize things soon.

Warm regards,
[Your Names]`;
}

function generateBookingConfirmationEmail(vendorName: string, category: string): string {
  return `Subject: Booking Confirmation – [Your Names] Wedding

Dear ${vendorName || "[Vendor Name]"} Team,

We're thrilled to officially confirm our booking with you for our wedding ${category.toLowerCase()}!

Here are the agreed details:
  - Event Date: [Wedding Date]
  - Package: [Package Name]
  - Agreed Total: $[Amount]
  - Deposit Paid: $[Deposit Amount] on [Date]
  - Remaining Balance Due: $[Balance] by [Due Date]

Please let us know the next steps — we'd love to schedule a planning call and begin sharing our vision with you.

We're so excited to work together and can't wait to create something truly special.

Warm regards,
[Your Names]`;
}

function generateClarificationEmail(q: NormalizedQuote): string {
  const feeLines = q.hiddenFees
    .map((f) => `  - ${f.name}: +$${f.amount.toLocaleString()}`)
    .join("\n");
  return `Subject: Clarification Request – Proposal for [Our Wedding Date]

Dear ${q.vendorName} Team,

Thank you for sending over your proposal. We've reviewed it carefully and have a few questions before moving forward.

Our analysis shows the quoted total of $${q.originalTotal.toLocaleString()} does not appear to include the following fees, bringing the estimated all-in cost to $${q.adjustedTotal.toLocaleString()}:

${feeLines}

Could you confirm or clarify each of these items? We want to make sure we're comparing vendors on an apples-to-apples basis.

We're genuinely excited about the possibility of working together and appreciate your transparency.

Warm regards,
[Your Names]`;
}

function generateNegotiationEmail(q: NormalizedQuote): string {
  const gap = q.adjustedTotal - q.originalTotal;
  return `Subject: Follow-Up on Proposal – [Our Wedding Date]

Dear ${q.vendorName} Team,

Thank you for your detailed proposal — we love what you do and are very interested in working with you.

After a careful review, we noticed that the all-in cost comes to approximately $${q.adjustedTotal.toLocaleString()} once fees and taxes are applied, which is $${gap.toLocaleString()} above the quoted figure of $${q.originalTotal.toLocaleString()}. This puts us slightly over our budget for this category.

We'd love to explore whether there's any flexibility — whether through a package adjustment, a reduced administrative fee, or another creative approach that works for both sides.

We're prepared to move forward quickly if we can find common ground. Would you be open to a brief call this week?

Warm regards,
[Your Names]`;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function emailTemplateDescription(t: EmailTemplateType): string {
  switch (t) {
    case "initial-inquiry":
      return "First contact with a new vendor — introduces your event and asks for availability and pricing.";
    case "follow-up-no-response":
      return "Polite follow-up to send 7-10 days after your initial inquiry with no reply.";
    case "follow-up-after-quote":
      return "Sent after receiving a quote — asks clarifying questions before making a decision.";
    case "booking-confirmation":
      return "Confirms your booking and outlines the agreed terms and next steps.";
    case "clarification":
      return "Asks the vendor to explain fees and charges not included in their quoted total.";
    case "negotiation":
      return "Friendly negotiation email when the all-in cost exceeds your budget.";
  }
}

function buildEmailTextsFromQuote(
  quote: NormalizedQuote,
  weddingDate: string,
  guestCount: string,
): Record<EmailTemplateType, string> {
  const cat = quote.category || "Venue";
  const vendorName = quote.vendorName;
  return {
    "initial-inquiry": generateInitialInquiryEmail(vendorName, cat, weddingDate, guestCount),
    "follow-up-no-response": generateFollowUpNoResponseEmail(vendorName, cat),
    "follow-up-after-quote": generateFollowUpAfterQuoteEmail(vendorName, cat),
    "booking-confirmation": generateBookingConfirmationEmail(vendorName, cat),
    clarification: generateClarificationEmail(quote),
    negotiation: generateNegotiationEmail(quote),
  };
}

/** Draft template source before analysis (sample fee lines matching prior outreach stubs). */
function stubNormalizedQuoteForEmails(vendorName: string, category: string): NormalizedQuote {
  return {
    id: "stub-draft",
    vendorName: vendorName.trim() || "[Vendor Name]",
    fileName: "",
    category,
    originalTotal: 25000,
    adjustedTotal: 32000,
    currency: "USD",
    fxRate: "1",
    originalTotalSource: 25000,
    adjustedTotalSource: 32000,
    hiddenFees: [
      { name: "22% Administrative Fee", amount: 5500, severity: "warning" },
      { name: "Local Tax (8.875%)", amount: 2219, severity: "warning" },
    ],
    summary: "",
    tips: [],
    typicalBenchmark: "",
  };
}

function PerQuoteEmailTemplates({
  quote,
  usesPlaceholderTotals,
  suppressHeader,
  className,
}: {
  quote: NormalizedQuote;
  usesPlaceholderTotals: boolean;
  suppressHeader?: boolean;
  className?: string;
}) {
  // Post-analysis flow defaults to "clarification" (richest analysis-aware
  // draft); pre-analysis flow keeps "follow-up-after-quote" so the placeholder
  // copy still reads naturally.
  const hasAnalysis = !usesPlaceholderTotals;
  const [activeTemplate, setActiveTemplate] = useState<EmailTemplateType>(
    hasAnalysis ? "clarification" : "follow-up-after-quote",
  );
  const [weddingDate, setWeddingDate] = useState("");
  const [guestCount, setGuestCount] = useState("");
  // Static-generator output (used as fallback + pre-analysis source of truth).
  const [emailTexts, setEmailTexts] = useState<Record<EmailTemplateType, string>>(() =>
    buildEmailTextsFromQuote(quote, "", ""),
  );
  // AI-drafted overrides, keyed by templateType, only relevant when hasAnalysis.
  const [aiDrafts, setAiDrafts] = useState<Partial<Record<EmailTemplateType, string>>>({});
  const [draftLoading, setDraftLoading] = useState<EmailTemplateType | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setEmailTexts(buildEmailTextsFromQuote(quote, weddingDate, guestCount));
  }, [quote, weddingDate, guestCount]);

  // Reset cached AI drafts when the underlying analysis changes (new vendor,
  // re-run, etc.).
  useEffect(() => {
    setAiDrafts({});
  }, [quote.vendorName, quote.adjustedTotal, quote.originalTotal, quote.hiddenFees.length]);

  // Fetch an AI draft for the active template when there's an analysis to draw
  // from. Cached per templateType.
  useEffect(() => {
    if (!hasAnalysis) return;
    if (aiDrafts[activeTemplate] !== undefined) return;
    if (draftLoading === activeTemplate) return;
    let cancelled = false;
    (async () => {
      setDraftLoading(activeTemplate);
      try {
        const res = await apiRequest("POST", "/api/ai/draft-email", {
          quote: {
            vendorName: quote.vendorName,
            category: quote.category,
            currency: quote.currency,
            fxRate: quote.fxRate,
            originalTotal: quote.originalTotal,
            adjustedTotal: quote.adjustedTotal,
            originalTotalSource: quote.originalTotalSource,
            adjustedTotalSource: quote.adjustedTotalSource,
            hiddenFees: quote.hiddenFees,
            summary: quote.summary,
            tips: quote.tips,
            typicalBenchmark: quote.typicalBenchmark,
          },
          templateType: activeTemplate,
          weddingDate: weddingDate || undefined,
          guestCount: guestCount || undefined,
        });
        const data = await res.json() as { subject?: string; body?: string };
        const subject = (data.subject || "").trim();
        const body = (data.body || "").trim();
        if (!subject && !body) throw new Error("Empty draft");
        const combined = subject ? `Subject: ${subject}\n\n${body}` : body;
        if (!cancelled) setAiDrafts((prev) => ({ ...prev, [activeTemplate]: combined }));
      } catch {
        // Silent fallback — UI keeps showing the static draft.
      } finally {
        if (!cancelled) setDraftLoading((cur) => (cur === activeTemplate ? null : cur));
      }
    })();
    return () => { cancelled = true; };
  }, [hasAnalysis, activeTemplate, quote, weddingDate, guestCount]); // eslint-disable-line react-hooks/exhaustive-deps

  const currentText = aiDrafts[activeTemplate] ?? emailTexts[activeTemplate];
  const setCurrentText = (val: string) => {
    if (hasAnalysis) {
      setAiDrafts((prev) => ({ ...prev, [activeTemplate]: val }));
    } else {
      setEmailTexts((prev) => ({ ...prev, [activeTemplate]: val }));
    }
  };
  const isDrafting = draftLoading === activeTemplate;

  const handleCopy = () => {
    navigator.clipboard.writeText(currentText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className={`rounded-xl border border-border bg-card p-5 space-y-4 ${suppressHeader ? "" : "mt-6"} ${className ?? ""}`}
    >
      {suppressHeader ? null : (
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary shrink-0" />
          <h3 className="font-serif font-bold text-primary">Email templates</h3>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Generated for{" "}
        <span className="font-medium text-foreground">{quote.vendorName}</span> ({quote.category}).
        {usesPlaceholderTotals
          ? " Clarification / negotiation drafts use placeholder dollar amounts until you run Analyze Quote for this vendor."
          : " Amounts reflect the analyzed totals for this vendor. Edit before sending."}
      </p>

      {activeTemplate === "initial-inquiry" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Wedding date</Label>
            <Input
              placeholder="e.g. June 14, 2027"
              value={weddingDate}
              onChange={(e) => setWeddingDate(e.target.value)}
              className="h-9 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Guest count</Label>
            <Input
              placeholder="e.g. 120"
              value={guestCount}
              onChange={(e) => setGuestCount(e.target.value)}
              className="h-9 text-sm"
            />
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground uppercase tracking-wider">Template</Label>
        <select
          value={activeTemplate}
          onChange={(e) => setActiveTemplate(e.target.value as EmailTemplateType)}
          className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {(Object.keys(TEMPLATE_LABELS) as EmailTemplateType[]).map((key) => (
            <option key={key} value={key}>{TEMPLATE_LABELS[key]}</option>
          ))}
        </select>
      </div>

      <div className="text-xs text-muted-foreground bg-muted/40 rounded-lg px-3 py-2 border border-border">
        {emailTemplateDescription(activeTemplate)}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-sm flex items-center gap-2">
            Email draft
            {isDrafting && (
              <span className="inline-flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
                <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Drafting from analysis…
              </span>
            )}
          </Label>
          <Button size="sm" variant="outline" className="gap-2 rounded-full text-xs" onClick={handleCopy}>
            {copied ? (
              <><CheckCircle2 className="w-3.5 h-3.5" /> Copied!</>
            ) : (
              <><Copy className="w-3.5 h-3.5" /> Copy</>
            )}
          </Button>
        </div>
        <Textarea
          className="min-h-[220px] text-sm font-mono resize-none"
          value={currentText}
          onChange={(e) => setCurrentText(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          Fields in [brackets] need to be personalized before you send.
        </p>
      </div>
    </div>
  );
}

function computeEntryReady(_vendorName: string, quoteText: string, file: File | null, quotedAmount = ""): boolean {
  // Either a file, pasted text, or a typed dollar amount is enough — vendor name is optional.
  return quoteText.trim().length > 0 || file !== null || quotedAmount.trim().length > 0;
}

function entryStatusAfterInputChange(
  vendorName: string,
  quoteText: string,
  file: File | null,
  current: QuoteEntry["status"],
): QuoteEntry["status"] {
  if (current === "done" || current === "analyzing") return current;
  return computeEntryReady(vendorName, quoteText, file) ? "ready" : "empty";
}

const ENTRY_BORDER: Record<QuoteEntry["status"], string> = {
  empty: "border-border",
  ready: "border-primary/40 bg-primary/[0.02]",
  analyzing: "border-accent/60 bg-accent/5",
  done: "border-green-400/50 bg-green-50/30",
};

function QuoteEntryCard({
  entry,
  index,
  canRemove,
  isSaved,
  saving,
  compareIncluded,
  compareCheckboxDisabled,
  compareHelperSentence,
  compareReady,
  compareHelperOverall,
  compareLoading,
  onCompare,
  onChange,
  onRemove,
  onAnalyze,
  onClearAnalysis,
  onSave,
  onCompareIncludedChange,
}: {
  entry: QuoteEntry;
  index: number;
  canRemove: boolean;
  isSaved: boolean;
  saving: boolean;
  compareIncluded: boolean;
  compareCheckboxDisabled: boolean;
  compareHelperSentence: string;
  compareReady: boolean;
  compareHelperOverall: string;
  compareLoading: boolean;
  onCompare: () => void;
  onChange: (updates: Partial<QuoteEntry>) => void;
  onRemove: () => void;
  onAnalyze: () => void;
  onClearAnalysis: () => void;
  onSave: () => void;
  onCompareIncludedChange: (checked: boolean) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const disabled = entry.status === "analyzing" || entry.status === "done";
  const ready = computeEntryReady(entry.vendorName, entry.quoteText, entry.file, entry.quotedAmount);
  const analyzed = entry.status === "done" && entry.result;
  const [manualOpen, setManualOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const headerLabel = entry.vendorName.trim() || `Quote ${index + 1}`;

  return (
    <Card className={`border-2 overflow-hidden relative transition-all ${ENTRY_BORDER[entry.status]}`}>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3 space-y-0 border-b border-border bg-muted/30">
        <CardTitle className="text-base font-serif">{headerLabel}</CardTitle>
        <div className="flex items-center gap-2">
          {entry.status === "analyzing" && (
            <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          )}
          {entry.status === "done" && <CheckCircle2 className="w-4 h-4 text-green-600" />}
          {canRemove && (
            <Button type="button" variant="ghost" size="sm" className="h-8 text-muted-foreground" onClick={onRemove}>
              Remove
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-4 md:p-6 space-y-4 relative">
        {/* Currency picker — defaults to USD; the AI uses this as a source-currency hint. */}
        {entry.status !== "done" && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Quote currency</span>
            <select
              value={entry.currencyHint || "USD"}
              onChange={(e) => onChange({ currencyHint: e.target.value })}
              disabled={disabled}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
            >
              {CURRENCY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>{c.label}</option>
              ))}
            </select>
          </div>
        )}
        {entry.status === "analyzing" && (
          <div className="absolute inset-0 bg-background/60 backdrop-blur-sm z-10 flex flex-col items-center justify-center gap-3 rounded-b-xl">
            <div className="w-10 h-10 border-4 border-accent border-t-primary rounded-full animate-spin" />
            <div className="text-center px-4">
              <div className="text-sm font-bold font-serif text-primary">Analyzing proposal...</div>
              <p className="text-xs text-muted-foreground mt-1">Extracting line items, spotting hidden fees...</p>
            </div>
          </div>
        )}

        {/* Upload zone + file-input + manual-entry expander are only useful
            on cards that haven't been analyzed yet. Library entries and any
            local card flipped to `done` should show ONLY the analysis output. */}
        {entry.status !== "done" && (<>
        {/* ── Upload zone — primary affordance ── */}
        {entry.file ? (
          <div className="flex items-center justify-between bg-muted/50 rounded-lg px-3 py-2.5 border border-border">
            <div className="flex items-center gap-2 text-sm min-w-0">
              <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
              <span className="truncate">{entry.file.name}</span>
              <span className="text-xs text-muted-foreground shrink-0">
                ({(entry.file.size / 1024).toFixed(0)} KB)
              </span>
            </div>
            {!disabled && (
              <button
                type="button"
                onClick={() =>
                  onChange({
                    file: null,
                    status: entryStatusAfterInputChange(entry.vendorName, entry.quoteText, null, entry.status),
                  })
                }
                className="text-muted-foreground hover:text-foreground ml-2 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={disabled}
            className="w-full flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border rounded-xl py-10 text-sm text-muted-foreground hover:border-primary/50 hover:text-primary transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <UploadCloud className="w-7 h-7 shrink-0" />
            <span className="font-medium">Upload quote (PDF, JPG, or PNG)</span>
            <span className="text-xs text-muted-foreground/70">We'll extract totals and flag hidden fees.</span>
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0] ?? null;
            onChange({
              file,
              status: entryStatusAfterInputChange(entry.vendorName, entry.quoteText, file, entry.status),
            });
            e.target.value = "";
          }}
        />

        {/* ── Optional manual entry expander ── */}
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <button
            type="button"
            onClick={() => setManualOpen((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-2.5 text-left hover:bg-muted/30 transition-colors"
          >
            <span className="text-xs font-medium text-muted-foreground">Or add details manually</span>
            {manualOpen ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
          </button>
          {manualOpen && (
            <div className="px-4 pb-4 pt-1 border-t border-border space-y-3 animate-in fade-in slide-in-from-top-1 duration-150">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Vendor name</Label>
                  <Input
                    placeholder="e.g. Grand Ballroom Events"
                    value={entry.vendorName}
                    onChange={(e) => {
                      const vendorName = e.target.value;
                      onChange({
                        vendorName,
                        status: entryStatusAfterInputChange(vendorName, entry.quoteText, entry.file, entry.status),
                      });
                    }}
                    className="h-9 text-sm"
                    disabled={disabled}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Vendor category</Label>
                  <select
                    value={entry.category}
                    onChange={(e) => onChange({ category: e.target.value })}
                    disabled={disabled}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                  >
                    {VENDOR_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Quoted amount (optional)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-muted-foreground text-sm">$</span>
                  <Input
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g. 12,000"
                    value={entry.quotedAmount}
                    onChange={(e) => {
                      const quotedAmount = e.target.value;
                      onChange({
                        quotedAmount,
                        status: computeEntryReady(entry.vendorName, entry.quoteText, entry.file, quotedAmount)
                          ? (entry.status === "done" || entry.status === "analyzing" ? entry.status : "ready" as const)
                          : (entry.status === "done" || entry.status === "analyzing" ? entry.status : "empty" as const),
                      });
                    }}
                    className="h-9 pl-7 text-sm"
                    disabled={disabled}
                  />
                </div>
                <p className="text-[10px] text-muted-foreground">The vendor's headline total, if you already know it. We'll still flag hidden fees on top.</p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">
                  {entry.file ? "Additional context (optional)" : "Quote text"}
                </Label>
                <Textarea
                  placeholder={
                    entry.file
                      ? "Optional: paste extra notes, fine print, or context to supplement the file..."
                      : "Paste the vendor's quote, pricing proposal, or email here..."
                  }
                  value={entry.quoteText}
                  onChange={(e) => {
                    const quoteText = e.target.value;
                    onChange({
                      quoteText,
                      status: entryStatusAfterInputChange(entry.vendorName, quoteText, entry.file, entry.status),
                    });
                  }}
                  className="min-h-[100px] text-sm resize-none"
                  disabled={disabled}
                />
              </div>
            </div>
          )}
        </div>
        </>)}

        {entry.analyzeError ? (
          <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2 border border-destructive/20">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            {entry.analyzeError}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <div className="flex gap-2">
            {entry.status !== "done" && (
              <Button
                size="lg"
                className="flex-1 rounded-full shadow-md"
                disabled={!ready || entry.status === "analyzing"}
                onClick={onAnalyze}
              >
                Analyze Quote
              </Button>
            )}
            <Button
              type="button"
              size="lg"
              variant={compareReady ? "default" : "outline"}
              className={`${entry.status === "done" ? "flex-1" : ""} rounded-full gap-2 shadow-sm`}
              disabled={!compareReady || compareLoading}
              onClick={onCompare}
              title={compareHelperOverall}
            >
              {compareLoading ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin inline-block align-middle" />
                  Comparing…
                </>
              ) : (
                <>
                  <GitCompare className="w-4 h-4" />
                  Compare
                </>
              )}
            </Button>
          </div>
          {!compareReady && (
            <p className="text-xs text-muted-foreground px-1">{compareHelperOverall}</p>
          )}
        </div>

        {/* ── Post-analyze surfaces ── */}
        {entry.result && entry.status === "done" ? (
          <>
            <QuoteAnalysisPanel
              quote={entry.result}
              onClearAnalysis={onClearAnalysis}
              onSave={onSave}
              isSaved={isSaved}
              saving={saving}
              saveLabel={isSaved ? "Saved to library" : "Save to library"}
            />

            {/* Comparison checkbox — only relevant after analyze */}
            <div className="rounded-xl border border-border bg-muted/20 px-4 py-3">
              <div className="flex items-start gap-3">
                <Checkbox
                  id={`compare-quote-${entry.entryId}`}
                  checked={compareIncluded}
                  disabled={compareCheckboxDisabled}
                  onCheckedChange={(v) => {
                    if (v === "indeterminate") return;
                    onCompareIncludedChange(Boolean(v));
                  }}
                  className="mt-1"
                  aria-labelledby={`compare-quote-label-${entry.entryId}`}
                />
                <div className="space-y-0.5 min-w-0 flex-1">
                  <Label
                    id={`compare-quote-label-${entry.entryId}`}
                    htmlFor={`compare-quote-${entry.entryId}`}
                    className={`text-sm font-medium leading-snug cursor-pointer ${compareCheckboxDisabled ? "text-muted-foreground" : ""}`}
                  >
                    Include in AI comparison
                  </Label>
                  <p className="text-xs text-muted-foreground leading-relaxed">{compareHelperSentence}</p>
                </div>
              </div>
            </div>

            {/* Email templates accordion — collapsed by default */}
            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <button
                type="button"
                onClick={() => setEmailOpen((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-muted/30 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm font-medium text-foreground">Draft a follow-up email</span>
                </div>
                {emailOpen ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
              </button>
              {emailOpen && (
                <div className="px-4 pb-4 pt-0 border-t border-border animate-in fade-in slide-in-from-top-1 duration-150">
                  <PerQuoteEmailTemplates quote={entry.result} usesPlaceholderTotals={false} />
                </div>
              )}
            </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

function newQuoteEntry(): QuoteEntry {
  return {
    entryId: Math.random().toString(36).slice(2),
    vendorName: "",
    category: "Venue",
    file: null,
    quoteText: "",
    quotedAmount: "",
    currencyHint: "USD",
    status: "empty",
    result: null,
    analyzeError: null,
  };
}

export default function QuoteNormalizer() {
  const { toast } = useToast();
  const { user, isDemoMode, openAuthModal } = useAuth();
  const isSignedIn = !!user && !isDemoMode;
  const [quoteEntries, setQuoteEntries] = useState<QuoteEntry[]>([newQuoteEntry()]);
  /** Local-entry IDs that have already been persisted to /api/quotes this session. */
  const [savedEntryIds, setSavedEntryIds] = useState<Record<string, boolean>>({});
  const [savingEntryId, setSavingEntryId] = useState<string | null>(null);

  // The persisted library lives server-side now; we fetch it for the count
  // surfaced on the "View Quote Library" link. The default queryFn returns
  // `null` for 401s, so guard the select against non-array data.
  const { data: rawLibrary } = useQuery<ServerQuote[] | null>({
    queryKey: ["/api/quotes"],
    enabled: isSignedIn,
  });
  const librarySize = Array.isArray(rawLibrary) ? rawLibrary.length : 0;

  // ── Rehydrate from `?quoteId=...` so the dashboard's "Open full analysis" deep-link
  //    drops the user into a fully analyzed entry, just like they'd uploaded the file.
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (hydratedRef.current) return;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const quoteId = params.get("quoteId");
    if (!quoteId) return;
    if (!Array.isArray(rawLibrary)) return; // wait until library loads
    const match = rawLibrary.find((q) => q.id === quoteId);
    if (!match) {
      hydratedRef.current = true;
      return;
    }
    const normalized = serverQuoteToNormalized(match);
    const hydratedEntry: QuoteEntry = {
      entryId: Math.random().toString(36).slice(2),
      vendorName: normalized.vendorName,
      category: normalized.category || "Venue",
      file: null,
      quoteText: "",
      quotedAmount: String(normalized.originalTotal || ""),
      currencyHint: normalized.currency || "USD",
      status: "done",
      result: normalized,
      analyzeError: null,
    };
    setQuoteEntries((prev) => {
      // If the first entry is empty (initial newQuoteEntry), replace it.
      const isFirstEmpty = prev.length === 1 && prev[0].status === "empty" && !prev[0].file && !prev[0].quoteText.trim();
      return isFirstEmpty ? [hydratedEntry] : [hydratedEntry, ...prev];
    });
    setSavedEntryIds((prev) => ({ ...prev, [hydratedEntry.entryId]: true }));
    hydratedRef.current = true;
    // Strip the param so a refresh doesn't re-hydrate.
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("quoteId");
      window.history.replaceState({}, "", url.toString());
    } catch { /* noop */ }
  }, [rawLibrary]);

  // Library quotes (saved from /dashboard or this page) are surfaced as
  // already-analyzed entries on the analyzer so the user can run comparison
  // against quotes uploaded from any surface. Synthetic entryId prefix avoids
  // collisions with local in-progress entries.
  const libraryEntries = useMemo<QuoteEntry[]>(() => {
    if (!Array.isArray(rawLibrary)) return [];
    return rawLibrary
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((q) => {
        const normalized = serverQuoteToNormalized(q);
        return {
          entryId: `lib:${q.id}`,
          vendorName: normalized.vendorName,
          category: normalized.category || "Venue",
          file: null,
          quoteText: "",
          quotedAmount: String(normalized.originalTotal || ""),
          currencyHint: normalized.currency || "USD",
          status: "done" as const,
          result: normalized,
          analyzeError: null,
        };
      });
  }, [rawLibrary]);

  /** Up to two entry IDs, in selection order — maps to Quote A / Quote B when comparing */
  const [compareEntryIds, setCompareEntryIds] = useState<string[]>([]);
  const [compareDialogOpen, setCompareDialogOpen] = useState(false);
  const [compareInsights, setCompareInsights] = useState<QuoteComparisonInsights | null>(null);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [comparisonSaved, setComparisonSaved] = useState(false);
  const [comparisonSaving, setComparisonSaving] = useState(false);

  const saveQuoteToLibrary = async (entry: QuoteEntry) => {
    if (!entry.result) return;
    if (!isSignedIn) {
      toast({
        title: "Sign up to save quotes",
        description: "Create a free account to keep this analysis in your library and auto-add it to your budget.",
      });
      openAuthModal();
      return;
    }
    setSavingEntryId(entry.entryId);
    try {
      // Replace "Unknown Vendor" (analyzer's placeholder when vendor wasn't typed)
      // with the file basename or a category-aware fallback, so library + budget rows
      // never read "Unknown Vendor — quote".
      const rawVendor = (entry.result.vendorName || "").trim();
      const isUnknown = !rawVendor || /^unknown vendor$/i.test(rawVendor);
      const fromFile = entry.result.fileName?.replace(/\.[^.]+$/, "").trim() || "";
      const vendorName = !isUnknown
        ? rawVendor
        : (fromFile || (entry.result.category ? `Untitled ${entry.result.category} quote` : "Untitled quote"));

      const res = await apiRequest("POST", "/api/quotes", {
        vendorName,
        fileName: entry.result.fileName,
        category: entry.result.category,
        originalTotal: Math.max(0, Math.round(entry.result.originalTotal || 0)),
        adjustedTotal: Math.max(0, Math.round(entry.result.adjustedTotal || 0)),
        hiddenFees: JSON.stringify(entry.result.hiddenFees ?? []),
        summary: entry.result.summary,
        tips: entry.result.tips,
        typicalBenchmark: entry.result.typicalBenchmark,
        source: "quote-analyzer",
      });
      const body = (await res.json()) as { quote: ServerQuote; linkedBudgetItem: { id: string } | null };
      setSavedEntryIds((prev) => ({ ...prev, [entry.entryId]: true }));
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      if (body.linkedBudgetItem) {
        queryClient.invalidateQueries({ queryKey: ["/api/budget/items"] });
        toast({
          title: "Saved to library",
          description: `Added to your ${entry.result.category} budget.`,
        });
      } else {
        toast({
          title: "Saved to library",
          description: entry.result.category
            ? `No matching "${entry.result.category}" category. Open the library to apply it.`
            : "Open the library to apply it to a category.",
        });
      }
    } catch (err) {
      toast({
        title: "Couldn't save",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "destructive",
      });
    } finally {
      setSavingEntryId(null);
    }
  };

  const updateEntry = (entryId: string, updates: Partial<QuoteEntry>) => {
    setQuoteEntries((prev) => prev.map((e) => (e.entryId === entryId ? { ...e, ...updates } : e)));
  };

  const handleCompareCheckbox = (entryId: string, checked: boolean) => {
    setCompareEntryIds((prev) => {
      if (!checked) return prev.filter((id) => id !== entryId);
      if (prev.includes(entryId)) return prev;
      if (prev.length >= 2) return prev;
      return [...prev, entryId];
    });
    setCompareError(null);
  };

  const resolvedCompareQuotes = useMemo(() => {
    const [aId, bId] = compareEntryIds;
    if (!aId || !bId) return null;
    const pool = [...libraryEntries, ...quoteEntries];
    const aEntry = pool.find((e) => e.entryId === aId);
    const bEntry = pool.find((e) => e.entryId === bId);
    const qa = aEntry?.result ?? null;
    const qb = bEntry?.result ?? null;
    if (!qa || !qb) return null;
    return { qa, qb };
  }, [compareEntryIds, quoteEntries, libraryEntries]);

  const runComparison = async () => {
    if (!resolvedCompareQuotes) return;
    setCompareLoading(true);
    setCompareError(null);
    setComparisonSaved(false);
    try {
      const payloadA = quoteResultToComparePayload(resolvedCompareQuotes.qa);
      const payloadB = quoteResultToComparePayload(resolvedCompareQuotes.qb);
      const insights = await compareQuotesWithAI(payloadA, payloadB);
      setCompareInsights(insights);
      setCompareDialogOpen(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong. Try again.";
      setCompareError(message);
    } finally {
      setCompareLoading(false);
    }
  };

  const saveComparison = async () => {
    if (!resolvedCompareQuotes || !compareInsights) return;
    if (!isSignedIn) {
      toast({
        title: "Sign up to save comparisons",
        description: "Create a free account to keep your comparisons.",
      });
      openAuthModal();
      return;
    }
    setComparisonSaving(true);
    try {
      const { qa, qb } = resolvedCompareQuotes;
      await apiRequest("POST", "/api/quote-comparisons", {
        vendorAName: qa.vendorName,
        vendorBName: qb.vendorName,
        adjustedTotalA: qa.adjustedTotal,
        adjustedTotalB: qb.adjustedTotal,
        // The NormalizedQuote `id` is a client-side random slug — only persist
        // it as quoteAId/quoteBId if the user already saved each individual quote.
        quoteAId: null,
        quoteBId: null,
        insights: JSON.stringify(compareInsights),
      });
      queryClient.invalidateQueries({ queryKey: ["/api/quote-comparisons"] });
      setComparisonSaved(true);
      toast({ title: "Comparison saved", description: "Find it in your Quote Library." });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Couldn't save the comparison.";
      toast({ title: "Save failed", description: message, variant: "destructive" });
    } finally {
      setComparisonSaving(false);
    }
  };

  const handleAnalyzeEntry = async (entry: QuoteEntry) => {
    if (!computeEntryReady(entry.vendorName, entry.quoteText, entry.file, entry.quotedAmount)) return;
    const entryId = entry.entryId;

    setQuoteEntries((prev) =>
      prev.map((e) => (e.entryId === entryId ? { ...e, status: "analyzing" as const, analyzeError: null } : e)),
    );

    try {
      const amount = entry.quotedAmount.replace(/[^0-9.]/g, "").trim();
      const payloadQuoteText = amount
        ? `Vendor stated total: $${amount}\n\n${entry.quoteText}`.trim()
        : entry.quoteText;
      const result = await analyzeQuoteWithAI(payloadQuoteText, entry.vendorName, entry.category, entry.file, entry.currencyHint || "USD");
      setQuoteEntries((prev) =>
        prev.map((e) =>
          e.entryId === entryId ? { ...e, status: "done" as const, result, analyzeError: null } : e,
        ),
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Analysis failed. Please try again.";
      setQuoteEntries((prev) =>
        prev.map((e) =>
          e.entryId === entryId
            ? {
                ...e,
                status: computeEntryReady(e.vendorName, e.quoteText, e.file) ? ("ready" as const) : ("empty" as const),
                analyzeError: message,
                result: null,
              }
            : e,
        ),
      );
    }
  };

  const clearEntryAnalysis = (entryId: string) => {
    setCompareEntryIds((prev) => prev.filter((id) => id !== entryId));
    setSavedEntryIds((prev) => {
      if (!prev[entryId]) return prev;
      const next = { ...prev };
      delete next[entryId];
      return next;
    });
    setQuoteEntries((prev) =>
      prev.map((e) => {
        if (e.entryId !== entryId) return e;
        const ready = computeEntryReady(e.vendorName, e.quoteText, e.file);
        return {
          ...e,
          result: null,
          analyzeError: null,
          status: ready ? "ready" : "empty",
        };
      }),
    );
  };

  const removeQuoteEntry = (entryId: string) => {
    setCompareEntryIds((prev) => prev.filter((id) => id !== entryId));
    setSavedEntryIds((prev) => {
      if (!prev[entryId]) return prev;
      const next = { ...prev };
      delete next[entryId];
      return next;
    });
    setQuoteEntries((prev) => prev.filter((e) => e.entryId !== entryId));
  };

  return (
    <Shell>
      <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
        <div className="border-b border-border pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold text-primary mb-3 font-serif">
              Quote Analysis
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl">
              Upload confusing vendor PDFs. We extract the true all-in cost, expose hidden fees, and
              help you compare apples to apples.
            </p>
          </div>

          <Link href="/quotes">
            <Button variant="outline" className="shrink-0 gap-2 rounded-full">
              <Library className="w-4 h-4" />
              {librarySize > 0
                ? `View Quote Library (${librarySize})`
                : "View Quote Library"}
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        <div className="space-y-6">
            <Dialog open={compareDialogOpen} onOpenChange={setCompareDialogOpen}>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="font-serif flex items-center gap-2">
                    <GitCompare className="w-5 h-5 text-primary" />
                    Compare quotes
                  </DialogTitle>
                  <DialogDescription>
                    {resolvedCompareQuotes
                      ? `${resolvedCompareQuotes.qa.vendorName} vs ${resolvedCompareQuotes.qb.vendorName}`
                      : "Side-by-side AI read on totals, gaps, and what to clarify."}
                  </DialogDescription>
                </DialogHeader>
                {compareInsights && resolvedCompareQuotes ? (
                  <ComparisonSummary
                    qa={resolvedCompareQuotes.qa}
                    qb={resolvedCompareQuotes.qb}
                    insights={compareInsights}
                    onSave={saveComparison}
                    saved={comparisonSaved}
                    saving={comparisonSaving}
                  />
                ) : (
                  <div className="text-sm text-muted-foreground py-6 text-center">
                    Insights will appear after the comparison completes.
                  </div>
                )}
              </DialogContent>
            </Dialog>

            {[...libraryEntries, ...quoteEntries].map((entry, idx) => {
              const isLibrary = entry.entryId.startsWith("lib:");
              const analyzed = entry.status === "done" && entry.result;
              const isCompareSlot = compareEntryIds.includes(entry.entryId);
              const compareBlockedByCap = compareEntryIds.length >= 2 && !isCompareSlot;
              const compareCheckboxDisabled = !analyzed || compareBlockedByCap;
              const compareHelper =
                analyzed
                  ? compareBlockedByCap && !isCompareSlot
                    ? "You've already picked two quotes. Uncheck one to swap this vendor in."
                    : "Pick up to two analyzed quotes on this screen, then tap Compare below."
                  : "Run Analyze Quote first — then you can choose this card for comparison.";

              return (
                <QuoteEntryCard
                  key={entry.entryId}
                  entry={entry}
                  index={idx}
                  // Library entries can't be removed from this page (manage in /quotes); only local entries when there's more than one local.
                  canRemove={!isLibrary && quoteEntries.length > 1}
                  // Library entries are always already saved.
                  isSaved={isLibrary || (!!entry.result && !!savedEntryIds[entry.entryId])}
                  saving={savingEntryId === entry.entryId}
                  compareIncluded={isCompareSlot}
                  compareCheckboxDisabled={compareCheckboxDisabled}
                  compareHelperSentence={compareHelper}
                  compareReady={compareEntryIds.length === 2 && !!resolvedCompareQuotes}
                  compareHelperOverall={(() => {
                    const analyzedCount =
                      libraryEntries.length
                      + quoteEntries.filter((e) => e.status === "done" && e.result).length;
                    const ready = compareEntryIds.length === 2 && !!resolvedCompareQuotes;
                    if (analyzedCount === 0) return "Analyze a quote first.";
                    if (analyzedCount === 1) return "Analyze another quote to compare.";
                    if (compareEntryIds.length < 2) return "Check 2 analyzed quotes to compare.";
                    if (ready) return `Ready: ${resolvedCompareQuotes!.qa.vendorName} ↔ ${resolvedCompareQuotes!.qb.vendorName}.`;
                    return "One selected quote lost its analysis — re-run analyze.";
                  })()}
                  compareLoading={compareLoading}
                  onCompare={runComparison}
                  // Library entries are read-only on this page.
                  onChange={isLibrary ? () => {} : (updates) => updateEntry(entry.entryId, updates)}
                  onRemove={isLibrary ? () => {} : () => removeQuoteEntry(entry.entryId)}
                  onAnalyze={isLibrary ? () => {} : () => handleAnalyzeEntry(entry)}
                  onClearAnalysis={isLibrary ? () => {} : () => clearEntryAnalysis(entry.entryId)}
                  onSave={isLibrary ? () => {} : () => saveQuoteToLibrary(entry)}
                  onCompareIncludedChange={(checked) => handleCompareCheckbox(entry.entryId, checked)}
                />
              );
            })}

            <Button
              type="button"
              variant="outline"
              className="w-full rounded-full gap-2"
              onClick={() => setQuoteEntries((prev) => [...prev, newQuoteEntry()])}
            >
              <Plus className="w-4 h-4" />
              Add another quote
            </Button>
        </div>
      </div>
    </Shell>
  );
}
