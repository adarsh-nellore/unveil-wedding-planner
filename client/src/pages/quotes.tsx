import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Shell } from "@/components/layout/Shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import {
  CheckCircle2, FileText, Library, Trash2, AlertTriangle, ArrowRight,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { QuoteAnalysisPanel } from "@/components/QuoteAnalysisPanel";
import {
  type ServerQuote,
  serverQuoteToNormalized,
} from "@/lib/quote-types";

type ApiCategory = { id: string; name: string; target: number; sortOrder: number };
type FilterMode = "all" | "in_budget" | "not_applied";

type SavedComparison = {
  id: string;
  vendorAName: string;
  vendorBName: string;
  adjustedTotalA: number;
  adjustedTotalB: number;
  quoteAId: string | null;
  quoteBId: string | null;
  insights: string;
  createdAt: string;
};

export default function QuotesPage() {
  const { toast } = useToast();
  const { user, isDemoMode, openAuthModal } = useAuth();
  const isSignedIn = !!user && !isDemoMode;

  const demoGuard = () => {
    if (isDemoMode || !user) {
      toast({
        title: "Sign up to save quotes",
        description: "Create a free account to keep a library of analyzed quotes.",
      });
      openAuthModal();
      return true;
    }
    return false;
  };

  const [filter, setFilter] = useState<FilterMode>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("__all__");
  const [activeQuoteId, setActiveQuoteId] = useState<string | null>(null);
  const [applyChoice, setApplyChoice] = useState<string>("");

  // `getQueryFn` returns `null` on 401, so the destructure default of `[]`
  // alone is not enough — coalesce explicitly below.
  const { data: rawQuotes, isLoading } = useQuery<ServerQuote[] | null>({
    queryKey: ["/api/quotes"],
    enabled: isSignedIn,
  });
  const quotes: ServerQuote[] = Array.isArray(rawQuotes) ? rawQuotes : [];

  const { data: rawCategories } = useQuery<ApiCategory[] | null>({
    queryKey: ["/api/budget/categories"],
    enabled: isSignedIn,
  });
  const categories: ApiCategory[] = Array.isArray(rawCategories) ? rawCategories : [];

  const { data: rawComparisons } = useQuery<SavedComparison[] | null>({
    queryKey: ["/api/quote-comparisons"],
    enabled: isSignedIn,
  });
  const comparisons: SavedComparison[] = Array.isArray(rawComparisons) ? rawComparisons : [];

  const deleteComparisonMutation = useMutation({
    mutationFn: (id: string) => {
      if (demoGuard()) return Promise.reject(new Error("demo"));
      return apiRequest("DELETE", `/api/quote-comparisons/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quote-comparisons"] });
      toast({ title: "Comparison removed" });
    },
    onError: (err) => {
      if (err instanceof Error && err.message === "demo") return;
      toast({
        title: "Couldn't delete",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => {
      if (demoGuard()) return Promise.reject(new Error("demo"));
      return apiRequest("DELETE", `/api/quotes/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/budget/items"] });
      toast({ title: "Quote removed" });
      setActiveQuoteId(null);
    },
    onError: (err) => {
      if (err instanceof Error && err.message === "demo") return;
      toast({
        title: "Couldn't delete",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "destructive",
      });
    },
  });

  const applyMutation = useMutation({
    mutationFn: ({ id, categoryId }: { id: string; categoryId: string }) => {
      if (demoGuard()) return Promise.reject(new Error("demo"));
      return apiRequest("POST", `/api/quotes/${id}/apply`, { categoryId }).then((r) => r.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/budget/items"] });
      toast({ title: "Applied to budget" });
    },
    onError: (err) => {
      if (err instanceof Error && err.message === "demo") return;
      toast({
        title: "Couldn't apply",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "destructive",
      });
    },
  });

  const categoriesByName = useMemo(() => {
    const m = new Map<string, ApiCategory>();
    for (const c of categories) m.set(c.name.trim().toLowerCase(), c);
    return m;
  }, [categories]);

  const uniqueCategories = useMemo(() => {
    const set = new Set<string>();
    for (const q of quotes) if (q.category.trim()) set.add(q.category);
    return Array.from(set).sort();
  }, [quotes]);

  const filtered = useMemo(() => {
    return quotes.filter((q) => {
      if (filter === "in_budget" && !q.budgetItemId) return false;
      if (filter === "not_applied" && q.budgetItemId) return false;
      if (categoryFilter !== "__all__" && q.category !== categoryFilter) return false;
      return true;
    });
  }, [quotes, filter, categoryFilter]);

  const activeQuote = quotes.find((q) => q.id === activeQuoteId) ?? null;
  const activeNormalized = activeQuote ? serverQuoteToNormalized(activeQuote) : null;

  const totalSavings = useMemo(
    () => quotes.reduce((sum, q) => sum + Math.max(0, q.adjustedTotal - q.originalTotal), 0),
    [quotes],
  );

  return (
    <Shell>
      <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500">
        <header className="border-b border-border pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2 text-muted-foreground">
              <Library className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-[0.2em]">Quote Library</span>
            </div>
            <h1 className="text-4xl font-bold text-primary font-serif">Every quote you've analyzed</h1>
            <p className="text-lg text-muted-foreground mt-2 max-w-2xl">
              Saved quotes live here and feed straight into your budget. Open one to review the analysis or apply it to a category.
            </p>
          </div>
          <Link href="/quote-normalizer">
            <Button variant="outline" className="rounded-full gap-2 shrink-0">
              <FileText className="w-4 h-4" />
              Analyze a new quote
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </header>

        {/* Summary strip */}
        {quotes.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <SummaryStat label="Saved quotes" value={String(quotes.length)} />
            <SummaryStat
              label="Applied to budget"
              value={`${quotes.filter((q) => q.budgetItemId).length} / ${quotes.length}`}
            />
            <SummaryStat
              label="Hidden fees uncovered"
              value={totalSavings > 0 ? `$${totalSavings.toLocaleString()}` : "—"}
              hint={totalSavings > 0 ? "Total gap between quoted and true all-in costs" : undefined}
            />
          </div>
        )}

        {/* Filters */}
        {quotes.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-full bg-muted/50 p-1">
              <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
                All ({quotes.length})
              </FilterChip>
              <FilterChip
                active={filter === "in_budget"}
                onClick={() => setFilter("in_budget")}
              >
                In budget ({quotes.filter((q) => q.budgetItemId).length})
              </FilterChip>
              <FilterChip
                active={filter === "not_applied"}
                onClick={() => setFilter("not_applied")}
              >
                Not applied ({quotes.filter((q) => !q.budgetItemId).length})
              </FilterChip>
            </div>
            {uniqueCategories.length > 1 && (
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-9 rounded-full border border-input bg-background px-4 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="__all__">All categories</option>
                {uniqueCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* Body */}
        {!isSignedIn ? (
          <EmptyState variant="demo" onSignUp={openAuthModal} />
        ) : isLoading ? (
          <div className="text-sm text-muted-foreground py-12 text-center">Loading quotes…</div>
        ) : quotes.length === 0 ? (
          <EmptyState />
        ) : filtered.length === 0 ? (
          <div className="text-sm text-muted-foreground py-12 text-center border border-dashed border-border rounded-xl">
            No quotes match this filter.
          </div>
        ) : (
          <div className="rounded-2xl border border-border overflow-hidden bg-card">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-muted-foreground text-[10px] uppercase tracking-widest">
                <tr>
                  <th className="text-left font-bold px-4 py-3">Vendor</th>
                  <th className="text-left font-bold px-4 py-3">Category</th>
                  <th className="text-right font-bold px-4 py-3">Quoted</th>
                  <th className="text-right font-bold px-4 py-3">True all-in</th>
                  <th className="text-center font-bold px-4 py-3">Hidden fees</th>
                  <th className="text-left font-bold px-4 py-3">In budget</th>
                  <th className="text-right font-bold px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((q) => {
                  const feeCount = countHiddenFees(q.hiddenFees);
                  const matchedCategory = categoriesByName.get(q.category.trim().toLowerCase());
                  const inBudget = !!q.budgetItemId;
                  return (
                    <tr
                      key={q.id}
                      className="border-t border-border hover:bg-muted/30 cursor-pointer transition-colors"
                      onClick={() => {
                        setActiveQuoteId(q.id);
                        setApplyChoice(matchedCategory?.id ?? categories[0]?.id ?? "");
                      }}
                    >
                      <td className="px-4 py-3 font-medium text-foreground">
                        {q.vendorName || "Unnamed vendor"}
                        {q.fileName && (
                          <div className="text-xs text-muted-foreground truncate max-w-[260px]">{q.fileName}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-foreground">{q.category || "—"}</td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        ${q.originalTotal.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-primary">
                        ${q.adjustedTotal.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {feeCount > 0 ? (
                          <span className="inline-flex items-center gap-1 text-amber-700 text-xs font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {feeCount}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {inBudget ? (
                          <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Applied
                          </Badge>
                        ) : matchedCategory ? (
                          <span className="text-xs text-muted-foreground">Ready to apply</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">No matching category</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-muted-foreground">
                        {new Date(q.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Saved comparisons */}
        {isSignedIn && comparisons.length > 0 && (
          <div className="space-y-3 pt-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-serif font-bold text-foreground">Saved comparisons</h2>
              <span className="text-xs text-muted-foreground">{comparisons.length} saved</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {comparisons.map((c) => {
                const winner = c.adjustedTotalA <= c.adjustedTotalB ? c.vendorAName : c.vendorBName;
                const winnerTotal = c.adjustedTotalA <= c.adjustedTotalB ? c.adjustedTotalA : c.adjustedTotalB;
                const diff = Math.abs(c.adjustedTotalA - c.adjustedTotalB);
                return (
                  <div key={c.id} className="rounded-2xl border border-border bg-card p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {c.vendorAName || "Quote A"} <span className="text-muted-foreground">vs</span> {c.vendorBName || "Quote B"}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {new Date(c.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteComparisonMutation.mutate(c.id)}
                        className="text-muted-foreground hover:text-destructive transition-colors p-1 shrink-0"
                        title="Delete comparison"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-muted-foreground">${c.adjustedTotalA.toLocaleString()}</span>
                      <span className="text-muted-foreground">${c.adjustedTotalB.toLocaleString()}</span>
                    </div>
                    <div className="rounded-lg bg-primary/[0.04] border border-primary/20 px-3 py-2">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Best value</p>
                      <p className="text-sm font-medium text-foreground">
                        {winner} — ${winnerTotal.toLocaleString()}
                        {diff > 0 && <span className="text-xs font-normal text-muted-foreground ml-1.5">${diff.toLocaleString()} cheaper</span>}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Quote detail dialog */}
      <Dialog
        open={!!activeQuoteId}
        onOpenChange={(open) => {
          if (!open) setActiveQuoteId(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {activeQuote && activeNormalized && (
            <>
              <DialogHeader>
                <DialogTitle className="font-serif">
                  {activeNormalized.vendorName || "Unnamed vendor"}
                </DialogTitle>
                <DialogDescription>
                  {activeQuote.category || "Uncategorized"}
                  {activeQuote.fileName && ` · ${activeQuote.fileName}`}
                </DialogDescription>
              </DialogHeader>

              <QuoteAnalysisPanel quote={activeNormalized} showActions={false} />

              {/* Budget link section */}
              <div className="rounded-xl border border-border bg-muted/20 px-4 py-3 space-y-2">
                {activeQuote.budgetItemId ? (
                  <div className="flex items-center gap-2 text-sm">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span className="font-medium text-foreground">
                      Linked to your {activeQuote.category} budget
                    </span>
                  </div>
                ) : (
                  <>
                    <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                      Apply to a budget category
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        value={applyChoice}
                        onChange={(e) => setApplyChoice(e.target.value)}
                        className="flex-1 h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        {categories.length === 0 && <option value="">No categories yet</option>}
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                      <Button
                        size="sm"
                        className="rounded-full"
                        disabled={!applyChoice || applyMutation.isPending}
                        onClick={() =>
                          applyMutation.mutate({ id: activeQuote.id, categoryId: applyChoice })
                        }
                      >
                        {applyMutation.isPending ? "Applying…" : "Apply"}
                      </Button>
                    </div>
                  </>
                )}
              </div>

              <DialogFooter className="gap-2 sm:gap-2">
                <Button
                  variant="ghost"
                  className="text-destructive hover:text-destructive gap-1.5"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(activeQuote.id)}
                >
                  <Trash2 className="w-4 h-4" />
                  Delete quote
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Shell>
  );
}

function SummaryStat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="text-2xl font-serif font-bold text-foreground mt-1">{value}</p>
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
        active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function EmptyState({
  variant = "default",
  onSignUp,
}: {
  variant?: "default" | "demo";
  onSignUp?: () => void;
}) {
  if (variant === "demo") {
    return (
      <div className="text-center py-16 border-2 border-dashed border-border rounded-2xl bg-muted/20 space-y-4">
        <Library className="w-10 h-10 text-muted-foreground/60 mx-auto" />
        <div>
          <p className="font-semibold text-foreground">Sign in to save quotes to your library</p>
          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
            The Quote Library keeps every vendor proposal you analyze and routes them into matching budget categories. Create a free account to start saving.
          </p>
        </div>
        <div className="flex justify-center gap-2 flex-wrap">
          <Button className="rounded-full gap-2" onClick={onSignUp}>
            Create an account
          </Button>
          <Link href="/quote-normalizer">
            <Button variant="outline" className="rounded-full gap-2">
              <FileText className="w-4 h-4" />
              Try the analyzer
            </Button>
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className="text-center py-16 border-2 border-dashed border-border rounded-2xl bg-muted/20 space-y-4">
      <Library className="w-10 h-10 text-muted-foreground/60 mx-auto" />
      <div>
        <p className="font-semibold text-foreground">No saved quotes yet</p>
        <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
          Analyze a vendor quote and click Save to build your library. Saved quotes also appear in matching budget categories.
        </p>
      </div>
      <Link href="/quote-normalizer">
        <Button className="rounded-full gap-2">
          <FileText className="w-4 h-4" />
          Analyze your first quote
        </Button>
      </Link>
    </div>
  );
}

function countHiddenFees(raw: string): number {
  try {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}
