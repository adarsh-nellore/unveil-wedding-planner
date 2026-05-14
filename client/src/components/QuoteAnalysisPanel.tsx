import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, CheckCircle2, Plus } from "lucide-react";
import { SaveToDriveButton } from "@/components/GoogleConnect";
import type { NormalizedQuote } from "@/lib/quote-types";

export function QuoteAnalysisPanel({
  quote,
  onClearAnalysis,
  onSave,
  isSaved,
  saving,
  saveLabel,
  showActions = true,
}: {
  quote: NormalizedQuote;
  onClearAnalysis?: () => void;
  onSave?: () => void;
  isSaved?: boolean;
  saving?: boolean;
  saveLabel?: string;
  showActions?: boolean;
}) {
  const driveContent = useMemo(() => {
    const lines = [
      `Quote Analysis`,
      `Vendor: ${quote.vendorName} (${quote.category})`,
      `Original Total: $${quote.originalTotal.toLocaleString()}`,
      `Adjusted Total (with hidden fees): $${quote.adjustedTotal.toLocaleString()}`,
      ``,
      ...(quote.summary.trim() ? [`Summary:\n${quote.summary}`, ``] : []),
      ...(quote.tips.length > 0 ? [`Tips:`, ...quote.tips.map((t) => `  - ${t}`), ``] : []),
      ...(quote.typicalBenchmark.trim() ? [`Typical / benchmark:\n${quote.typicalBenchmark}`, ``] : []),
      `Hidden / Excluded Fees:`,
      ...quote.hiddenFees.map((f) => `  - ${f.name}: $${f.amount.toLocaleString()}`),
      ``,
    ];
    return lines.join("\n");
  }, [quote]);

  const hasAiNarrative =
    quote.summary.trim().length > 0 || quote.tips.length > 0 || quote.typicalBenchmark.trim().length > 0;

  const tipsToShow = quote.tips.slice(0, 3);
  const delta = quote.adjustedTotal - quote.originalTotal;
  const isForeign = quote.currency && quote.currency !== "USD";

  return (
    <div className="space-y-4 animate-in slide-in-from-bottom-4 duration-500">
      {/* Cost comparison: two compact cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl border border-border bg-muted/30 p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Vendor's grand total</p>
          <p className="text-2xl font-serif font-bold text-foreground mt-1">${quote.originalTotal.toLocaleString()}</p>
          {isForeign && (
            <p className="text-xs text-muted-foreground mt-0.5">
              {quote.currency} {quote.originalTotalSource.toLocaleString()}
            </p>
          )}
        </div>
        <div className="rounded-xl border-2 border-primary/40 bg-primary/[0.04] p-4 relative">
          <p className="text-[10px] font-bold uppercase tracking-widest text-primary">True all-in (USD)</p>
          <div className="flex items-baseline justify-between mt-1">
            <p className="text-2xl font-serif font-bold text-primary">${quote.adjustedTotal.toLocaleString()}</p>
            {delta > 0 && (
              <span className="text-xs font-semibold text-amber-700">+${delta.toLocaleString()} hidden</span>
            )}
          </div>
          {isForeign && (
            <p className="text-xs text-muted-foreground mt-0.5">
              {quote.currency} {quote.adjustedTotalSource.toLocaleString()}
            </p>
          )}
        </div>
      </div>

      {isForeign && (() => {
        const rate = Number(quote.fxRate);
        const inverse = rate > 0 ? (1 / rate) : null;
        return (
          <p className="text-[11px] italic text-muted-foreground">
            Quote in {quote.currency}, converted to USD at ~1 USD ≈ {inverse !== null ? inverse.toFixed(2) : "?"} {quote.currency}. FX is an estimate — confirm at booking.
          </p>
        );
      })()}

      {quote.hiddenFees.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Hidden fees ({quote.hiddenFees.length})
          </p>
          <div className="space-y-1.5">
            {quote.hiddenFees.map((fee, i) => (
              <div key={i} className="flex justify-between text-sm">
                <span className="flex items-center gap-2 text-foreground">
                  <AlertTriangle className={`w-3.5 h-3.5 ${fee.severity === "warning" ? "text-amber-600" : "text-blue-500"}`} />
                  {fee.name}
                </span>
                <span className="font-semibold text-foreground">+${fee.amount.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {hasAiNarrative && (
        <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
          {quote.summary.trim() && (
            <p className="text-sm text-foreground leading-relaxed">{quote.summary}</p>
          )}
          {tipsToShow.length > 0 && (
            <ul className="space-y-1.5 text-sm text-foreground">
              {tipsToShow.map((t, i) => (
                <li key={i} className="flex gap-2"><span className="text-muted-foreground">·</span>{t}</li>
              ))}
            </ul>
          )}
          {quote.typicalBenchmark.trim() && (
            <p className="text-xs italic text-muted-foreground border-t border-border pt-2 leading-relaxed">
              {quote.typicalBenchmark}
            </p>
          )}
        </div>
      )}

      {showActions && (
        <div className="flex items-center gap-2 pt-1 flex-wrap">
          {onClearAnalysis && (
            <Button variant="ghost" size="sm" className="rounded-full text-muted-foreground" onClick={onClearAnalysis}>
              Clear
            </Button>
          )}
          {onSave && (
            <Button
              variant="outline"
              size="sm"
              className="rounded-full gap-1.5"
              onClick={onSave}
              disabled={isSaved || saving}
            >
              {isSaved ? (
                <><CheckCircle2 className="w-3.5 h-3.5" /> {saveLabel ?? "Saved"}</>
              ) : saving ? (
                <><span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" /> Saving…</>
              ) : (
                <><Plus className="w-3.5 h-3.5" /> {saveLabel ?? "Save"}</>
              )}
            </Button>
          )}
          <SaveToDriveButton
            endpoint="/api/drive/export/quote"
            fileName="Quote Analysis"
            body={{ content: driveContent, fileName: "Unveil Quote Analysis.txt" }}
            label=""
            size="sm"
          />
        </div>
      )}
    </div>
  );
}
