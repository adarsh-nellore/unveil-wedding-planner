import { useState } from "react";
import { Link } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowRight, ClipboardList, Building2, Users, FileText,
  Calculator, NotebookPen, Home, Sparkles,
  Calendar, DollarSign, Send,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { AITipsCard } from "@/components/AITipsCard";
import { getSavingsTips } from "@/lib/ai-helper";
import { useQuery } from "@tanstack/react-query";

// ─── Demo data ────────────────────────────────────────────────────────────────

const WEDDING_DATE = new Date("2027-06-14");
const daysUntil = Math.ceil((WEDDING_DATE.getTime() - Date.now()) / (1000 * 60 * 60 * 24));

const BUDGET_CATEGORIES = [
  { name: "Venue", spent: 12000, target: 12000, status: "on_target" },
  { name: "Catering", spent: 20500, target: 18000, status: "over" },
  { name: "Photography", spent: 2500, target: 5000, status: "under" },
  { name: "Videography", spent: 3000, target: 4500, status: "under" },
  { name: "Florals & Decor", spent: 0, target: 5000, status: "pending" },
  { name: "Attire", spent: 3800, target: 3500, status: "over" },
  { name: "Hair & Makeup", spent: 1000, target: 1200, status: "under" },
  { name: "Entertainment", spent: 6000, target: 6000, status: "on_target" },
];

const UPCOMING_PAYMENTS = [
  { date: "Mar 15", label: "DJ Final Balance", amount: "$3,000", urgent: true },
  { date: "Apr 02", label: "Catering 50% Milestone", amount: "$6,250", urgent: false },
  { date: "May 20", label: "Florist Retainer", amount: "$1,500", urgent: false },
];

const UPCOMING_TASKS = [
  { label: "Book florist & decor", timeframe: "3–6 months" },
  { label: "Book entertainment (band or DJ)", timeframe: "3–6 months" },
  { label: "Finalize guest list & send invitations", timeframe: "3–6 months" },
  { label: "Schedule cake tastings", timeframe: "3–6 months" },
  { label: "Final dress fitting", timeframe: "1–3 months" },
];

const FOCUS_OF_WEEK = {
  title: "Lock in your florist",
  description: "You're in the 3–6 month window — this is prime time to book florals before availability fills up. Get at least 2 quotes before signing.",
  action: "View Vendor Tips",
  href: "/vendors",
};

const QUICK_ACTIONS = [
  { href: "/dashboard", label: "Budget Dashboard", icon: DollarSign },
  { href: "/planning", label: "Milestones", icon: ClipboardList },
  { href: "/vendors", label: "Vendors", icon: Building2 },
  { href: "/quote-normalizer", label: "Quote Analysis", icon: FileText },
  { href: "/guests", label: "Guest List", icon: Users },
  { href: "/notes", label: "Notes", icon: NotebookPen },
  { href: "/builder", label: "Budget Builder", icon: Calculator },
];

const AI_TIPS = getSavingsTips();

const MOODS = [
  { value: "excited", label: "Excited" },
  { value: "calm", label: "Calm" },
  { value: "meh", label: "Meh" },
  { value: "stressed", label: "Stressed" },
];

const MOOD_RESPONSES: Record<string, string> = {
  excited: "Love that energy! Everything is coming together beautifully.",
  calm: "That's the spirit — steady and confident. You've got this.",
  meh: "Totally valid. Wedding planning has its slow days. What can we tackle today?",
  stressed: "Take a breath — you're not alone. Let's break it into small steps together.",
};

const TASK_STATUSES = ["To Do", "In Progress", "Done"] as const;

// ─── Component ────────────────────────────────────────────────────────────────

// ─── API types ────────────────────────────────────────────────────────────────

type ApiCategory = { id: string; name: string; target: number; sortOrder: number };
type ApiItem = { id: string; categoryId: string; name: string; cost: number; paid: boolean };
type ApiPayment = { id: string; date: string; label: string; amount: string; paid: boolean; sortOrder: number };
type ApiMilestone = { id: string; label: string; timeframe: string; done: boolean; sortOrder: number };

export default function AppHome() {
  const { user, isDemoMode } = useAuth();
  const useApi = !!user && !isDemoMode;

  const { data: apiCategories = [] } = useQuery<ApiCategory[]>({
    queryKey: ["/api/budget/categories"],
    enabled: useApi,
  });

  const { data: apiItems = [] } = useQuery<ApiItem[]>({
    queryKey: ["/api/budget/items"],
    enabled: useApi,
  });

  const { data: apiPayments = [] } = useQuery<ApiPayment[]>({
    queryKey: ["/api/payments"],
    enabled: useApi,
  });

  const { data: apiMilestones = [] } = useQuery<ApiMilestone[]>({
    queryKey: ["/api/milestones"],
    enabled: useApi,
  });

  const liveBudgetCategories = apiCategories.map((cat) => {
    const spent = apiItems
      .filter((i) => i.categoryId === cat.id)
      .reduce((sum, i) => sum + i.cost, 0);
    const status: "over" | "under" | "on_target" | "pending" =
      spent === 0 ? "pending" :
      spent > cat.target ? "over" :
      spent === cat.target ? "on_target" : "under";
    return { name: cat.name, spent, target: cat.target, status };
  });

  function parsePaymentDate(s: string): number {
    let d = new Date(s);
    if (!isNaN(d.getTime())) return d.getTime();
    const thisYear = new Date().getFullYear();
    d = new Date(`${s} ${thisYear}`);
    if (!isNaN(d.getTime())) return d.getTime();
    d = new Date(`${s} ${thisYear + 1}`);
    if (!isNaN(d.getTime())) return d.getTime();
    return 0;
  }

  const liveUpcomingPayments = apiPayments
    .filter((p) => !p.paid)
    .sort((a, b) => {
      const da = parsePaymentDate(a.date);
      const db2 = parsePaymentDate(b.date);
      if (da && db2) return da - db2;
      return a.sortOrder - b.sortOrder;
    })
    .slice(0, 3)
    .map((p) => ({ date: p.date, label: p.label, amount: p.amount, urgent: false }));

  const nextMilestone = [...apiMilestones].sort((a, b) => a.sortOrder - b.sortOrder).find((m) => !m.done);
  const liveFocusOfWeek = nextMilestone
    ? {
        title: nextMilestone.label,
        description: "This is your next planning milestone — staying on top of it keeps your timeline on track.",
        action: "View Planning",
        href: "/planning",
      }
    : {
        title: "You're all caught up!",
        description: "All milestones are complete. Check your vendor list or review the budget dashboard.",
        action: "View Dashboard",
        href: "/dashboard",
      };

  const budgetCategoriesToShow = useApi ? liveBudgetCategories : BUDGET_CATEGORIES;
  const paymentsToShow = useApi ? liveUpcomingPayments : UPCOMING_PAYMENTS;
  const focusToShow = useApi ? liveFocusOfWeek : FOCUS_OF_WEEK;

  const completedMilestones = useApi ? apiMilestones.filter((m) => m.done).length : 3;
  const totalMilestones = useApi ? apiMilestones.length : 20;
  const isOnTrack = budgetCategoriesToShow.every((c) => c.status !== "over");

  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [feelingInput, setFeelingInput] = useState("");
  const [feelingSubmitted, setFeelingSubmitted] = useState(false);
  const [taskStatuses, setTaskStatuses] = useState<Record<number, string>>(() =>
    Object.fromEntries(UPCOMING_TASKS.map((_, i) => [i, "To Do"]))
  );

  const handleFeelingSubmit = () => {
    if (!feelingInput.trim() && !selectedMood) return;
    setFeelingSubmitted(true);
  };

  return (
    <Shell>
      <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-8 animate-in fade-in duration-700">

        {/* ── Header ── */}
        <section className="relative overflow-hidden rounded-3xl bg-blue-soft p-8 text-foreground shadow-2xl">
          <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-accent/10 to-transparent pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-3 opacity-70">
                <Home className="w-4 h-4" />
                <span className="text-sm uppercase tracking-wider font-semibold">Main</span>
              </div>
              <h1 className="text-4xl md:text-5xl font-bold font-serif">{user?.yourName?.split(" ")[0] || "Partner 1"} & {user?.partnerName?.split(" ")[0] || "Partner 2"}</h1>
              <div className="flex items-center gap-2 mt-3 opacity-80">
                <Calendar className="w-4 h-4 shrink-0" />
                <span className="text-lg">{daysUntil} days to go · June 14, 2027</span>
              </div>
            </div>
            <div className={cn(
              "rounded-2xl px-6 py-4 backdrop-blur-sm",
              isOnTrack
                ? "bg-emerald-400/20 border border-emerald-300/40"
                : "bg-amber-400/20 border border-amber-300/40"
            )}>
              <div className="flex items-center gap-2 mb-1">
                <span className={cn("w-2 h-2 rounded-full inline-block shrink-0", isOnTrack ? "bg-emerald-400" : "bg-amber-400")} />
                <span className="text-sm font-semibold opacity-90">
                  {isOnTrack ? "You're on track!" : "Needs attention"}
                </span>
              </div>
              <p className="text-xs opacity-70 leading-relaxed max-w-[200px]">
                {totalMilestones > 0
                  ? `${completedMilestones} of ${totalMilestones} milestones done.${nextMilestone ? ` Next: ${nextMilestone.label.toLowerCase()}.` : " All done!"}`
                  : "Start building your plan in Milestones."}
              </p>
            </div>
          </div>
        </section>

        {/* ── Focus of the Week ── */}
        <section className="bg-muted/40 border border-border rounded-2xl p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Focus of the Week</p>
              <h2 className="text-xl font-serif font-bold text-foreground">{focusToShow.title}</h2>
              <p className="text-sm text-muted-foreground leading-relaxed max-w-xl">
                {focusToShow.description}
              </p>
            </div>
            <Link href={focusToShow.href}>
              <Button size="sm" className="rounded-full gap-1.5 shrink-0 whitespace-nowrap">
                {focusToShow.action} <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </section>

        {/* ── How are you feeling today? ── */}
        <section className="bg-card border border-border rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-muted-foreground" />
            <h2 className="font-serif font-bold text-lg text-foreground">How are you feeling today?</h2>
          </div>

          {feelingSubmitted ? (
            <div className="text-center py-4 space-y-2">
              <p className="text-sm text-muted-foreground leading-relaxed">
                {selectedMood
                  ? MOOD_RESPONSES[selectedMood]
                  : "Thanks for sharing — we're here whenever you need us."}
              </p>
              <button
                onClick={() => { setFeelingSubmitted(false); setSelectedMood(null); setFeelingInput(""); }}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors mt-2"
              >
                Share again
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Mood buttons */}
              <div className="flex gap-3">
                {MOODS.map((mood) => (
                  <button
                    key={mood.value}
                    onClick={() => setSelectedMood((prev) => prev === mood.value ? null : mood.value)}
                    className={cn(
                      "flex flex-col items-center gap-1 px-3 py-2.5 rounded-xl border transition-all flex-1 text-sm font-medium",
                      selectedMood === mood.value
                        ? "bg-primary/10 border-primary/40 scale-105"
                        : "border-border hover:bg-muted/50 hover:border-primary/20 text-muted-foreground"
                    )}
                  >
                    {mood.label}
                  </button>
                ))}
              </div>

              {/* Free-text input */}
              <div className="flex gap-2">
                <Input
                  placeholder="Or tell us more — anything on your mind…"
                  value={feelingInput}
                  onChange={(e) => setFeelingInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleFeelingSubmit(); }}
                  className="flex-1 text-sm"
                />
                <Button
                  size="icon"
                  onClick={handleFeelingSubmit}
                  disabled={!feelingInput.trim() && !selectedMood}
                  className="rounded-full h-9 w-9 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground text-center">Your response stays private — this is just for you.</p>
            </div>
          )}
        </section>

        {/* ── Two-col: Upcoming Tasks + Payments ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Upcoming Tasks */}
          <section className="bg-card border border-border rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif font-bold text-xl text-foreground">Upcoming Tasks</h2>
              <Link href="/planning" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors">
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="space-y-2">
              {UPCOMING_TASKS.map((task, i) => (
                <div key={i} className="flex items-center gap-3 py-2 border-b border-border/40 last:border-0">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{task.label}</p>
                    <p className="text-xs text-muted-foreground">{task.timeframe}</p>
                  </div>
                  <Select
                    value={taskStatuses[i]}
                    onValueChange={(val) => setTaskStatuses((prev) => ({ ...prev, [i]: val }))}
                  >
                    <SelectTrigger className="h-7 w-[110px] text-xs shrink-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TASK_STATUSES.map((s) => (
                        <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
          </section>

          {/* Upcoming Payments */}
          <section className="bg-card border border-border rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif font-bold text-xl text-foreground">Upcoming Payments</h2>
              <Link href="/dashboard" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors">
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="divide-y divide-border/50">
              {paymentsToShow.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center italic">
                  No upcoming payments yet. Add them in the Dashboard.
                </p>
              ) : paymentsToShow.map((p, i) => (
                <div key={i} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium">{p.label}</p>
                      {p.urgent && (
                        <span className="text-[10px] bg-muted text-muted-foreground border border-border rounded-full px-1.5 py-0.5 font-medium">
                          Soon
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">{p.date}</p>
                  </div>
                  <span className="font-bold text-primary text-sm">{p.amount}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* ── Quick Access ── */}
        <section className="space-y-4">
          <h2 className="font-serif font-bold text-xl text-foreground">Quick Access</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {QUICK_ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <Link key={action.href} href={action.href} className="flex items-center gap-3 p-4 rounded-xl border border-border bg-card hover:border-primary/30 hover:bg-primary/5 transition-all group">
                  <Icon className="w-4 h-4 shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                  <span className="text-sm font-medium leading-tight">{action.label}</span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* ── AI Tips ── */}
        <AITipsCard
          title="💡 Money-Saving Tips"
          tips={AI_TIPS}
          variant="full"
        />

        {/* ── Budget Overview ── */}
        <section className="bg-card border border-border rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif font-bold text-xl text-foreground">Budget Overview</h2>
            <Link href="/dashboard" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors">
              Full view <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {budgetCategoriesToShow.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center italic">
              Complete the Budget Builder to see your categories here.
            </p>
          ) : null}
          <div className="space-y-4">
            {budgetCategoriesToShow.map((cat) => {
              const pct = cat.target > 0 ? Math.min((cat.spent / cat.target) * 100, 100) : 0;
              const barColor =
                cat.status === "over"      ? "bg-amber-300/70" :
                cat.status === "on_target" ? "bg-emerald-400/70" :
                cat.status === "pending"   ? "bg-muted-foreground/20" :
                                             "bg-primary/40";
              const labelColor =
                cat.status === "over"      ? "text-amber-500" :
                cat.status === "on_target" ? "text-emerald-600" :
                                             "text-muted-foreground";
              return (
                <div key={cat.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{cat.name}</span>
                    <span className={cn("text-xs font-semibold", labelColor)}>
                      {cat.status === "pending"   ? "No spending yet" :
                       cat.status === "over"      ? `+$${(cat.spent - cat.target).toLocaleString()} over` :
                       cat.status === "on_target" ? "On plan" :
                       `-$${(cat.target - cat.spent).toLocaleString()} remaining`}
                    </span>
                  </div>
                  <div className="h-3 bg-muted rounded-full overflow-hidden">
                    <div
                      className={cn("h-full rounded-full transition-all", barColor)}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-muted-foreground">
                    <span>${cat.spent.toLocaleString()} spent</span>
                    <span>${cat.target.toLocaleString()} budget</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

      </div>
    </Shell>
  );
}
