import { useState, type ElementType } from "react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { GoogleConnect } from "@/components/GoogleConnect";
import { BUDGET_CATEGORY_DEFS, DEFAULT_ENABLED_CATEGORY_IDS } from "@/lib/budget-categories";
import {
  Sparkles, MapPin, Users, CheckCircle2, Building2, Plus, Trash2,
  AlertCircle, Lightbulb,
} from "lucide-react";

function highlightDollars(s: string): React.ReactNode[] {
  // Matches $123, $1,234, $42K, ranges like $300-$400, $48K-$64K, with optional /unit suffix.
  const re = /\$\d[\d,.]*(?:K)?(?:\/[a-z]+)?(?:[-–]\$?\d[\d,.]*(?:K)?(?:\/[a-z]+)?)?/g;
  const out: React.ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(s)) !== null) {
    if (match.index > last) out.push(s.slice(last, match.index));
    out.push(
      <strong key={`${match.index}-${match[0]}`} className="font-semibold text-foreground">
        {match[0]}
      </strong>,
    );
    last = match.index + match[0].length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

// ─── Types ────────────────────────────────────────────────────────────────────

type Flexibility = "strict" | "moderate" | "flexible";
type WeddingStyle = "intimate" | "standard" | "premium" | "luxury";

interface VendorCategory {
  id: string;
  name: string;
  Icon: ElementType;
  enabled: boolean;
}

interface EventDay {
  id: string;
  name: string;
  guestCount: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const FLEXIBILITY_OPTIONS: { value: Flexibility; label: string; description: string }[] = [
  { value: "strict", label: "Strict", description: "Hard cap. Never go over." },
  { value: "moderate", label: "Moderate", description: "Stretch 10–15% for the right vendor." },
  { value: "flexible", label: "Flexible", description: "Target only. Open to adjustments." },
];

const STYLE_OPTIONS: { value: WeddingStyle; label: string; description: string }[] = [
  { value: "intimate", label: "Intimate", description: "Curated and cozy, 10–50 guests" },
  { value: "standard", label: "Standard", description: "Warm and memorable, classic execution" },
  { value: "premium", label: "Premium", description: "Elevated details, bespoke experience" },
  { value: "luxury", label: "Luxury", description: "No-compromise, world-class vendors" },
];

const EVENT_NAME_SUGGESTIONS = [
  "Mehendi", "Sangeet", "Baraat", "Reception", "Wedding Ceremony", "Welcome Dinner",
];

function initCategories(): VendorCategory[] {
  return BUDGET_CATEGORY_DEFS.map((c) => ({ ...c, enabled: DEFAULT_ENABLED_CATEGORY_IDS.has(c.id) }));
}

function newEventDay(): EventDay {
  return { id: Math.random().toString(36).slice(2), name: "", guestCount: "" };
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function Builder() {
  const [, setLocation] = useLocation();
  const { user, isDemoMode, openAuthModal } = useAuth();
  const useApi = !!user && !isDemoMode;
  const greetingName =
    user?.yourName && user?.partnerName
      ? `${user.yourName} & ${user.partnerName}`
      : user?.yourName || null;
  const [step, setStep] = useState(1);
  const TOTAL_STEPS = 4;
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 4 (review) — populated after step 3 calls the AI.
  interface DraftCategory { name: string; target: number; sortOrder: number; }
  interface BudgetAdvisorFeedback {
    summary: string;
    tips: string[];
    redFlags: string[];
    breakdownNotes: { category: string; note: string }[];
  }
  const [draftTotal, setDraftTotal] = useState<number>(0);
  const [draftCategories, setDraftCategories] = useState<DraftCategory[]>([]);
  const [feedback, setFeedback] = useState<BudgetAdvisorFeedback | null>(null);
  const [budgetMode, setBudgetMode] = useState<"ai" | "fallback" | null>(null);

  // Step 1 — Basics & budget
  const [locationVal, setLocationVal] = useState("");
  const [weddingDate, setWeddingDate] = useState("");
  const [isMultiEvent, setIsMultiEvent] = useState(false);
  const [eventDays, setEventDays] = useState<EventDay[]>([newEventDay()]);
  const [budget, setBudget] = useState("");
  const [flexibility, setFlexibility] = useState<Flexibility>("moderate");

  // Step 2 — Scale & vision
  const [guestCount, setGuestCount] = useState([125]);
  const [style, setStyle] = useState<WeddingStyle>("premium");
  const [vision, setVision] = useState("");

  // Step 3 — Vendors & extras
  const [categories, setCategories] = useState<VendorCategory[]>(initCategories);
  const [extraNotes, setExtraNotes] = useState("");

  const enabledCategories = categories.filter((c) => c.enabled);

  const toggleCategory = (id: string) => {
    setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c)));
  };

  const addEventDay = () => {
    if (eventDays.length >= 6) return;
    setEventDays((prev) => [...prev, newEventDay()]);
  };

  const removeEventDay = (id: string) => {
    setEventDays((prev) => prev.filter((e) => e.id !== id));
  };

  const updateEventDay = (id: string, updates: Partial<EventDay>) => {
    setEventDays((prev) => prev.map((e) => (e.id === id ? { ...e, ...updates } : e)));
  };

  const runGenerate = async () => {
    if (!useApi) {
      // Demo mode: skip the API and just show a deterministic preview built from STYLE_BASE_BUDGET-equivalent logic.
      const fallbackTotal = budget ? parseInt(budget.replace(/[^0-9]/g, ""), 10) : 0;
      const previewTotal = fallbackTotal > 0 ? fallbackTotal : 75000;
      const preview = enabledCategories.map((c, i) => ({
        name: c.name,
        target: Math.max(500, Math.round((previewTotal / enabledCategories.length) / 500) * 500),
        sortOrder: i,
      }));
      setDraftTotal(previewTotal);
      setDraftCategories(preview);
      setStep(4);
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const rawBudget = budget ? parseInt(budget.replace(/[^0-9]/g, ""), 10) : 0;
      const payload = {
        location: locationVal || undefined,
        weddingDate: weddingDate || undefined,
        isMultiEvent,
        events: isMultiEvent
          ? eventDays
              .filter((e) => e.name.trim() || e.guestCount.trim())
              .map((e) => ({ name: e.name, guestCount: e.guestCount }))
          : undefined,
        totalBudget: rawBudget > 0 ? rawBudget : undefined,
        flexibility,
        guestCount: guestCount[0],
        style,
        vision: vision || undefined,
        enabledCategories: enabledCategories.map((c) => ({ id: c.id, name: c.name })),
        extraNotes: extraNotes || undefined,
      };

      const res = await apiRequest("POST", "/api/ai/generate-budget", payload);
      const result = (await res.json()) as {
        mode?: "ai" | "fallback";
        totalBudget: number;
        categories: { name: string; target: number; sortOrder: number }[];
        feedback?: BudgetAdvisorFeedback | null;
      };

      setDraftTotal(result.totalBudget);
      setDraftCategories(result.categories);
      setFeedback(result.feedback ?? null);
      setBudgetMode(result.mode ?? "ai");
      setStep(4);
    } catch (err) {
      console.error("Failed to generate budget:", err);
      setError("Something went wrong generating your budget. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const confirmAndSave = async () => {
    if (!useApi) {
      if (weddingDate.trim()) {
        try {
          localStorage.setItem("wedagent_wedding_date", weddingDate.trim());
        } catch { /* ignore */ }
      }
      setLocation("/dashboard");
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      const cleanedCategories = draftCategories
        .map((c, i) => ({
          name: c.name,
          target: Math.max(500, Math.round((c.target || 0) / 500) * 500),
          sortOrder: i,
        }))
        .filter((c) => c.target > 0);

      // Total budget is always the sum of category targets — no separate
      // source of truth — so the dashboard's hero number can never drift from
      // the per-category numbers under it.
      const cleanedTotal = cleanedCategories.reduce((s, c) => s + c.target, 0);

      await apiRequest("PUT", "/api/budget", { totalBudget: cleanedTotal });
      await apiRequest("DELETE", "/api/budget/categories");
      if (cleanedCategories.length > 0) {
        await apiRequest("POST", "/api/budget/categories", cleanedCategories);
      }

      await queryClient.invalidateQueries({ queryKey: ["/api/budget"] });
      await queryClient.invalidateQueries({ queryKey: ["/api/budget/categories"] });
      await queryClient.invalidateQueries({ queryKey: ["/api/budget/items"] });

      if (weddingDate.trim()) {
        await apiRequest("PATCH", "/api/user", { weddingDate: weddingDate.trim() });
        await queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      }

      setLocation("/dashboard");
    } catch (err) {
      console.error("Failed to save budget:", err);
      setError("Something went wrong saving your budget. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const draftCategoryTotal = draftCategories.reduce((sum, c) => sum + (c.target || 0), 0);

  return (
    <Shell hideSidebar>
      <div className="max-w-3xl mx-auto p-4 md:p-8 py-12">
        {/* Header */}
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4 border border-primary/20">
            <Sparkles className="w-4 h-4" />
            Welcome to Unveil
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-primary mb-4 leading-tight font-serif">
            {greetingName ? `Let's start, ${greetingName}!` : "Let's get started!"}
          </h1>
          <p className="text-lg text-muted-foreground">
            A few quick questions and Unveil AI will build a personalized budget anchored on what matters to you.
          </p>
        </div>

        <Card className="border-border shadow-sm bg-card">
          <CardHeader className="bg-muted/30 border-b border-border">
            <div className="flex items-center gap-2 mb-4">
              {Array.from({ length: TOTAL_STEPS }, (_, i) => (
                <div
                  key={i}
                  className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                    i + 1 <= step ? "bg-blue" : "bg-muted"
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xl flex items-center gap-2">
                {step === 1 && (<><MapPin className="w-5 h-5 text-accent" /> The Basics</>)}
                {step === 2 && (<><Users className="w-5 h-5 text-accent" /> Scale & Vision</>)}
                {step === 3 && (<><Building2 className="w-5 h-5 text-accent" /> Vendors & Extras</>)}
                {step === 4 && (<><CheckCircle2 className="w-5 h-5 text-accent" /> Review & Confirm</>)}
              </CardTitle>
              <span className="text-sm text-muted-foreground">Step {step} of {TOTAL_STEPS}</span>
            </div>
          </CardHeader>

          <CardContent className="pt-8">
            {/* ── Step 1: Basics & Budget ── */}
            {step === 1 && (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="space-y-2">
                  <Label className="text-base">Where are you getting married?</Label>
                  <p className="text-sm text-muted-foreground">Location drives cost more than anything else.</p>
                  <Input
                    className="h-12 text-base"
                    placeholder="e.g. New York, NY or Austin, TX"
                    value={locationVal}
                    onChange={(e) => setLocationVal(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-base">Approximate Wedding Date</Label>
                  <p className="text-sm text-muted-foreground">Even a rough timeframe helps us account for seasonal pricing.</p>
                  <Input
                    className="h-12 text-base"
                    placeholder="e.g. June 2027 or Fall 2026"
                    value={weddingDate}
                    onChange={(e) => setWeddingDate(e.target.value)}
                  />
                </div>

                <div className="space-y-4 border border-border rounded-2xl p-5 bg-muted/20">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-base">Is this a multi-event celebration?</Label>
                      <p className="text-sm text-muted-foreground mt-1">
                        For cultural weddings with Mehendi, Sangeet, Baraat, and more.
                      </p>
                    </div>
                    <Switch checked={isMultiEvent} onCheckedChange={setIsMultiEvent} />
                  </div>

                  {isMultiEvent && (
                    <div className="space-y-3 pt-2 animate-in fade-in slide-in-from-top-2 duration-300">
                      <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Events (optional)</p>
                      {eventDays.map((event, idx) => (
                        <div key={event.id} className="bg-background border border-border rounded-xl p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold text-primary">Event {idx + 1}</span>
                            {eventDays.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeEventDay(event.id)}
                                className="text-muted-foreground hover:text-destructive transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <Label className="text-xs text-muted-foreground">Event Name</Label>
                              <div className="relative">
                                <Input
                                  className="h-9 text-sm"
                                  placeholder="e.g. Sangeet, Reception..."
                                  value={event.name}
                                  onChange={(e) => updateEventDay(event.id, { name: e.target.value })}
                                  list={`event-suggestions-${event.id}`}
                                />
                                <datalist id={`event-suggestions-${event.id}`}>
                                  {EVENT_NAME_SUGGESTIONS.map((s) => (
                                    <option key={s} value={s} />
                                  ))}
                                </datalist>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs text-muted-foreground">Estimated Guest Count</Label>
                              <Input
                                type="number"
                                className="h-9 text-sm"
                                placeholder="e.g. 80"
                                value={event.guestCount}
                                onChange={(e) => updateEventDay(event.id, { guestCount: e.target.value })}
                              />
                            </div>
                          </div>
                        </div>
                      ))}

                      {eventDays.length < 6 && (
                        <button
                          type="button"
                          onClick={addEventDay}
                          className="w-full flex items-center gap-2 justify-center border border-dashed border-border rounded-xl py-3 text-sm text-muted-foreground hover:border-primary/50 hover:text-primary transition-all"
                        >
                          <Plus className="w-4 h-4" />
                          Add Another Event
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label className="text-base">
                    Total Budget{" "}
                    <span className="text-muted-foreground text-sm font-normal">(optional)</span>
                  </Label>
                  <p className="text-sm text-muted-foreground">If you have a number in mind, this anchors the whole plan.</p>
                  <div className="relative">
                    <span className="absolute left-4 top-3.5 text-muted-foreground">$</span>
                    <Input
                      type="number"
                      className="h-12 pl-8 text-base"
                      placeholder="65,000"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="text-base">Budget Flexibility</Label>
                  <p className="text-sm text-muted-foreground">How firm is your number?</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {FLEXIBILITY_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setFlexibility(opt.value)}
                        className={`text-left p-4 rounded-xl border-2 transition-all ${
                          flexibility === opt.value
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/30"
                        }`}
                      >
                        <div className="font-semibold text-sm text-primary mb-1">{opt.label}</div>
                        <div className="text-xs text-muted-foreground leading-snug">{opt.description}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ── Step 2: Scale & Vision ── */}
            {step === 2 && (
              <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="space-y-4">
                  <div className="flex justify-between items-end">
                    <div>
                      <Label className="text-base">Expected Guest Count</Label>
                      <p className="text-sm text-muted-foreground mt-1">Every guest is a plate, a chair, and an invitation.</p>
                    </div>
                    <span className="text-3xl font-serif font-bold text-primary">{guestCount[0]}</span>
                  </div>
                  <Slider
                    defaultValue={[125]}
                    max={300}
                    min={10}
                    step={5}
                    value={guestCount}
                    onValueChange={setGuestCount}
                    className="py-4"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>10 (micro)</span>
                    <span>150 (mid-size)</span>
                    <span>300+ (grand)</span>
                  </div>
                </div>

                <div className="space-y-3 border-t border-border pt-6">
                  <Label className="text-base">Wedding Style</Label>
                  <p className="text-sm text-muted-foreground">This shapes vendor tier, aesthetic scope, and allocation strategy.</p>
                  <div className="grid grid-cols-2 gap-3">
                    {STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setStyle(opt.value)}
                        className={`text-left p-4 rounded-xl border-2 transition-all ${
                          style === opt.value
                            ? "border-primary bg-primary/5 ring-1 ring-primary"
                            : "border-border hover:border-primary/30"
                        }`}
                      >
                        <div className="font-semibold text-primary mb-1">{opt.label}</div>
                        <div className="text-xs text-muted-foreground">{opt.description}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-border pt-6">
                  <Label className="text-base">Describe Your Vision</Label>
                  <p className="text-sm text-muted-foreground">In your own words, what does the day feel and look like?</p>
                  <Textarea
                    className="resize-none min-h-[100px] text-base"
                    placeholder={`"A warm garden ceremony at golden hour, followed by an intimate dinner. Candles everywhere, fresh flowers, very personal."`}
                    value={vision}
                    onChange={(e) => setVision(e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* ── Step 3: Vendors & Extras ── */}
            {step === 3 && (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
                <div>
                  <Label className="text-base">Which vendors are you planning to hire?</Label>
                  <p className="text-sm text-muted-foreground mt-1">Toggle on the ones you want included. We'll allocate budget to each.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {categories.map((cat) => (
                    <div
                      key={cat.id}
                      className={`flex items-center justify-between rounded-xl border-2 px-3 py-2.5 transition-all ${
                        cat.enabled ? "border-primary/40 bg-primary/[0.03]" : "border-border"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <cat.Icon className="w-4 h-4 text-muted-foreground" />
                        <span className="text-sm font-medium">{cat.name}</span>
                      </div>
                      <Switch checked={cat.enabled} onCheckedChange={() => toggleCategory(cat.id)} />
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  {enabledCategories.length} of {categories.length} selected
                </p>

                <div className="space-y-2 border-t border-border pt-6">
                  <Label className="text-base">
                    Anything else you want us to know before we generate your budget?{" "}
                    <span className="text-muted-foreground text-sm font-normal">(optional)</span>
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Family contributions, vendors you've already booked, must-haves, hard nos. Anything.
                  </p>
                  <Textarea
                    className="resize-none min-h-[100px] text-base"
                    placeholder="e.g. We've already booked our photographer for $4,500. Open bar is non-negotiable. Skip the favors."
                    value={extraNotes}
                    onChange={(e) => setExtraNotes(e.target.value)}
                  />
                </div>

                {error && (
                  <p className="text-sm text-destructive">{error}</p>
                )}
              </div>
            )}

            {/* ── Step 4: Review & Confirm ── */}
            {step === 4 && (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
                <div>
                  <Label className="text-base">Does this budget feel right?</Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    We built this from your answers. Adjust any number you'd like before saving — you can always edit it later from the dashboard.
                  </p>
                </div>

                {budgetMode === "fallback" && (
                  <div className="rounded-lg border border-amber-300/60 bg-amber-50/50 px-3 py-2 text-xs text-amber-900">
                    Used a baseline allocation — the AI advisor wasn't available. The numbers are reasonable starting points; adjust any of them below.
                  </div>
                )}

                <div className="rounded-2xl border border-primary/20 bg-primary/[0.03] p-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Total Budget</p>
                    <p className="text-xs text-muted-foreground mt-1">Auto-updates from category sums below</p>
                  </div>
                  <p className="text-2xl font-serif font-bold text-primary">
                    ${draftCategoryTotal.toLocaleString()}
                  </p>
                </div>

                {/* AI advisor feedback (best-effort; only renders when present) */}
                {feedback && (feedback.summary || feedback.tips.length > 0 || feedback.redFlags.length > 0) && (
                  <div className="rounded-2xl border border-amber-200/70 bg-amber-50/40 p-6 space-y-5">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      <p className="text-sm font-semibold text-foreground tracking-tight">Reality check</p>
                    </div>
                    {feedback.summary && (
                      <p className="text-[13px] leading-[1.6] text-foreground/85">{feedback.summary}</p>
                    )}
                    {feedback.redFlags.length > 0 && (
                      <>
                        <div className="h-px bg-amber-200/70" />
                        <div className="space-y-2.5">
                          <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">Risks</p>
                          <ul className="space-y-2">
                            {feedback.redFlags.map((f, i) => (
                              <li key={i} className="flex gap-2.5 text-[13px] leading-[1.55] text-foreground">
                                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                <span>{highlightDollars(f)}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </>
                    )}
                    {feedback.tips.length > 0 && (
                      <>
                        <div className="h-px bg-amber-200/70" />
                        <div className="space-y-2.5">
                          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Suggestions</p>
                          <ul className="space-y-2">
                            {feedback.tips.map((t, i) => (
                              <li key={i} className="flex gap-2.5 text-[13px] leading-[1.55] text-foreground">
                                <Lightbulb className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                                <span>{highlightDollars(t)}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </>
                    )}
                  </div>
                )}

                <div className="rounded-2xl border border-border bg-card divide-y divide-border">
                  {draftCategories.length === 0 ? (
                    <p className="text-sm text-muted-foreground italic p-6 text-center">
                      No categories yet. Go back and select at least one vendor.
                    </p>
                  ) : (
                    draftCategories.map((cat, idx) => {
                      const note = feedback?.breakdownNotes?.find((n) => n.category === cat.name)?.note;
                      return (
                        <div key={cat.name} className="px-5 py-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-medium text-sm">{cat.name}</span>
                            <div className="relative">
                              <span className="absolute left-3 top-2 text-muted-foreground text-sm">$</span>
                              <Input
                                type="number"
                                step={500}
                                min={0}
                                className="h-9 w-32 pl-6 text-right text-sm font-bold"
                                value={cat.target || ""}
                                onChange={(e) => {
                                  const v = parseInt(e.target.value || "0", 10) || 0;
                                  setDraftCategories((prev) => prev.map((c, i) => i === idx ? { ...c, target: v } : c));
                                }}
                              />
                            </div>
                          </div>
                          {note && (
                            <p className="text-xs text-muted-foreground italic leading-snug pl-0.5">{note}</p>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {useApi && (
                  <div className="rounded-2xl border border-border bg-muted/20 p-5">
                    <p className="text-sm font-semibold text-foreground mb-1">Connect Google Drive <span className="text-xs font-normal text-muted-foreground">(optional)</span></p>
                    <p className="text-xs text-muted-foreground mb-4">
                      We can keep a CSV backup of your budget in your Drive.
                    </p>
                    <GoogleConnect compact />
                  </div>
                )}

                {error && (
                  <p className="text-sm text-destructive">{error}</p>
                )}
              </div>
            )}

            {/* Create account nudge (demo/guest mode only, shown on review step) */}
            {step === TOTAL_STEPS && isDemoMode && (
              <div className="mt-6 rounded-xl border border-primary/20 bg-primary/5 p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-foreground">Save your budget</p>
                  <p className="text-xs text-muted-foreground">Create a free account to keep your progress.</p>
                </div>
                <Button
                  size="sm"
                  onClick={openAuthModal}
                  className="rounded-full shrink-0 text-white border-0"
                  style={{ backgroundColor: "hsl(216 54% 54%)" }}
                >
                  Create an account
                </Button>
              </div>
            )}

            {/* Navigation */}
            <div className="pt-8 border-t border-border mt-8 flex justify-between items-center">
              <Button
                variant="ghost"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                disabled={step === 1 || isSaving}
                className="text-muted-foreground"
              >
                Back
              </Button>
              <Button
                size="lg"
                className="rounded-full px-8"
                disabled={
                  isSaving ||
                  (step === 3 && enabledCategories.length === 0) ||
                  (step === 4 && draftCategories.length === 0)
                }
                onClick={() => {
                  if (step < 3) setStep((s) => s + 1);
                  else if (step === 3) runGenerate();
                  else confirmAndSave();
                }}
              >
                {step < 3 && "Continue"}
                {step === 3 && (
                  isSaving
                    ? "Generating…"
                    : (
                      <span className="inline-flex items-center gap-2">
                        <Sparkles className="w-4 h-4" />
                        Generate My Budget
                      </span>
                    )
                )}
                {step === 4 && (
                  isSaving
                    ? "Saving…"
                    : (
                      <span className="inline-flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4" />
                        Save & Continue
                      </span>
                    )
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {step === 3 && enabledCategories.length === 0 && (
          <p className="text-xs text-muted-foreground mt-3 text-right">
            Toggle on at least one vendor to generate a budget.
          </p>
        )}
      </div>
    </Shell>
  );
}
