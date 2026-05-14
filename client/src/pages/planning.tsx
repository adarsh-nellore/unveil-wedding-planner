import { useState, useEffect, useRef, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Shell } from "@/components/layout/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ClipboardList, Plus, Trash2, GripVertical, Pencil, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";
import { SaveToDriveButton } from "@/components/GoogleConnect";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
  useDroppable,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  formatBucket,
  monthBuckets,
  coerceLegacyTimeframe,
  isLegacyTimeframe,
  UNSCHEDULED_BUCKET,
} from "@/lib/timeline-buckets";
import { buildPersonalizedSeed, parseWeddingDate } from "@shared/timeline-templates";

type Status = "not_started" | "in_progress" | "done";

interface Milestone {
  id: string;
  label: string;
  timeframe: string;
  status: Status;
  done: boolean;
  sortOrder?: number;
}

const STATUS_LABEL: Record<Status, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  done: "Done",
};
const STATUS_CLASS: Record<Status, string> = {
  not_started: "bg-muted text-muted-foreground border-border",
  in_progress: "bg-amber-100 text-amber-900 border-amber-300",
  done: "bg-green-100 text-green-900 border-green-300",
};
const STATUS_CYCLE: Record<Status, Status> = {
  not_started: "in_progress",
  in_progress: "done",
  done: "not_started",
};

const MIGRATION_FLAG = "wedagent_timeline_migrated_v1";

function normalizeStatus(raw: unknown, fallbackDone?: boolean): Status {
  if (raw === "not_started" || raw === "in_progress" || raw === "done") return raw;
  return fallbackDone ? "done" : "not_started";
}

function readDemoWeddingDate(): string | null {
  try { return localStorage.getItem("wedagent_wedding_date"); } catch { return null; }
}

export default function Planning() {
  const { user, isDemoMode } = useAuth();
  const useApi = !!user && !isDemoMode;
  const { toast } = useToast();

  const today = useMemo(() => new Date(), []);

  // Defer first paint by one tick so we don't flash a single bucket during the
  // brief window where `user` is still resolving.
  const [hasResolvedUser, setHasResolvedUser] = useState(false);
  useEffect(() => { setHasResolvedUser(true); }, [user, isDemoMode]);

  // Force a fresh /api/user fetch on planning mount so we don't decide
  // weddingDate is missing based on a stale cached user from a prior page.
  useEffect(() => {
    queryClient.invalidateQueries({ queryKey: ["/api/user"] });
  }, []);

  // ── Milestones source ────────────────────────────────────────────────────
  const { data: apiMilestones = [] } = useQuery<Milestone[]>({
    queryKey: ["/api/milestones"],
    enabled: useApi,
    select: (rows) =>
      (rows as unknown as Array<Record<string, unknown>>).map((r) => ({
        id: r.id as string,
        label: r.label as string,
        timeframe: r.timeframe as string,
        sortOrder: r.sortOrder as number | undefined,
        done: r.done as boolean,
        status: normalizeStatus(r.status, r.done as boolean),
      })),
  });

  const [localMilestones, setLocalMilestones] = useState<Milestone[]>([]);
  const milestones: Milestone[] = useApi ? apiMilestones : localMilestones;

  // Resolve the wedding date from any source that has it:
  //   1. The user record (source of truth)
  //   2. Builder's localStorage write (covers demo + signed-in pre-API-flush)
  //   3. Derived from existing milestones — the latest YYYY-MM IS the wedding
  //      month, since the seed stamps tasks with monthsBeforeWedding=0 at the
  //      wedding month. This defends against a stale user cache when seed has
  //      already run on the server.
  const weddingDate = useMemo(() => {
    const fromUser = parseWeddingDate(user?.weddingDate ?? null);
    if (fromUser) return fromUser;
    const fromLocal = parseWeddingDate(readDemoWeddingDate());
    if (fromLocal) return fromLocal;
    const yyyymms = apiMilestones
      .map((m) => m.timeframe)
      .filter((t) => /^\d{4}-\d{2}$/.test(t))
      .sort();
    const last = yyyymms[yyyymms.length - 1];
    if (last) {
      const [y, mm] = last.split("-").map(Number);
      return new Date(y, (mm ?? 1) - 1, 1);
    }
    return null;
  }, [user?.weddingDate, apiMilestones]);

  const buckets = useMemo(
    () => (weddingDate ? monthBuckets(today, weddingDate) : []),
    [today, weddingDate],
  );

  // Seed personalized via server when signed-in user has no milestones yet.
  const seededRef = useRef(false);
  useEffect(() => {
    if (useApi && !seededRef.current && apiMilestones.length === 0) {
      seededRef.current = true;
      apiRequest("POST", "/api/milestones/seed-personalized", {})
        .then(() => queryClient.invalidateQueries({ queryKey: ["/api/milestones"] }))
        .catch(() => { seededRef.current = false; });
    }
  }, [useApi, apiMilestones.length]);

  // Demo mode: seed locally using the same builder the server uses, so demo
  // and signed-in seeds stay in lockstep.
  useEffect(() => {
    if (useApi) return;
    if (localMilestones.length > 0 || !weddingDate) return;
    // Pass the user's localStorage wedding date through so the builder
    // anchors offsets to the right month — flagging "done" for wedding date
    // (the user has chosen it).
    const seeded = buildPersonalizedSeed({
      weddingDateRaw: weddingDate.toISOString(),
      budgetCategories: [],
      vendors: [],
      quotes: [],
      hasBudget: false,
      today,
    });
    setLocalMilestones(
      seeded.map((s, i) => ({
        id: `d${i + 1}`,
        label: s.label,
        timeframe: s.timeframe,
        status: s.status,
        done: s.done,
        sortOrder: s.sortOrder,
      })),
    );
  }, [useApi, weddingDate, today, localMilestones.length]);

  // ── Mutations ────────────────────────────────────────────────────────────
  const updateMutation = useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Partial<Milestone>) =>
      apiRequest("PATCH", `/api/milestones/${id}`, data).then((r) => r.json()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/milestones"] }),
  });
  const createMutation = useMutation({
    mutationFn: (data: Partial<Milestone>) =>
      apiRequest("POST", "/api/milestones", data).then((r) => r.json()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/milestones"] }),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/milestones/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/milestones"] }),
  });

  // ── Legacy timeframe migration (run once per browser) ────────────────────
  useEffect(() => {
    if (!useApi || !weddingDate) return;
    try {
      if (localStorage.getItem(MIGRATION_FLAG) === "1") return;
    } catch { return; }
    const legacy = apiMilestones.filter((m) => isLegacyTimeframe(m.timeframe));
    if (legacy.length === 0) {
      try { localStorage.setItem(MIGRATION_FLAG, "1"); } catch { /* ignore */ }
      return;
    }
    Promise.all(
      legacy.map((m) => {
        const next = coerceLegacyTimeframe(m.timeframe, weddingDate, today);
        if (!next) return Promise.resolve();
        return updateMutation.mutateAsync({ id: m.id, timeframe: next });
      }),
    ).then(() => {
      try { localStorage.setItem(MIGRATION_FLAG, "1"); } catch { /* ignore */ }
    });
  }, [useApi, apiMilestones, weddingDate, today]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Group milestones by bucket (chronological, then by sortOrder) ────────
  const grouped = useMemo(() => {
    const map = new Map<string, Milestone[]>();
    for (const b of buckets) map.set(b, []);
    map.set(UNSCHEDULED_BUCKET, []);
    for (const m of milestones) {
      const key = map.has(m.timeframe) ? m.timeframe : UNSCHEDULED_BUCKET;
      map.get(key)!.push(m);
    }
    for (const arr of Array.from(map.values())) {
      arr.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    }
    return map;
  }, [milestones, buckets]);

  const totalCount = milestones.length;
  const doneCount = milestones.filter((m) => m.status === "done").length;

  // ── Quick add ────────────────────────────────────────────────────────────
  const [quickAddText, setQuickAddText] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const demoGuard = () => {
    if (isDemoMode) {
      toast({ title: "Sign up to save changes", description: "Create a free account to keep your tasks." });
      return true;
    }
    return false;
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = quickAddText.trim();
    if (!name || isAdding) return;
    setIsAdding(true);
    try {
      let timeframe = buckets[Math.floor(buckets.length / 2)] ?? UNSCHEDULED_BUCKET;
      let status: Status = "not_started";
      if (useApi) {
        try {
          const res = await apiRequest("POST", "/api/ai/suggest-task-bucket", {
            name,
            weddingDate: user?.weddingDate ?? undefined,
            today: today.toISOString(),
          });
          const out = (await res.json()) as { timeframe?: string; status?: Status };
          if (out?.timeframe) timeframe = out.timeframe;
          if (out?.status) status = out.status;
        } catch { /* fall through with defaults */ }
      }
      const nextSort = (grouped.get(timeframe)?.length ?? 0);
      if (useApi) {
        await createMutation.mutateAsync({
          label: name,
          timeframe,
          status,
          done: status === "done",
          sortOrder: nextSort,
        });
      } else {
        // Demo mode: append to local state so the user can still try it out.
        setLocalMilestones((prev) => [
          ...prev,
          {
            id: `local-${Date.now()}`,
            label: name,
            timeframe,
            status,
            done: status === "done",
            sortOrder: nextSort,
          },
        ]);
      }
      setQuickAddText("");
    } finally {
      setIsAdding(false);
    }
  };

  // ── Mutations adapted for demo mode ──────────────────────────────────────
  const patchMilestone = (id: string, patch: Partial<Milestone>) => {
    if (useApi) {
      if (demoGuard()) return;
      void updateMutation.mutateAsync({ id, ...patch });
    } else {
      setLocalMilestones((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    }
  };
  const removeMilestone = (id: string) => {
    if (useApi) {
      if (demoGuard()) return;
      void deleteMutation.mutateAsync(id);
    } else {
      setLocalMilestones((prev) => prev.filter((m) => m.id !== id));
    }
  };

  // ── DnD ──────────────────────────────────────────────────────────────────
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    const activeBucket =
      (active.data.current?.bucket as string | undefined) ?? findBucketOf(activeId);
    const overBucket =
      (over.data.current?.bucket as string | undefined) ??
      (buckets.includes(overId) || overId === UNSCHEDULED_BUCKET ? overId : findBucketOf(overId));
    if (!activeBucket || !overBucket) return;

    if (activeBucket === overBucket) {
      // Reorder within bucket.
      const list = grouped.get(activeBucket) ?? [];
      const fromIdx = list.findIndex((m) => m.id === activeId);
      const toIdx = list.findIndex((m) => m.id === overId);
      if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
      const reordered = [...list];
      const [moved] = reordered.splice(fromIdx, 1);
      reordered.splice(toIdx, 0, moved);
      // Persist sortOrder for affected items.
      reordered.forEach((m, i) => {
        if ((m.sortOrder ?? 0) !== i) patchMilestone(m.id, { sortOrder: i });
      });
    } else {
      // Move across buckets — append to end of target bucket.
      const targetList = grouped.get(overBucket) ?? [];
      patchMilestone(activeId, { timeframe: overBucket, sortOrder: targetList.length });
    }
  };

  function findBucketOf(id: string): string | undefined {
    for (const [bucket, list] of Array.from(grouped.entries())) {
      if (list.some((m) => m.id === id)) return bucket;
    }
    return undefined;
  }

  // ── Render ───────────────────────────────────────────────────────────────
  const hasUnscheduled = (grouped.get(UNSCHEDULED_BUCKET)?.length ?? 0) > 0;
  const orderedBucketKeys = hasUnscheduled
    ? [UNSCHEDULED_BUCKET, ...buckets]
    : buckets.length > 0
      ? buckets
      : [UNSCHEDULED_BUCKET];

  if (!hasResolvedUser) {
    return (
      <Shell>
        <div className="p-8 text-sm text-muted-foreground">Loading…</div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-8 animate-in fade-in duration-700">
        {/* Header */}
        <section className="relative overflow-hidden rounded-3xl bg-blue-soft p-8 text-foreground shadow-2xl">
          <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-accent/10 to-transparent pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row justify-between gap-8 items-start md:items-center">
            <div>
              <div className="flex items-center gap-2 mb-4 opacity-70">
                <ClipboardList className="w-5 h-5" />
                <span className="text-sm uppercase tracking-wider font-semibold">Tasks</span>
              </div>
              <h1 className="text-4xl md:text-5xl font-bold font-serif">
                {user?.yourName?.split(" ")[0] || "Partner 1"} & {user?.partnerName?.split(" ")[0] || "Partner 2"}
              </h1>
            </div>
            <SaveToDriveButton endpoint="/api/drive/export/milestones" fileName="Unveil Milestones" label="Save to Drive" />
          </div>
        </section>

        {/* Quick add */}
        <form onSubmit={handleQuickAdd} className="flex gap-2">
          <Input
            value={quickAddText}
            onChange={(e) => setQuickAddText(e.target.value)}
            placeholder="What's the next thing? e.g. Book photographer"
            className="flex-1 h-11"
          />
          <Button type="submit" disabled={!quickAddText.trim() || isAdding} className="rounded-full px-6">
            <Plus className="w-4 h-4 mr-1" /> {isAdding ? "Adding…" : "Add"}
          </Button>
        </form>

        {/* Timeline header */}
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-serif font-bold text-foreground flex items-center gap-2">
            <CalendarDays className="w-6 h-6 text-accent" /> Timeline
          </h2>
          <Badge variant="secondary">{doneCount}/{totalCount} complete</Badge>
        </div>

        {!weddingDate && (
          <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-sm space-y-2">
            <p className="font-medium">No wedding date yet.</p>
            <p className="text-muted-foreground">
              Add it in the <a href="/builder" className="underline">Builder</a> and we&apos;ll plot your timeline by month.
            </p>
          </div>
        )}

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <div className="space-y-8">
            {orderedBucketKeys.map((bucket) => {
              const items = grouped.get(bucket) ?? [];
              return (
                <BucketSection
                  key={bucket}
                  bucket={bucket}
                  items={items}
                  onCycleStatus={(m) =>
                    patchMilestone(m.id, {
                      status: STATUS_CYCLE[m.status],
                      done: STATUS_CYCLE[m.status] === "done",
                    })
                  }
                  onRename={(id, label) => patchMilestone(id, { label })}
                  onDelete={removeMilestone}
                />
              );
            })}
          </div>
        </DndContext>
      </div>
    </Shell>
  );
}

// ─── BucketSection ────────────────────────────────────────────────────────────

interface BucketSectionProps {
  bucket: string;
  items: Milestone[];
  onCycleStatus: (m: Milestone) => void;
  onRename: (id: string, label: string) => void;
  onDelete: (id: string) => void;
}

function BucketSection({ bucket, items, onCycleStatus, onRename, onDelete }: BucketSectionProps) {
  const { setNodeRef, isOver } = useDroppable({ id: bucket, data: { bucket } });
  const doneCount = items.filter((m) => m.status === "done").length;

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">
          {formatBucket(bucket)}
        </h3>
        <div className="flex-1 h-px bg-border" />
        <span className="text-xs text-muted-foreground">{doneCount}/{items.length}</span>
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "min-h-[40px] rounded-xl transition-colors",
          isOver && "bg-primary/5 ring-1 ring-primary/20",
          items.length === 0 && "border border-dashed border-border/60 px-4 py-3 text-xs text-muted-foreground",
        )}
      >
        {items.length === 0 ? (
          <span>Drop a task here</span>
        ) : (
          <SortableContext items={items.map((m) => m.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {items.map((m) => (
                <TaskRow
                  key={m.id}
                  milestone={m}
                  bucket={bucket}
                  onCycleStatus={() => onCycleStatus(m)}
                  onRename={(label) => onRename(m.id, label)}
                  onDelete={() => onDelete(m.id)}
                />
              ))}
            </div>
          </SortableContext>
        )}
      </div>
    </section>
  );
}

// ─── TaskRow ──────────────────────────────────────────────────────────────────

interface TaskRowProps {
  milestone: Milestone;
  bucket: string;
  onCycleStatus: () => void;
  onRename: (label: string) => void;
  onDelete: () => void;
}

function TaskRow({ milestone, bucket, onCycleStatus, onRename, onDelete }: TaskRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: milestone.id,
    data: { bucket },
  });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(milestone.label);
  useEffect(() => { setDraft(milestone.label); }, [milestone.label]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  const commitRename = () => {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== milestone.label) onRename(trimmed);
    setEditing(false);
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group flex items-center gap-3 p-3 rounded-xl border bg-card",
        milestone.status === "done" && "opacity-70",
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground shrink-0"
        aria-label="Reorder task"
      >
        <GripVertical className="w-4 h-4" />
      </button>

      <div className="flex-1 min-w-0">
        {editing ? (
          <Input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitRename();
              if (e.key === "Escape") { setDraft(milestone.label); setEditing(false); }
            }}
            className="h-8 text-sm"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className={cn(
              "text-sm text-left w-full truncate",
              milestone.status === "done" && "line-through text-muted-foreground",
            )}
          >
            {milestone.label}
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={onCycleStatus}
        className={cn(
          "text-xs font-medium px-2.5 py-1 rounded-full border whitespace-nowrap transition-colors",
          STATUS_CLASS[milestone.status],
        )}
        title="Click to change status"
      >
        {STATUS_LABEL[milestone.status]}
      </button>

      <button
        type="button"
        onClick={() => setEditing(true)}
        className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-foreground shrink-0"
        aria-label="Rename"
      >
        <Pencil className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive shrink-0"
        aria-label="Delete"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
