import { useState, useEffect, useRef, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Shell } from "@/components/layout/Shell";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import {
  ChevronDown, ChevronUp, CheckCircle2, X, Plus,
  Lock, Unlock, Users, Lightbulb,
  Building2, DollarSign, Upload, UploadCloud, FileText, Trash2,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { SaveToDriveButton } from "@/components/GoogleConnect";
import { QuoteAnalysisPanel } from "@/components/QuoteAnalysisPanel";
import { type ServerQuote, serverQuoteToNormalized } from "@/lib/quote-types";
import { analyzeQuoteWithAI, formatSourceCurrency } from "@/lib/analyze-quote";
import { CURRENCY_OPTIONS, DEFAULT_CURRENCY } from "@/lib/currencies";
import { getVendorTipByCategoryName, type VendorTip } from "@/lib/vendor-tips";
import { BUDGET_CATEGORY_NAMES } from "@/lib/budget-categories";

// ─── Data ─────────────────────────────────────────────────────────────────────

type LineItem = { id?: string; name: string; cost: number; amountPaid: number; paid: boolean; quoteId?: string | null };
type CategoryShape = {
  name: string;
  target: number;
  /** Sum of amountPaid across this category's line items (what's actually been paid). */
  actual: number;
  /** Sum of cost across this category's line items (what's committed). */
  committed: number;
  items: LineItem[];
  /** Pacing of actual vs target. */
  percentage: number;
  status: string;
};

function categoryFromLineItems(
  name: string,
  target: number,
  items: LineItem[],
): CategoryShape {
  const actual = items.reduce((sum, i) => sum + (i.amountPaid ?? 0), 0);
  const committed = items.reduce((sum, i) => sum + i.cost, 0);
  const percentage = target > 0 ? Math.round((actual / target) * 100) : 0;
  let status: string;
  if (actual === 0) status = "pending";
  else if (actual > target) status = "over";
  else if (actual === target) status = "on_target";
  else status = "under";
  return { name, target, actual, committed, items, percentage, status };
}

/** Demo data aligned with Budget Builder category names (18 toggles). */
const CATEGORIES_INIT: CategoryShape[] = BUDGET_CATEGORY_NAMES.map((name) => {
  switch (name) {
    case "Venue":
      return categoryFromLineItems("Venue", 12000, [
        { name: "Venue rental", cost: 12000, amountPaid: 12000, paid: true },
      ]);
    case "Catering":
      return categoryFromLineItems("Catering", 18000, [
        { name: "Catering deposit", cost: 8000, amountPaid: 8000, paid: true },
        { name: "Estimated F&B balance", cost: 12500, amountPaid: 0, paid: false },
      ]);
    case "Photography":
      return categoryFromLineItems("Photography", 5000, [
        { name: "Photographer retainer", cost: 2500, amountPaid: 2500, paid: true },
      ]);
    case "Videography":
      return categoryFromLineItems("Videography", 4500, [
        { name: "Videographer deposit", cost: 3000, amountPaid: 3000, paid: true },
      ]);
    case "Florals & Decor":
      return categoryFromLineItems("Florals & Decor", 5000, []);
    case "Attire":
      return categoryFromLineItems("Attire", 3500, [
        { name: "Wedding dress", cost: 3200, amountPaid: 3200, paid: true },
        { name: "Alterations", cost: 600, amountPaid: 0, paid: false },
      ]);
    case "Hair & Makeup":
      return categoryFromLineItems("Hair & Makeup", 1200, [
        { name: "Bridal trial + day-of", cost: 1000, amountPaid: 1000, paid: true },
      ]);
    case "Entertainment":
      return categoryFromLineItems("Entertainment", 6000, [
        { name: "Band deposit", cost: 3000, amountPaid: 3000, paid: true },
        { name: "DJ balance", cost: 3000, amountPaid: 0, paid: false },
      ]);
    default:
      return categoryFromLineItems(name, 2000, []);
  }
});

const COLLABORATOR_ROLES = ["Co-Planner", "View Only", "Wedding Planner"];

type ApiVendor = {
  id: string;
  category: string;
  vendorName: string;
  contactName: string;
  email: string;
  phone: string;
  status: "searching" | "contacted" | "quoted" | "booked";
  depositAmount: string;
  depositDue: string;
  finalAmount: string;
  finalDue: string;
  notes: string;
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function Dashboard() {
  const { user, isDemoMode } = useAuth();
  const useApi = !!user && !isDemoMode;
  const { toast } = useToast();

  const demoGuard = () => {
    if (isDemoMode) {
      toast({ title: "Sign up to make changes", description: "Create a free account to save your planning data." });
      return true;
    }
    return false;
  };
  const seededRef = useRef(false); // only used in demo mode fallback

  // ── Budget from API ─────────────────────────────────────────────────────
  const { data: budgetData } = useQuery<{ totalBudget: number }>({
    queryKey: ["/api/budget"],
    enabled: useApi,
  });

  const updateBudgetMutation = useMutation({
    mutationFn: (totalBudget: number) =>
      apiRequest("PUT", "/api/budget", { totalBudget }).then((r) => r.json()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/budget"] }),
  });

  // ── Vendors from API ────────────────────────────────────────────────────
  const { data: rawApiVendors } = useQuery<ApiVendor[] | null>({
    queryKey: ["/api/vendors"],
    enabled: useApi,
  });
  const apiVendors: ApiVendor[] = Array.isArray(rawApiVendors) ? rawApiVendors : [];
  const createVendorMutation = useMutation({
    mutationFn: (categoryName: string) =>
      apiRequest("POST", "/api/vendors", {
        category: categoryName,
        vendorName: "",
        contactName: "",
        email: "",
        phone: "",
        status: "searching",
        depositAmount: "",
        depositDue: "",
        finalAmount: "",
        finalDue: "",
        notes: "",
      }).then((r) => r.json()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/vendors"] }),
  });
  const updateVendorMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<ApiVendor> }) =>
      apiRequest("PUT", `/api/vendors/${id}`, patch).then((r) => r.json()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/vendors"] }),
  });

  // ── Budget categories from API ──────────────────────────────────────────
  type ApiCategory = { id: string; name: string; target: number; sortOrder: number };
  const { data: rawApiCategories, isFetched: categoriesFetched } = useQuery<ApiCategory[] | null>({
    queryKey: ["/api/budget/categories"],
    enabled: useApi,
  });
  const apiCategories: ApiCategory[] = Array.isArray(rawApiCategories) ? rawApiCategories : [];

  const updateCategoryMutation = useMutation({
    mutationFn: ({ id, target }: { id: string; target: number }) =>
      apiRequest("PUT", `/api/budget/categories/${id}`, { target }).then((r) => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/budget/categories"] });
      // The `/api/budget` row holds a denormalized total; keep it in sync after
      // a category target changes so other callers (Drive export, reports) see
      // the same number the hero shows.
      const cats = queryClient.getQueryData<{ id: string; target: number }[]>(["/api/budget/categories"]);
      if (Array.isArray(cats)) {
        const newTotal = cats.reduce((sum, c) => sum + (c.target || 0), 0);
        apiRequest("PUT", "/api/budget", { totalBudget: newTotal }).catch(() => {});
        queryClient.invalidateQueries({ queryKey: ["/api/budget"] });
      }
    },
  });

  // ── Budget items from API ───────────────────────────────────────────────
  type ApiItem = { id: string; categoryId: string; name: string; cost: number; amountPaid: number; paid: boolean; quoteId: string | null };
  const { data: rawApiItems } = useQuery<ApiItem[] | null>({
    queryKey: ["/api/budget/items"],
    enabled: useApi,
  });
  const apiItems: ApiItem[] = Array.isArray(rawApiItems) ? rawApiItems : [];

  // ── Quotes (for "From quote" affordance on linked line items) ───────────
  const { data: rawApiQuotes } = useQuery<ServerQuote[] | null>({
    queryKey: ["/api/quotes"],
    enabled: useApi,
  });
  const apiQuotes: ServerQuote[] = Array.isArray(rawApiQuotes) ? rawApiQuotes : [];
  const quotesById = useMemo(() => {
    const m = new Map<string, ServerQuote>();
    for (const q of apiQuotes) m.set(q.id, q);
    return m;
  }, [apiQuotes]);
  const [activeQuoteId, setActiveQuoteId] = useState<string | null>(null);
  const activeQuote = activeQuoteId ? quotesById.get(activeQuoteId) ?? null : null;
  const activeNormalized = activeQuote ? serverQuoteToNormalized(activeQuote) : null;

  // Quotes grouped by their category name (case-insensitive). Used to render
  // per-quote "tips" under each category alongside any directly-linked items.
  const quotesByCategory = useMemo(() => {
    const m = new Map<string, ServerQuote[]>();
    for (const q of apiQuotes) {
      const key = (q.category || "").trim().toLowerCase();
      if (!key) continue;
      const list = m.get(key);
      if (list) list.push(q);
      else m.set(key, [q]);
    }
    return m;
  }, [apiQuotes]);

  // Line-item bulk selection state. Keyed by `budgetItem.id`.
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const toggleItemSelected = (id: string) => {
    setSelectedItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const clearSelection = () => setSelectedItems(new Set());

  // Delete one or more line items. If an item has a linked quote, also delete
  // the quote (per user-approved "delete both" behavior) so the library stays
  // in sync with the dashboard.
  const deleteLineItemsMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      if (demoGuard()) throw new Error("demo");
      const byId = new Map(apiItems.map((i) => [i.id, i] as const));
      for (const id of ids) {
        const item = byId.get(id);
        if (!item) continue;
        if (item.quoteId) {
          try {
            await apiRequest("DELETE", `/api/quotes/${item.quoteId}`);
          } catch {
            // If the quote is already gone, continue with the item delete.
          }
        }
        await apiRequest("DELETE", `/api/budget/items/${id}`);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/budget/items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      clearSelection();
      toast({ title: "Removed from budget" });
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
  const deleteSingleItem = (id: string) => deleteLineItemsMutation.mutate([id]);
  const deleteSelectedItems = () => deleteLineItemsMutation.mutate(Array.from(selectedItems));

  // Inline amountPaid edit (per QuoteCard). Optimistically updates the cache so
  // the hero rollup re-renders without waiting for the round-trip.
  const updateBudgetItemMutation = useMutation({
    mutationFn: ({ id, amountPaid }: { id: string; amountPaid: number }) => {
      if (demoGuard()) return Promise.reject(new Error("demo"));
      const paid = false;
      return apiRequest("PUT", `/api/budget/items/${id}`, { amountPaid, paid }).then((r) => r.json());
    },
    onMutate: ({ id, amountPaid }) => {
      const prev = queryClient.getQueryData<ApiItem[]>(["/api/budget/items"]);
      if (Array.isArray(prev)) {
        queryClient.setQueryData<ApiItem[]>(
          ["/api/budget/items"],
          prev.map((i) => i.id === id ? { ...i, amountPaid } : i),
        );
      }
      return { prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev !== undefined) queryClient.setQueryData(["/api/budget/items"], ctx.prev);
      if (err instanceof Error && err.message === "demo") return;
      toast({
        title: "Couldn't save",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "destructive",
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["/api/budget/items"] }),
  });

  // Vendor-name edit on a saved quote.
  type QuotePatch = { vendorName?: string; adjustedTotal?: number };
  const updateQuoteMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: QuotePatch }) => {
      if (demoGuard()) return Promise.reject(new Error("demo"));
      return apiRequest("PUT", `/api/quotes/${id}`, patch).then((r) => r.json());
    },
    onMutate: ({ id, patch }) => {
      // Optimistic: update both the quote and the linked unpaid item's cost.
      const prevQuotes = queryClient.getQueryData<ServerQuote[]>(["/api/quotes"]);
      const prevItems = queryClient.getQueryData<ApiItem[]>(["/api/budget/items"]);
      if (Array.isArray(prevQuotes)) {
        queryClient.setQueryData<ServerQuote[]>(
          ["/api/quotes"],
          prevQuotes.map((q) => q.id === id ? { ...q, ...patch } : q),
        );
      }
      if (patch.adjustedTotal !== undefined && Array.isArray(prevItems)) {
        queryClient.setQueryData<ApiItem[]>(
          ["/api/budget/items"],
          prevItems.map((i) =>
            i.quoteId === id && (i.amountPaid ?? 0) < i.cost
              ? { ...i, cost: patch.adjustedTotal as number }
              : i,
          ),
        );
      }
      return { prevQuotes, prevItems };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prevQuotes !== undefined) queryClient.setQueryData(["/api/quotes"], ctx.prevQuotes);
      if (ctx?.prevItems !== undefined) queryClient.setQueryData(["/api/budget/items"], ctx.prevItems);
      if (err instanceof Error && err.message === "demo") return;
      toast({
        title: "Couldn't save",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "destructive",
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/budget/items"] });
    },
  });

  // Per-category upload handler. Runs analyze → POST /api/quotes with the
  // resolved vendor name (AI-extracted preferred). Server auto-creates the
  // linked budget item.
  const analyzeForCategory = useMutation({
    mutationFn: async ({ file, categoryName, vendorHint, currencyHint }: { file: File; categoryName: string; vendorHint: string; currencyHint: string }) => {
      if (!useApi || demoGuard()) throw new Error("demo");
      const result = await analyzeQuoteWithAI("", vendorHint || "", categoryName, file, currencyHint);
      // Pick the best vendor name: hint (user typed) wins; else AI; else file basename.
      const trimmedHint = (vendorHint || "").trim();
      const aiName = (result.vendorName || "").trim();
      const fileFallback = file.name.replace(/\.[^.]+$/, "").trim();
      const vendorName = trimmedHint
        || (aiName && !/^unknown vendor$/i.test(aiName) ? aiName : "")
        || fileFallback
        || `Untitled ${categoryName} quote`;
      const res = await apiRequest("POST", "/api/quotes", {
        vendorName,
        fileName: file.name,
        category: categoryName,
        originalTotal: Math.max(0, Math.round(result.originalTotal || 0)),
        adjustedTotal: Math.max(0, Math.round(result.adjustedTotal || result.originalTotal || 0)),
        currency: result.currency,
        fxRate: result.fxRate,
        originalTotalSource: Math.max(0, Math.round(result.originalTotalSource || 0)),
        adjustedTotalSource: Math.max(0, Math.round(result.adjustedTotalSource || result.originalTotalSource || 0)),
        hiddenFees: JSON.stringify(result.hiddenFees ?? []),
        summary: result.summary,
        tips: result.tips,
        typicalBenchmark: result.typicalBenchmark,
        source: "dashboard-vendor",
      });
      return res.json() as Promise<{ quote: ServerQuote; linkedBudgetItem: { id: string } | null }>;
    },
    onSuccess: (body) => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/budget/items"] });
      const adj = body.quote.adjustedTotal;
      toast({
        title: `Quote saved — $${adj.toLocaleString()}`,
        description: body.linkedBudgetItem ? "Added to this category." : "Open the Quote Library to apply it.",
      });
    },
    onError: (err) => {
      if (err instanceof Error && err.message === "demo") return;
      toast({
        title: "Couldn't analyze that file",
        description: err instanceof Error ? err.message : "Try a clearer PDF or image.",
        variant: "destructive",
      });
    },
  });

  // Manual-entry handler — same flow as analyzeForCategory but the analysis is
  // text-only (no file). The category dropdown lets the user retarget into
  // any other budget category they own.
  const analyzeManualForCategory = useMutation({
    mutationFn: async ({
      quoteText, vendorHint, category, quotedAmount, currencyHint,
    }: {
      quoteText: string;
      vendorHint: string;
      category: string;
      quotedAmount: number | null;
      currencyHint: string;
    }) => {
      if (!useApi || demoGuard()) throw new Error("demo");
      // Seed the AI with the user's quoted-amount hint if provided.
      const seededText = quotedAmount && quotedAmount > 0
        ? `User-supplied vendor headline total: $${quotedAmount}\n\n${quoteText}`
        : quoteText;
      const result = await analyzeQuoteWithAI(seededText, vendorHint || "", category, null, currencyHint);
      const trimmedHint = (vendorHint || "").trim();
      const aiName = (result.vendorName || "").trim();
      const vendorName = trimmedHint
        || (aiName && !/^unknown vendor$/i.test(aiName) ? aiName : "")
        || `Untitled ${category} quote`;
      const res = await apiRequest("POST", "/api/quotes", {
        vendorName,
        fileName: "Pasted quote",
        category,
        originalTotal: Math.max(0, Math.round(result.originalTotal || quotedAmount || 0)),
        adjustedTotal: Math.max(0, Math.round(result.adjustedTotal || result.originalTotal || quotedAmount || 0)),
        currency: result.currency,
        fxRate: result.fxRate,
        originalTotalSource: Math.max(0, Math.round(result.originalTotalSource || 0)),
        adjustedTotalSource: Math.max(0, Math.round(result.adjustedTotalSource || result.originalTotalSource || 0)),
        hiddenFees: JSON.stringify(result.hiddenFees ?? []),
        summary: result.summary,
        tips: result.tips,
        typicalBenchmark: result.typicalBenchmark,
        source: "dashboard-vendor",
      });
      return res.json() as Promise<{ quote: ServerQuote; linkedBudgetItem: { id: string } | null }>;
    },
    onSuccess: (body) => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/budget/items"] });
      const adj = body.quote.adjustedTotal;
      toast({
        title: `Quote saved — $${adj.toLocaleString()}`,
        description: body.linkedBudgetItem ? "Added to this category." : "Open the Quote Library to apply it.",
      });
    },
    onError: (err) => {
      if (err instanceof Error && err.message === "demo") return;
      toast({
        title: "Couldn't analyze that entry",
        description: err instanceof Error ? err.message : "Try again.",
        variant: "destructive",
      });
    },
  });

  // Seeding removed — real users build their categories via the Budget Builder wizard.

  // Build categories: real users use live API data; demo users get CATEGORIES_INIT
  const categories: CategoryShape[] = useApi
    ? apiCategories
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((apiCat) => {
          const items = apiItems
            .filter((i) => i.categoryId === apiCat.id)
            .map((i) => ({ id: i.id, name: i.name, cost: i.cost, amountPaid: i.amountPaid ?? 0, paid: i.paid, quoteId: i.quoteId }));
          const actual = items.reduce((sum, i) => sum + (i.amountPaid ?? 0), 0);
          const committed = items.reduce((sum, i) => sum + i.cost, 0);
          const target = apiCat.target;
          const percentage = target > 0 ? Math.round((actual / target) * 100) : 0;
          const status: string = actual === 0 ? "pending" : actual > target ? "over" : actual === target ? "on_target" : "under";
          return { name: apiCat.name, target, actual, committed, items, percentage, status };
        })
    : CATEGORIES_INIT;

  // Dynamic status — only alert when >10% over target
  const overCategories = categories.filter((c) => c.percentage > 110);
  const isOnTrack = overCategories.length === 0;

  const [expandedCats, setExpandedCats] = useState<string[]>([BUDGET_CATEGORY_NAMES[0] ?? "Venue"]);
  const autoExpandedRef = useRef(false);
  useEffect(() => {
    if (!autoExpandedRef.current && apiCategories.length > 0) {
      autoExpandedRef.current = true;
      setExpandedCats([apiCategories[0].name]);
    }
  }, [apiCategories]);
  const [budgetLocked, setBudgetLocked] = useState(true);

  // The hero number is derived from the categories below — it's the live sum of
  // category targets, not a separate independent value. Source of truth = the
  // category list. The `/api/budget` row stays in sync as a denormalized cache.
  const allocatedTotal = useMemo(
    () => categories.reduce((sum, c) => sum + (c.target || 0), 0),
    [categories],
  );
  const paidTotal = useMemo(
    () => categories.reduce((sum, c) => sum + (c.actual || 0), 0),
    [categories],
  );
  // The slider's draft value lives in local state so dragging is smooth; we
  // commit on drag-end. Initialized to the live allocatedTotal.
  const [sliderDraft, setSliderDraft] = useState<number>(allocatedTotal || 65000);
  useEffect(() => {
    if (allocatedTotal > 0) setSliderDraft(allocatedTotal);
  }, [allocatedTotal]);

  // Click-to-edit the hero total. Same handler as the slider commit:
  // proportionally scales unlocked categories.
  const [editingHero, setEditingHero] = useState(false);
  const [heroDraft, setHeroDraft] = useState<string>(String(allocatedTotal || ""));
  useEffect(() => { setHeroDraft(String(allocatedTotal || "")); }, [allocatedTotal]);
  const heroInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editingHero) {
      heroInputRef.current?.focus();
      heroInputRef.current?.select();
    }
  }, [editingHero]);
  const commitHero = () => {
    const n = parseInt(heroDraft.replace(/[^0-9]/g, ""), 10);
    const clean = Number.isFinite(n) && n >= 0 ? n : 0;
    if (clean > 0 && clean !== allocatedTotal) {
      scaleCategoriesProportional(clean);
    }
    setEditingHero(false);
  };

  /**
   * "Scale all" handler: distributes a new total proportionally across
   * unlocked categories (locked categories keep their explicit targets).
   * Skipped if the math would round all unlocked categories to 0.
   */
  const scaleCategoriesProportional = (newTotal: number) => {
    if (!useApi || demoGuard()) return;
    if (!Array.isArray(apiCategories) || apiCategories.length === 0) return;
    const unlocked = apiCategories.filter((c) => !catLocked[c.name]);
    const locked = apiCategories.filter((c) => catLocked[c.name]);
    const lockedSum = locked.reduce((s, c) => s + (c.target || 0), 0);
    const unlockedSum = unlocked.reduce((s, c) => s + (c.target || 0), 0);
    const headroom = Math.max(0, newTotal - lockedSum);
    if (unlockedSum === 0) {
      // Nothing to scale; just push the total to the budget row.
      updateBudgetMutation.mutate(newTotal);
      return;
    }
    const ratio = headroom / unlockedSum;
    for (const c of unlocked) {
      const next = Math.max(0, Math.round((c.target || 0) * ratio));
      if (next !== c.target) {
        updateCategoryMutation.mutate({ id: c.id, target: next });
      }
    }
    updateBudgetMutation.mutate(newTotal);
  };

  // Per-category lock + editable targets
  const [catTargets, setCatTargets] = useState<Record<string, number>>(
    Object.fromEntries(CATEGORIES_INIT.map((c) => [c.name, c.target]))
  );
  const [catLocked, setCatLocked] = useState<Record<string, boolean>>(
    Object.fromEntries(CATEGORIES_INIT.map((c) => [c.name, true]))
  );
  const [catEditVal, setCatEditVal] = useState<Record<string, string>>(
    Object.fromEntries(CATEGORIES_INIT.map((c) => [c.name, String(c.target)]))
  );

  // Sync category targets + lock state from API
  useEffect(() => {
    if (apiCategories.length > 0) {
      setCatTargets(Object.fromEntries(apiCategories.map((c) => [c.name, c.target])));
      setCatEditVal(Object.fromEntries(apiCategories.map((c) => [c.name, String(c.target)])));
      setCatLocked((prev) => {
        const next = { ...prev };
        for (const c of apiCategories) {
          if (!(c.name in next)) next[c.name] = true;
        }
        return next;
      });
    }
  }, [apiCategories]);

  // Modals
  const [collabModalOpen, setCollabModalOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);

  // Collaborator form state
  const [collabEmail, setCollabEmail] = useState("");
  const [collabRole, setCollabRole] = useState("Co-Planner");
  const [collaborators, setCollaborators] = useState([
    { email: "partner@email.com", role: "Co-Planner" },
  ]);

  // Backup state
  const [driveConnecting, setDriveConnecting] = useState(false);
  const [driveConnected, setDriveConnected] = useState(false);

  const toggleCat = (name: string) => {
    setExpandedCats((prev) =>
      prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name]
    );
  };

  const unlockCat = (name: string) => {
    if (demoGuard()) return;
    setCatLocked((prev) => ({ ...prev, [name]: false }));
    setCatEditVal((prev) => ({ ...prev, [name]: String(catTargets[name]) }));
  };

  const lockCat = (name: string) => {
    if (demoGuard()) return;
    const parsed = parseInt((catEditVal[name] ?? "").replace(/[^0-9]/g, ""), 10);
    if (!isNaN(parsed) && parsed > 0) {
      setCatTargets((prev) => ({ ...prev, [name]: parsed }));
      if (useApi) {
        const apiCat = apiCategories.find((c) => c.name === name);
        if (apiCat) updateCategoryMutation.mutate({ id: apiCat.id, target: parsed });
      }
    }
    setCatLocked((prev) => ({ ...prev, [name]: true }));
  };

  const addCollaborator = () => {
    if (!collabEmail.trim()) return;
    if (demoGuard()) return;
    setCollaborators((prev) => [...prev, { email: collabEmail.trim(), role: collabRole }]);
    setCollabEmail("");
    setCollabRole("Co-Planner");
  };

  const removeCollaborator = (email: string) => {
    setCollaborators((prev) => prev.filter((c) => c.email !== email));
  };

  return (
    <Shell>
      <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-10 animate-in fade-in duration-700">

        {/* ── Hero Header ── */}
        <section className="relative overflow-hidden rounded-3xl bg-blue-soft p-8 md:p-12 text-foreground border-none shadow-xl">
          <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-primary/5 to-transparent pointer-events-none" />

          <div className="relative z-10 space-y-10 md:space-y-12">
            <div className="flex flex-col lg:flex-row justify-between gap-12">
            <div className="flex-1 space-y-6">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-foreground/50">Budget Dashboard</p>
                  <SaveToDriveButton endpoint="/api/drive/export/budget" fileName="Unveil Budget" label="Save to Drive" />
                </div>
                <div className="flex items-center gap-2 mb-3">
                  {isOnTrack ? (
                    <span className="inline-flex items-center gap-1.5 bg-emerald-400/20 border border-emerald-300/40 text-emerald-700 text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                      On Track
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 bg-amber-400/20 border border-amber-300/40 text-amber-700 text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />
                      Needs Attention
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 mb-4">
                  <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold font-serif leading-tight text-foreground">
                    Welcome back,
                    <br />
                    {user?.yourName?.split(" ")[0] || "Partner 1"} & {user?.partnerName?.split(" ")[0] || "Partner 2"}.
                  </h1>
                  <Button
                    variant="secondary"
                    size="icon"
                    className="shrink-0 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground border-none mt-1"
                    onClick={() => setCollabModalOpen(true)}
                    title="Invite Collaborators"
                  >
                    <Users className="w-5 h-5" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Budget Slider Panel — derived from category targets below */}
            <div className="lg:w-80 bg-blue/10 backdrop-blur-md rounded-2xl p-6 border border-blue/20 shadow-lg flex flex-col justify-center">
              <div className="flex justify-between items-end mb-2">
                <p className="text-xs font-bold uppercase tracking-widest text-foreground/60">Flexible Budget</p>
                <button
                  onClick={() => setBudgetLocked((v) => !v)}
                  className="p-1 rounded-full hover:bg-foreground/5 transition-colors"
                  title={budgetLocked ? "Click to scale categories" : "Lock budget"}
                >
                  {budgetLocked
                    ? <Lock className="w-4 h-4 text-foreground/40" />
                    : <Unlock className="w-4 h-4 text-blue" />
                  }
                </button>
              </div>
              {editingHero && allocatedTotal > 0 ? (
                <div className="flex items-center gap-1">
                  <span className="text-3xl font-serif font-bold text-foreground/70">$</span>
                  <Input
                    ref={heroInputRef}
                    type="text"
                    inputMode="numeric"
                    value={heroDraft}
                    onChange={(e) => setHeroDraft(e.target.value)}
                    onBlur={commitHero}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                      if (e.key === "Escape") { setHeroDraft(String(allocatedTotal || "")); setEditingHero(false); }
                    }}
                    className="h-11 text-3xl font-serif font-bold bg-transparent"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (allocatedTotal <= 0) return;
                    if (!useApi) { demoGuard(); return; }
                    setEditingHero(true);
                  }}
                  disabled={allocatedTotal <= 0}
                  className="text-3xl font-serif font-bold text-foreground text-left hover:text-blue hover:underline decoration-dotted underline-offset-4 transition-colors disabled:no-underline disabled:hover:text-foreground"
                  title={allocatedTotal > 0 ? "Click to edit — scales unlocked categories proportionally" : undefined}
                >
                  {allocatedTotal > 0 ? `$${allocatedTotal.toLocaleString()}` : "—"}
                </button>
              )}
              <p className="text-xs text-foreground/60 mt-0.5">
                {allocatedTotal > 0
                  ? `$${paidTotal.toLocaleString()} paid · sum of categories below`
                  : "Set category targets below to start your budget"}
              </p>
              <div className={`mt-4 ${budgetLocked ? "opacity-50 pointer-events-none" : ""}`}>
                <Slider
                  value={[sliderDraft]}
                  onValueChange={(v) => setSliderDraft(v[0])}
                  onValueCommit={(v) => {
                    if (v[0] !== allocatedTotal) scaleCategoriesProportional(v[0]);
                  }}
                  max={Math.max(150000, allocatedTotal * 2)}
                  min={Math.max(0, Math.round(allocatedTotal * 0.25))}
                  step={1000}
                  className="mb-4"
                  disabled={budgetLocked || allocatedTotal === 0}
                />
              </div>
              {!budgetLocked && allocatedTotal > 0 && (
                <div className="bg-blue/10 border border-blue/20 rounded-lg px-3 py-2 text-center">
                  <p className="text-[10px] text-blue font-bold uppercase tracking-widest">Scaling unlocked categories</p>
                </div>
              )}
              {budgetLocked && (
                <p className="text-[9px] text-foreground/30 text-center uppercase tracking-[0.1em] font-bold">LOCKED</p>
              )}
            </div>
          </div>
          </div>
        </section>

        <div className="space-y-12">
          {/* ── Budget Categories ── */}
          <div className="space-y-12">
            <div className="space-y-6">
              <div className="flex justify-between items-center px-2 flex-wrap gap-y-2">
                <div>
                  <h2 className="text-2xl font-serif font-bold text-foreground tracking-tight">Budget Categories</h2>
                  <p className="text-sm text-muted-foreground mt-1 max-w-xl">
                    Line items and logged spend roll up across the categories that make up your flexible budget.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant="secondary" className="bg-secondary text-secondary-foreground text-[10px] uppercase tracking-widest px-3 py-1 font-bold">
                    {categories.length} {categories.length === 1 ? "Category" : "Categories"}
                  </Badge>
                  {/*
                  Panel view (accordion cards) removed — spreadsheet is the only categories layout for now.
                  <div className="inline-flex rounded-full border ...">Panels | Spreadsheet</div>
                  */}
                </div>
              </div>

              {useApi && categories.length === 0 && (
                <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-12 text-center space-y-4">
                  <p className="text-lg font-semibold text-foreground">No budget categories yet</p>
                  <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                    Use the Budget Builder to set your total budget and choose vendor categories — they'll appear here instantly.
                  </p>
                  <Link href="/builder">
                    <Button className="rounded-full px-6 mt-2">Start Budget Builder</Button>
                  </Link>
                </div>
              )}

              {selectedItems.size > 0 && (
                <div className="sticky top-2 z-10 flex items-center justify-between gap-3 rounded-full border border-primary/30 bg-primary/[0.06] backdrop-blur px-4 py-2 shadow-sm">
                  <p className="text-sm font-medium text-foreground">
                    {selectedItems.size} line item{selectedItems.size === 1 ? "" : "s"} selected
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="rounded-full text-muted-foreground"
                      onClick={clearSelection}
                      disabled={deleteLineItemsMutation.isPending}
                    >
                      Clear
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      className="rounded-full gap-1.5"
                      onClick={deleteSelectedItems}
                      disabled={deleteLineItemsMutation.isPending}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {deleteLineItemsMutation.isPending ? "Deleting…" : "Delete"}
                    </Button>
                  </div>
                </div>
              )}

              <SpreadsheetView
                categories={categories}
                catTargets={catTargets}
                catEditVal={catEditVal}
                catLocked={catLocked}
                setCatEditVal={setCatEditVal}
                onUnlock={unlockCat}
                onLock={lockCat}
                expandedCats={expandedCats}
                onToggleRow={toggleCat}
                apiVendors={apiVendors}
                useApi={useApi}
                demoGuard={demoGuard}
                onOpenQuote={(id) => setActiveQuoteId(id)}
                selectedItems={selectedItems}
                onToggleItem={toggleItemSelected}
                onDeleteItem={deleteSingleItem}
                isDeleting={deleteLineItemsMutation.isPending}
                quotesByCategory={quotesByCategory}
                onUploadForCategory={(file, categoryName, vendorHint, currencyHint) =>
                  analyzeForCategory.mutate({ file, categoryName, vendorHint, currencyHint })
                }
                onAnalyzeManualForCategory={(quoteText, vendorHint, category, quotedAmount, currencyHint) =>
                  analyzeManualForCategory.mutate({ quoteText, vendorHint, category, quotedAmount, currencyHint })
                }
                uploadingCategory={
                  analyzeForCategory.isPending ? analyzeForCategory.variables?.categoryName ?? null
                  : analyzeManualForCategory.isPending ? analyzeManualForCategory.variables?.category ?? null
                  : null
                }
                onUpdateAmountPaid={(id, amountPaid) => updateBudgetItemMutation.mutate({ id, amountPaid })}
                onRenameQuote={(id, vendorName) => updateQuoteMutation.mutate({ id, patch: { vendorName } })}
                onUpdateQuoteTotal={(id, adjustedTotal) => updateQuoteMutation.mutate({ id, patch: { adjustedTotal } })}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Quote drawer — opened from "From quote" pill on a budget line item */}
      <Dialog open={!!activeQuoteId} onOpenChange={(open) => { if (!open) setActiveQuoteId(null); }}>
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
              <div className="text-xs text-muted-foreground pt-2">
                <Link href="/quotes" className="text-primary hover:underline">
                  Manage in Quote Library →
                </Link>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Collaborator Modal */}
      <Dialog open={collabModalOpen} onOpenChange={setCollabModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Collaborators</DialogTitle>
            <DialogDescription>
              Invite your partner or wedding planner to manage the budget together.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="flex gap-2">
              <div className="flex-1 space-y-2">
                <Label htmlFor="email" className="text-xs uppercase font-bold text-muted-foreground">Email</Label>
                <Input
                  id="email"
                  placeholder="partner@email.com"
                  value={collabEmail}
                  onChange={(e) => setCollabEmail(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <div className="w-32 space-y-2">
                <Label htmlFor="role" className="text-xs uppercase font-bold text-muted-foreground">Role</Label>
                <select
                  id="role"
                  className="w-full h-10 px-3 py-2 rounded-xl border border-input bg-background text-sm"
                  value={collabRole}
                  onChange={(e) => setCollabRole(e.target.value)}
                >
                  {COLLABORATOR_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <Button onClick={addCollaborator} className="self-end h-10 rounded-xl px-4">
                Invite
              </Button>
            </div>

            <div className="space-y-3">
              <p className="text-xs uppercase font-bold text-muted-foreground">Active Members</p>
              <div className="space-y-2">
                {collaborators.map((c) => (
                  <div key={c.email} className="flex justify-between items-center p-3 rounded-xl bg-muted/30 border border-border/50">
                    <div>
                      <p className="text-sm font-semibold">{c.email}</p>
                      <p className="text-[10px] text-muted-foreground uppercase font-bold">{c.role}</p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => removeCollaborator(c.email)} className="h-8 w-8 text-muted-foreground hover:text-destructive">
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}

// ─── Spreadsheet view ────────────────────────────────────────────────────────

interface SpreadsheetViewProps {
  onOpenQuote?: (quoteId: string) => void;
  categories: CategoryShape[];
  catTargets: Record<string, number>;
  catEditVal: Record<string, string>;
  catLocked: Record<string, boolean>;
  setCatEditVal: (updater: (prev: Record<string, string>) => Record<string, string>) => void;
  onUnlock: (name: string) => void;
  onLock: (name: string) => void;
  expandedCats: string[];
  onToggleRow: (name: string) => void;
  apiVendors: ApiVendor[];
  useApi: boolean;
  demoGuard: () => boolean;
  selectedItems: Set<string>;
  onToggleItem: (id: string) => void;
  onDeleteItem: (id: string) => void;
  isDeleting: boolean;
  quotesByCategory: Map<string, ServerQuote[]>;
  onUploadForCategory: (file: File, categoryName: string, vendorHint: string, currencyHint: string) => void;
  onAnalyzeManualForCategory: (quoteText: string, vendorHint: string, category: string, quotedAmount: number | null, currencyHint: string) => void;
  uploadingCategory: string | null;
  onUpdateAmountPaid: (itemId: string, amountPaid: number) => void;
  onRenameQuote: (quoteId: string, vendorName: string) => void;
  onUpdateQuoteTotal: (quoteId: string, adjustedTotal: number) => void;
}

type RowStatus = "paid" | "in_progress" | "pending" | "not_started";

function deriveRowStatus(cat: CategoryShape): RowStatus {
  if (cat.items.length === 0) return "not_started";
  const allPaid = cat.items.every((i) => (i.amountPaid ?? 0) >= i.cost && i.cost > 0);
  if (allPaid) return "paid";
  const anyPaid = cat.items.some((i) => (i.amountPaid ?? 0) > 0);
  return anyPaid ? "in_progress" : "pending";
}

const ROW_STATUS_LABEL: Record<RowStatus, string> = {
  paid: "Paid",
  in_progress: "In progress",
  pending: "Pending",
  not_started: "Not started",
};

const ROW_STATUS_STYLE: Record<RowStatus, string> = {
  paid: "bg-emerald-100 text-emerald-700 border border-emerald-200",
  in_progress: "bg-blue-100 text-blue-700 border border-blue-200",
  pending: "bg-amber-100 text-amber-700 border border-amber-200",
  not_started: "bg-muted text-muted-foreground border border-border",
};

function SpreadsheetView({
  categories,
  catTargets,
  catEditVal,
  catLocked,
  setCatEditVal,
  onUnlock,
  onLock,
  expandedCats,
  onToggleRow,
  apiVendors: _apiVendors,
  useApi,
  demoGuard,
  onOpenQuote,
  selectedItems,
  onToggleItem,
  onDeleteItem,
  isDeleting,
  quotesByCategory,
  onUploadForCategory,
  onAnalyzeManualForCategory,
  uploadingCategory,
  onUpdateAmountPaid,
  onRenameQuote,
  onUpdateQuoteTotal,
}: SpreadsheetViewProps) {
  if (categories.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-8 text-center text-sm text-muted-foreground">
        No budget categories yet.
      </div>
    );
  }
  const COL_COUNT = 5;
  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-muted-foreground">
          <tr>
            <th className="text-left font-bold uppercase tracking-widest text-[10px] px-5 py-3 w-10"></th>
            <th className="text-left font-bold uppercase tracking-widest text-[10px] px-5 py-3">Category</th>
            <th className="text-right font-bold uppercase tracking-widest text-[10px] px-5 py-3">Spent / target</th>
            <th className="text-center font-bold uppercase tracking-widest text-[10px] px-5 py-3">Status</th>
            <th className="px-3 py-3 w-12"></th>
          </tr>
        </thead>
        {categories.map((cat) => {
          const target = catTargets[cat.name] ?? cat.target;
          const locked = catLocked[cat.name];
          const editVal = catEditVal[cat.name] ?? String(target);
          const expanded = expandedCats.includes(cat.name);
          const rowStatus = deriveRowStatus(cat);
          return (
            <tbody key={cat.name}>
              <tr
                className="border-t border-border hover:bg-muted/20 cursor-pointer transition-colors"
                onClick={() => onToggleRow(cat.name)}
              >
                <td className="px-5 py-3 text-muted-foreground">
                  {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </td>
                <td className="px-5 py-3 align-top">
                  <div className="font-medium text-foreground">{cat.name}</div>
                </td>
                <td className="px-5 py-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-baseline justify-end gap-1.5 flex-wrap">
                    <span className="text-muted-foreground font-normal tabular-nums">
                      ${cat.actual.toLocaleString()}
                    </span>
                    <span className="text-muted-foreground/50 font-normal select-none">/</span>
                    {locked ? (
                      <span className="font-bold text-foreground tabular-nums">${target.toLocaleString()}</span>
                    ) : (
                      <Input
                        className="h-8 w-[7.5rem] text-sm text-right font-bold text-foreground px-2 bg-muted border-primary/20 inline-block align-baseline"
                        value={editVal}
                        onChange={(e) => setCatEditVal((prev) => ({ ...prev, [cat.name]: e.target.value }))}
                        onBlur={() => onLock(cat.name)}
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => { if (e.key === "Enter") onLock(cat.name); }}
                        autoFocus
                      />
                    )}
                  </div>
                </td>
                <td className="px-5 py-3 text-center">
                  <span className={`text-[10px] font-bold uppercase tracking-widest rounded-full px-2.5 py-1 ${ROW_STATUS_STYLE[rowStatus]}`}>
                    {ROW_STATUS_LABEL[rowStatus]}
                  </span>
                </td>
                <td className="px-3 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => (locked ? onUnlock(cat.name) : onLock(cat.name))}
                    className="p-1.5 rounded-full hover:bg-muted transition-colors text-primary/40 hover:text-primary"
                    title={locked ? "Edit target" : "Lock target"}
                  >
                    {locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4 text-amber-600" />}
                  </button>
                </td>
              </tr>
              {expanded && (
                <tr className="bg-muted/20 border-t border-border">
                  <td colSpan={COL_COUNT} className="px-5 py-5">
                    <div className="space-y-5 max-w-4xl">
                      {/* Flat upload row — no card background, sits in the row */}
                      <QuoteUploadRow
                        categoryName={cat.name}
                        useApi={useApi}
                        demoGuard={demoGuard}
                        onUpload={onUploadForCategory}
                        onAnalyzeManual={onAnalyzeManualForCategory}
                        isUploading={uploadingCategory === cat.name}
                      />

                      {/* One card per saved quote in this category */}
                      {(() => {
                        const matching = (quotesByCategory.get(cat.name.trim().toLowerCase()) ?? [])
                          .slice()
                          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
                        if (matching.length === 0) {
                          return <CategoryVendorTips tip={getVendorTipByCategoryName(cat.name)} />;
                        }
                        return (
                          <div className="space-y-3">
                            {matching.map((q) => {
                              const linkedItem = cat.items.find((i) => i.quoteId === q.id);
                              return (
                                <QuoteCard
                                  key={q.id}
                                  quote={q}
                                  linkedItem={linkedItem}
                                  categoryName={cat.name}
                                  selected={!!(linkedItem?.id && selectedItems.has(linkedItem.id))}
                                  onToggleSelect={() => linkedItem?.id && onToggleItem(linkedItem.id)}
                                  onDelete={() => linkedItem?.id && onDeleteItem(linkedItem.id)}
                                  onUpdateAmountPaid={(v) => linkedItem?.id && onUpdateAmountPaid(linkedItem.id, v)}
                                  onRename={(v) => onRenameQuote(q.id, v)}
                                  onUpdateTotal={(v) => onUpdateQuoteTotal(q.id, v)}
                                  onOpenAnalysis={() => onOpenQuote?.(q.id)}
                                  isDeleting={isDeleting}
                                />
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}


function CategoryVendorTips({ tip }: { tip: VendorTip | undefined }) {
  const [open, setOpen] = useState(false);
  if (!tip) return null;
  return (
    <div className="rounded-2xl border border-amber-200/60 bg-amber-50/40 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-amber-50/80 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="text-sm font-semibold text-foreground">What to watch out for — {tip.name}</span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>
      {open && (
        <div className="px-4 pb-4 pt-0 border-t border-amber-200/50 space-y-3 animate-in fade-in slide-in-from-top-1 duration-200">
          {tip.angles.map((angle, i) => (
            <div key={i} className="pt-3">
              <p className="text-sm font-semibold text-foreground leading-snug">{angle.title}</p>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{angle.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Per-category flat upload row ──────────────────────────────────────────

function friendlyVendorName(raw: string, categoryName: string): string {
  const v = (raw || "").trim();
  if (!v || /^unknown vendor$/i.test(v)) return `Untitled ${categoryName} quote`;
  return v;
}

// Categories supported by the manual-entry dropdown. Matches the analyzer's
// VENDOR_CATEGORIES (kept inline to avoid a cross-file refactor).
const MANUAL_VENDOR_CATEGORIES = [
  "Venue", "Catering", "Photography", "Videography",
  "Florals & Decor", "Attire", "Hair & Makeup", "Entertainment",
  "Transportation", "Officiant", "Cake & Desserts", "Other",
];

function QuoteUploadRow({
  categoryName,
  useApi,
  demoGuard,
  onUpload,
  onAnalyzeManual,
  isUploading,
}: {
  categoryName: string;
  useApi: boolean;
  demoGuard: () => boolean;
  onUpload: (file: File, categoryName: string, vendorHint: string, currencyHint: string) => void;
  onAnalyzeManual: (quoteText: string, vendorHint: string, category: string, quotedAmount: number | null, currencyHint: string) => void;
  isUploading: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [vendorHint, setVendorHint] = useState("");
  const [currencyHint, setCurrencyHint] = useState<string>(DEFAULT_CURRENCY);
  const [dragging, setDragging] = useState(false);

  // Manual-entry expander state.
  const [manualOpen, setManualOpen] = useState(false);
  const [manualVendor, setManualVendor] = useState("");
  const [manualCategory, setManualCategory] = useState(categoryName);
  const [manualAmount, setManualAmount] = useState("");
  const [manualText, setManualText] = useState("");
  // Keep the manual-category dropdown in sync with the parent category by
  // default — re-sync if the row's category changes underneath us.
  useEffect(() => { setManualCategory(categoryName); }, [categoryName]);

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!useApi) {
      demoGuard();
      return;
    }
    onUpload(file, categoryName, vendorHint, currencyHint);
    setVendorHint("");
  };

  const manualReady = manualText.trim().length > 0 || manualVendor.trim().length > 0;
  const submitManual = () => {
    if (!useApi) { demoGuard(); return; }
    if (!manualReady) return;
    const amt = parseInt((manualAmount || "").replace(/[^0-9]/g, ""), 10);
    onAnalyzeManual(
      manualText.trim(),
      manualVendor.trim(),
      manualCategory || categoryName,
      Number.isFinite(amt) && amt > 0 ? amt : null,
      currencyHint,
    );
    // Reset only after submit; keep the expander open so the user sees the
    // spinner / can recover from a transient error.
    setManualVendor("");
    setManualAmount("");
    setManualText("");
  };

  return (
    <div className="space-y-2">
      <input
        ref={fileRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp"
        className="hidden"
        onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }}
      />

      {/* Primary action — Upload-quote button on its own line, on top. */}
      <div className="flex items-center gap-2 flex-wrap">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="rounded-full gap-1.5 h-9"
          disabled={!useApi || isUploading}
          onClick={() => {
            if (!useApi) { demoGuard(); return; }
            fileRef.current?.click();
          }}
        >
          {isUploading ? (
            <><span className="w-3 h-3 rounded-full border-2 border-current border-t-transparent animate-spin" /> Analyzing…</>
          ) : (
            <><UploadCloud className="w-3.5 h-3.5" /> Upload quote</>
          )}
        </Button>
        <select
          value={currencyHint}
          onChange={(e) => setCurrencyHint(e.target.value)}
          disabled={!useApi || isUploading}
          className="h-9 rounded-md border border-input bg-background px-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
          title="Quote currency (default USD)"
        >
          {CURRENCY_OPTIONS.map((c) => (
            <option key={c.code} value={c.code}>{c.label}</option>
          ))}
        </select>
      </div>

      {/* Secondary affordances — vendor hint + drag target — stacked beneath. */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <Input
          type="text"
          placeholder="Vendor name (optional)"
          value={vendorHint}
          onChange={(e) => setVendorHint(e.target.value)}
          disabled={!useApi || isUploading}
          className="h-9 text-sm bg-transparent border-border/60 focus-visible:border-primary/50 sm:max-w-xs"
        />
        <span
          className={`hidden sm:inline-flex flex-1 items-center justify-center gap-2 text-xs text-muted-foreground italic px-3 py-2 rounded-md border border-dashed transition-colors ${
            dragging ? "border-primary/60 text-primary bg-primary/[0.04]" : "border-border/40"
          }`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
        >
          or drop a PDF / image here — we'll extract totals & flag hidden fees
        </span>
      </div>

      {/* Manual-entry expander — mirrors the analyzer's UX but compact. */}
      <div className="rounded-md border border-border/60 overflow-hidden bg-transparent">
        <button
          type="button"
          onClick={() => setManualOpen((v) => !v)}
          className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-muted/40 transition-colors"
        >
          <span className="text-xs font-medium text-muted-foreground">Or add details manually</span>
          {manualOpen
            ? <ChevronUp className="w-4 h-4 text-muted-foreground" />
            : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </button>
        {manualOpen && (
          <div className="px-3 pb-3 pt-1 border-t border-border/60 space-y-3 animate-in fade-in slide-in-from-top-1 duration-150">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Vendor name</Label>
                <Input
                  type="text"
                  placeholder="e.g. Grand Ballroom Events"
                  value={manualVendor}
                  onChange={(e) => setManualVendor(e.target.value)}
                  disabled={!useApi || isUploading}
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Vendor category</Label>
                <select
                  value={manualCategory}
                  onChange={(e) => setManualCategory(e.target.value)}
                  disabled={!useApi || isUploading}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                >
                  {MANUAL_VENDOR_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Quoted amount (optional)</Label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-sm text-muted-foreground">$</span>
                <Input
                  type="text"
                  inputMode="numeric"
                  placeholder="e.g. 12000"
                  value={manualAmount}
                  onChange={(e) => setManualAmount(e.target.value)}
                  disabled={!useApi || isUploading}
                  className="h-9 text-sm pl-7"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Quote text</Label>
              <Textarea
                placeholder="Paste the vendor's quote, pricing proposal, or email here…"
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                disabled={!useApi || isUploading}
                className="text-sm min-h-[60px] resize-none"
              />
            </div>
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                className="rounded-full gap-1.5 h-9"
                disabled={!useApi || isUploading || !manualReady}
                onClick={submitManual}
              >
                {isUploading
                  ? <><span className="w-3 h-3 rounded-full border-2 border-current border-t-transparent animate-spin" /> Analyzing…</>
                  : <>Analyze manual entry</>}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Single quote card (one per saved quote in the category) ───────────────

function QuoteCard({
  quote,
  linkedItem,
  categoryName,
  selected,
  onToggleSelect,
  onDelete,
  onUpdateAmountPaid,
  onRename,
  onUpdateTotal,
  onOpenAnalysis,
  isDeleting,
}: {
  quote: ServerQuote;
  linkedItem: LineItem | undefined;
  categoryName: string;
  selected: boolean;
  onToggleSelect: () => void;
  onDelete: () => void;
  onUpdateAmountPaid: (amount: number) => void;
  onRename: (vendorName: string) => void;
  onUpdateTotal: (amount: number) => void;
  onOpenAnalysis: () => void;
  isDeleting: boolean;
}) {
  const totalUsd = linkedItem?.cost ?? quote.adjustedTotal;
  const paidUsd = linkedItem?.amountPaid ?? 0;
  const fullyPaid = totalUsd > 0 && paidUsd >= totalUsd;
  const pct = totalUsd > 0 ? Math.min(100, Math.round((paidUsd / totalUsd) * 100)) : 0;
  const [paidDraft, setPaidDraft] = useState<string>(String(paidUsd || ""));
  useEffect(() => { setPaidDraft(String(paidUsd || "")); }, [paidUsd]);

  const [nameDraft, setNameDraft] = useState<string>(friendlyVendorName(quote.vendorName, categoryName));
  useEffect(() => { setNameDraft(friendlyVendorName(quote.vendorName, categoryName)); }, [quote.vendorName, categoryName]);

  const isForeign = !!quote.currency && quote.currency !== "USD";

  const commitName = () => {
    const trimmed = nameDraft.trim();
    if (trimmed && trimmed !== friendlyVendorName(quote.vendorName, categoryName)) {
      onRename(trimmed);
    }
  };

  const commitPaid = () => {
    const n = parseInt(paidDraft.replace(/[^0-9]/g, ""), 10);
    const clean = Number.isFinite(n) && n >= 0 ? n : 0;
    if (clean !== paidUsd) onUpdateAmountPaid(clean);
  };

  // Inline-edit for the Total. Click on the `$X` swaps in an input; commit
  // posts to the quote (server cascades the linked item's cost if unpaid).
  const [editingTotal, setEditingTotal] = useState(false);
  const [totalDraft, setTotalDraft] = useState<string>(String(totalUsd || ""));
  useEffect(() => { setTotalDraft(String(totalUsd || "")); }, [totalUsd]);
  const totalInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editingTotal) {
      totalInputRef.current?.focus();
      totalInputRef.current?.select();
    }
  }, [editingTotal]);
  const commitTotal = () => {
    const n = parseInt(totalDraft.replace(/[^0-9]/g, ""), 10);
    const clean = Number.isFinite(n) && n >= 0 ? n : 0;
    if (clean !== totalUsd) onUpdateTotal(clean);
    setEditingTotal(false);
  };

  // First 2-line preview of summary (browser handles overflow via line-clamp).
  const summaryPreview = (quote.summary || "").trim();

  return (
    <div
      className={`group rounded-2xl border bg-card transition-colors ${
        selected ? "border-primary/40 bg-primary/[0.04]" : "border-border"
      }`}
    >
      {/* Header: select + vendor name + amounts + delete */}
      <div className="flex items-start gap-3 px-4 pt-4">
        <Checkbox
          checked={selected}
          onCheckedChange={onToggleSelect}
          disabled={isDeleting}
          className="mt-1"
          aria-label="Select quote"
        />
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
            <Input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
              className="h-8 px-2 py-0 text-base font-semibold border-transparent hover:border-border focus-visible:border-primary/60 bg-transparent shadow-none"
            />
          </div>
          {quote.fileName && (
            <p className="text-xs text-muted-foreground pl-6 truncate">{quote.fileName}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onDelete}
          disabled={isDeleting}
          className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive p-1 rounded disabled:opacity-30"
          title="Remove this quote from the budget"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Amounts row */}
      <div className="px-4 pt-3 grid grid-cols-2 gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Total</p>
          {editingTotal ? (
            <div className="flex items-center gap-1 mt-0.5">
              <span className="text-muted-foreground text-xl">$</span>
              <Input
                ref={totalInputRef}
                type="text"
                inputMode="numeric"
                value={totalDraft}
                onChange={(e) => setTotalDraft(e.target.value)}
                onBlur={commitTotal}
                onKeyDown={(e) => {
                  if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                  if (e.key === "Escape") { setTotalDraft(String(totalUsd || "")); setEditingTotal(false); }
                }}
                placeholder="0"
                className="h-9 text-xl font-serif font-bold"
                disabled={isDeleting}
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => !isDeleting && setEditingTotal(true)}
              disabled={isDeleting}
              className="text-xl font-serif font-bold text-foreground mt-0.5 hover:text-primary hover:underline decoration-dotted underline-offset-4 transition-colors disabled:opacity-50"
              title="Click to edit the total"
            >
              ${totalUsd.toLocaleString()}
            </button>
          )}
          {isForeign && !editingTotal && (
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {formatSourceCurrency(quote.adjustedTotalSource ?? quote.adjustedTotal, quote.currency)}
            </p>
          )}
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Amount paid</p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-muted-foreground">$</span>
            <Input
              type="text"
              inputMode="numeric"
              value={paidDraft}
              onChange={(e) => setPaidDraft(e.target.value)}
              onBlur={commitPaid}
              onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
              placeholder="0"
              className="h-9 text-base font-semibold"
              disabled={isDeleting}
            />
            {fullyPaid && (
              <Badge className="bg-green-100 text-green-800 border-green-200 text-[10px] font-bold py-0.5 px-2">PAID</Badge>
            )}
          </div>
          {totalUsd > 0 && (
            <div className="mt-2 h-1 rounded-full bg-muted overflow-hidden">
              <div
                className={`h-full ${fullyPaid ? "bg-emerald-500" : "bg-primary"}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Insights snippet + Open full analysis */}
      <div className="px-4 pt-3 pb-4 mt-3 border-t border-border/60">
        {summaryPreview ? (
          <p className="text-sm text-foreground leading-relaxed line-clamp-2">{summaryPreview}</p>
        ) : (
          <p className="text-xs text-muted-foreground italic">Analyze in progress — open full analysis for tips & benchmarks.</p>
        )}
        <div className="mt-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenAnalysis}
            className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
          >
            Open full analysis →
          </button>
          {Array.isArray(quote.tips) && quote.tips.length > 0 && (
            <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
              {quote.tips.length} tip{quote.tips.length === 1 ? "" : "s"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
