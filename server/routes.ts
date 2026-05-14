import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import passport from "passport";
import Anthropic from "@anthropic-ai/sdk";
import { storage } from "./storage";
import { hashPassword } from "./auth";
import { exportToDrive, sendGmail } from "./google";
import {
  insertUserSchema,
  insertGuestSchema,
  insertVendorSchema,
  insertNoteSchema,
  insertMilestoneSchema,
  insertPlanningTaskSchema,
  insertPaymentSchema,
  insertBudgetCategorySchema,
  insertBudgetItemSchema,
  insertQuoteSchema,
  insertQuoteComparisonSchema,
} from "@shared/schema";
import {
  allocateBudgetFallback,
  inferTotalBudget,
  type WeddingStyle,
} from "@shared/budget-allocation";
import { buildPersonalizedSeed, parseWeddingDate } from "@shared/timeline-templates";
import { z } from "zod";

interface BudgetAdvisorFeedback {
  summary: string;
  tips: string[];
  redFlags: string[];
  breakdownNotes: { category: string; note: string }[];
}

/**
 * Robust JSON extraction for AI responses.
 *
 * Models occasionally wrap their JSON in code fences, prepend a "Sure!" line,
 * or append commentary. Brace-walking finds the first balanced `{...}` block
 * so we recover from those without a full retry. Returns the substring (so the
 * caller can JSON.parse it) or null when no balanced object can be found.
 */
function extractFirstJsonObject(raw: string): string | null {
  try { JSON.parse(raw); return raw; } catch { /* fall through */ }
  const cleaned = raw.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (escape) { escape = false; continue; }
    if (ch === "\\" && inString) { escape = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return cleaned.slice(start, i + 1);
    }
  }
  return null;
}

// ── Anthropic client ─────────────────────────────────────────────────────────

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const CHAT_SYSTEM_PROMPT = `You are Unveil AI, a knowledgeable and friendly wedding planning assistant. You help couples plan their wedding by giving specific, actionable advice about budgets, vendor negotiations, timelines, and cost-saving strategies.

Keep responses concise (2-5 sentences max) unless the user asks for a detailed breakdown. Be warm but get straight to the point. When relevant, cite specific dollar amounts or percentages.

If the user asks about something unrelated to wedding planning, gently redirect them back to wedding topics.`;

// ── Auth guard ───────────────────────────────────────────────────────────────

function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  next();
}

function userId(req: Request): string {
  return (req.user as { id: string }).id;
}

function pid(req: Request): string {
  return String(req.params["id"]);
}

function publicUser(user: Express.User) {
  const { password: _p, ...rest } = user;
  return rest;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // ── Auth ────────────────────────────────────────────────────────────────────

  app.get("/api/user", (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    return res.json(publicUser(req.user as Express.User));
  });

  const patchUserSchema = z.object({
    weddingDate: z.string().nullable().optional(),
    yourName: z.string().optional(),
    partnerName: z.string().optional(),
  });

  app.patch("/api/user", requireAuth, async (req, res, next) => {
    try {
      const parsed = patchUserSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const body = parsed.data;
      const patch: Partial<{ yourName: string; partnerName: string; weddingDate: string | null }> = {};
      if (body.yourName !== undefined) patch.yourName = body.yourName;
      if (body.partnerName !== undefined) patch.partnerName = body.partnerName;
      if (body.weddingDate !== undefined) {
        patch.weddingDate = body.weddingDate === "" ? null : body.weddingDate;
      }
      if (Object.keys(patch).length === 0) {
        return res.status(400).json({ message: "No valid fields to update" });
      }
      const updated = await storage.updateUser(userId(req), patch);
      if (!updated) return res.status(404).json({ message: "User not found" });
      req.login(updated, (err) => {
        if (err) return next(err);
        return res.json(publicUser(updated));
      });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/register", async (req, res, next) => {
    try {
      const parsed = insertUserSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const { username, password, yourName, partnerName } = parsed.data;
      const existing = await storage.getUserByUsername(username);
      if (existing) {
        return res.status(400).json({ message: "Username already taken" });
      }
      const user = await storage.createUser({
        username,
        password: await hashPassword(password),
        yourName: yourName ?? "",
        partnerName: partnerName ?? "",
      });
      req.login(user, (err) => {
        if (err) return next(err);
        return res.status(201).json(publicUser(user));
      });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/login", (req, res, next) => {
    passport.authenticate(
      "local",
      (err: unknown, user: Express.User | false, info: { message: string } | undefined) => {
        if (err) return next(err);
        if (!user) return res.status(401).json({ message: info?.message || "Invalid credentials" });
        req.login(user, (err) => {
          if (err) return next(err);
          return res.json(publicUser(user));
        });
      }
    )(req, res, next);
  });

  app.post("/api/logout", (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      return res.json({ ok: true });
    });
  });

  // ── Guests ──────────────────────────────────────────────────────────────────

  app.get("/api/guests", requireAuth, async (req, res, next) => {
    try {
      const guests = await storage.getGuests(userId(req));
      res.json(guests);
    } catch (err) { next(err); }
  });

  app.post("/api/guests", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertGuestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const guest = await storage.createGuest(userId(req), parsed.data);
      res.status(201).json(guest);
    } catch (err) { next(err); }
  });

  app.put("/api/guests/:id", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertGuestSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const guest = await storage.updateGuest(pid(req), userId(req), parsed.data);
      if (!guest) return res.status(404).json({ message: "Guest not found" });
      res.json(guest);
    } catch (err) { next(err); }
  });

  app.delete("/api/guests/:id", requireAuth, async (req, res, next) => {
    try {
      const ok = await storage.deleteGuest(pid(req), userId(req));
      if (!ok) return res.status(404).json({ message: "Guest not found" });
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  // ── Vendors ─────────────────────────────────────────────────────────────────

  app.get("/api/vendors", requireAuth, async (req, res, next) => {
    try {
      const vendors = await storage.getVendors(userId(req));
      res.json(vendors);
    } catch (err) { next(err); }
  });

  app.post("/api/vendors", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertVendorSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const vendor = await storage.createVendor(userId(req), parsed.data);
      res.status(201).json(vendor);
    } catch (err) { next(err); }
  });

  app.put("/api/vendors/:id", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertVendorSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const vendor = await storage.updateVendor(pid(req), userId(req), parsed.data);
      if (!vendor) return res.status(404).json({ message: "Vendor not found" });
      res.json(vendor);
    } catch (err) { next(err); }
  });

  app.delete("/api/vendors/:id", requireAuth, async (req, res, next) => {
    try {
      const ok = await storage.deleteVendor(pid(req), userId(req));
      if (!ok) return res.status(404).json({ message: "Vendor not found" });
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  // ── Notes ───────────────────────────────────────────────────────────────────

  app.get("/api/notes", requireAuth, async (req, res, next) => {
    try {
      const notes = await storage.getNotes(userId(req));
      res.json(notes);
    } catch (err) { next(err); }
  });

  app.post("/api/notes", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertNoteSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const note = await storage.createNote(userId(req), parsed.data);
      res.status(201).json(note);
    } catch (err) { next(err); }
  });

  app.put("/api/notes/:id", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertNoteSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const note = await storage.updateNote(pid(req), userId(req), {
        ...parsed.data,
        updatedAt: new Date(),
      });
      if (!note) return res.status(404).json({ message: "Note not found" });
      res.json(note);
    } catch (err) { next(err); }
  });

  app.delete("/api/notes/:id", requireAuth, async (req, res, next) => {
    try {
      const ok = await storage.deleteNote(pid(req), userId(req));
      if (!ok) return res.status(404).json({ message: "Note not found" });
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  // ── Milestones ──────────────────────────────────────────────────────────────

  app.get("/api/milestones", requireAuth, async (req, res, next) => {
    try {
      const ms = await storage.getMilestones(userId(req));
      res.json(ms);
    } catch (err) { next(err); }
  });

  // POST /api/milestones — create one or many (array for bulk seed)
  app.post("/api/milestones", requireAuth, async (req, res, next) => {
    try {
      if (Array.isArray(req.body)) {
        const parsed = z.array(insertMilestoneSchema).safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ message: parsed.error.issues[0].message });
        }
        const ms = await storage.createMilestones(userId(req), parsed.data);
        return res.status(201).json(ms);
      }
      const parsed = insertMilestoneSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const ms = await storage.createMilestone(userId(req), parsed.data);
      res.status(201).json(ms);
    } catch (err) { next(err); }
  });

  app.patch("/api/milestones/:id", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertMilestoneSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const ms = await storage.updateMilestone(pid(req), userId(req), parsed.data);
      if (!ms) return res.status(404).json({ message: "Milestone not found" });
      res.json(ms);
    } catch (err) { next(err); }
  });

  app.delete("/api/milestones/:id", requireAuth, async (req, res, next) => {
    try {
      const ok = await storage.deleteMilestone(pid(req), userId(req));
      if (!ok) return res.status(404).json({ message: "Milestone not found" });
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  // POST /api/milestones/seed-personalized — generates the user's initial timeline.
  // Idempotent: returns the existing milestones if any are already present.
  app.post("/api/milestones/seed-personalized", requireAuth, async (req, res, next) => {
    try {
      const uid = userId(req);
      const existing = await storage.getMilestones(uid);
      if (existing.length > 0) {
        return res.json({ skipped: true, milestones: existing });
      }
      const [user, budget, budgetCats, vendors, quotes] = await Promise.all([
        storage.getUser(uid),
        storage.getBudget(uid),
        storage.getBudgetCategories(uid),
        storage.getVendors(uid),
        storage.getQuotes(uid),
      ]);
      const seeded = buildPersonalizedSeed({
        weddingDateRaw: user?.weddingDate ?? null,
        budgetCategories: budgetCats,
        vendors,
        quotes,
        hasBudget: !!budget || budgetCats.length > 0,
      });
      const created = await storage.createMilestones(uid, seeded);
      res.status(201).json({ skipped: false, milestones: created });
    } catch (err) { next(err); }
  });

  // ── Planning Tasks ──────────────────────────────────────────────────────────

  app.get("/api/planning-tasks", requireAuth, async (req, res, next) => {
    try {
      const tasks = await storage.getPlanningTasks(userId(req));
      res.json(tasks);
    } catch (err) { next(err); }
  });

  app.post("/api/planning-tasks", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertPlanningTaskSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const task = await storage.createPlanningTask(userId(req), parsed.data);
      res.status(201).json(task);
    } catch (err) { next(err); }
  });

  app.put("/api/planning-tasks/:id", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertPlanningTaskSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const task = await storage.updatePlanningTask(pid(req), userId(req), parsed.data);
      if (!task) return res.status(404).json({ message: "Task not found" });
      res.json(task);
    } catch (err) { next(err); }
  });

  app.delete("/api/planning-tasks/:id", requireAuth, async (req, res, next) => {
    try {
      const ok = await storage.deletePlanningTask(pid(req), userId(req));
      if (!ok) return res.status(404).json({ message: "Task not found" });
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  // ── Payment Timeline ────────────────────────────────────────────────────────

  app.get("/api/payments", requireAuth, async (req, res, next) => {
    try {
      const payments = await storage.getPayments(userId(req));
      res.json(payments);
    } catch (err) { next(err); }
  });

  // POST /api/payments — create one or many (array for bulk seed)
  app.post("/api/payments", requireAuth, async (req, res, next) => {
    try {
      if (Array.isArray(req.body)) {
        const parsed = z.array(insertPaymentSchema).safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ message: parsed.error.issues[0].message });
        }
        const ps = await storage.createPayments(userId(req), parsed.data);
        return res.status(201).json(ps);
      }
      const parsed = insertPaymentSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const p = await storage.createPayment(userId(req), parsed.data);
      res.status(201).json(p);
    } catch (err) { next(err); }
  });

  app.put("/api/payments/:id", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertPaymentSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const p = await storage.updatePayment(pid(req), userId(req), parsed.data);
      if (!p) return res.status(404).json({ message: "Payment not found" });
      res.json(p);
    } catch (err) { next(err); }
  });

  app.delete("/api/payments/:id", requireAuth, async (req, res, next) => {
    try {
      const ok = await storage.deletePayment(pid(req), userId(req));
      if (!ok) return res.status(404).json({ message: "Payment not found" });
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  // ── Budget ──────────────────────────────────────────────────────────────────

  app.get("/api/budget", requireAuth, async (req, res, next) => {
    try {
      const b = await storage.getBudget(userId(req));
      res.json(b ?? { totalBudget: 65000 });
    } catch (err) { next(err); }
  });

  app.put("/api/budget", requireAuth, async (req, res, next) => {
    try {
      const schema = z.object({ totalBudget: z.number().int().positive() });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const b = await storage.upsertBudget(userId(req), parsed.data.totalBudget);
      res.json(b);
    } catch (err) { next(err); }
  });

  // ── Budget Categories ───────────────────────────────────────────────────────

  app.get("/api/budget/categories", requireAuth, async (req, res, next) => {
    try {
      const cats = await storage.getBudgetCategories(userId(req));
      res.json(cats);
    } catch (err) { next(err); }
  });

  // POST /api/budget/categories — create one or many (array for bulk seed)
  app.post("/api/budget/categories", requireAuth, async (req, res, next) => {
    try {
      if (Array.isArray(req.body)) {
        const parsed = z.array(insertBudgetCategorySchema).safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ message: parsed.error.issues[0].message });
        }
        const cats = await storage.createBudgetCategories(userId(req), parsed.data);
        return res.status(201).json(cats);
      }
      const parsed = insertBudgetCategorySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const cat = await storage.createBudgetCategory(userId(req), parsed.data);
      res.status(201).json(cat);
    } catch (err) { next(err); }
  });

  app.put("/api/budget/categories/:id", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertBudgetCategorySchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const cat = await storage.updateBudgetCategory(pid(req), userId(req), parsed.data);
      if (!cat) return res.status(404).json({ message: "Category not found" });
      res.json(cat);
    } catch (err) { next(err); }
  });

  app.delete("/api/budget/categories/:id", requireAuth, async (req, res, next) => {
    try {
      const ok = await storage.deleteBudgetCategory(pid(req), userId(req));
      if (!ok) return res.status(404).json({ message: "Category not found" });
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  // DELETE /api/budget/categories — wipe all categories for the authenticated user (used by Builder to replace)
  app.delete("/api/budget/categories", requireAuth, async (req, res, next) => {
    try {
      await storage.deleteAllBudgetCategories(userId(req));
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  // ── Budget Items ────────────────────────────────────────────────────────────

  app.get("/api/budget/items", requireAuth, async (req, res, next) => {
    try {
      const items = await storage.getBudgetItems(userId(req));
      res.json(items);
    } catch (err) { next(err); }
  });

  app.post("/api/budget/items", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertBudgetItemSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      // Verify the category belongs to this user
      const cats = await storage.getBudgetCategories(userId(req));
      const catExists = cats.some((c) => c.id === parsed.data.categoryId);
      if (!catExists) {
        return res.status(400).json({ message: "Category not found" });
      }
      const item = await storage.createBudgetItem(userId(req), parsed.data);
      res.status(201).json(item);
    } catch (err) { next(err); }
  });

  app.put("/api/budget/items/:id", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertBudgetItemSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const item = await storage.updateBudgetItem(pid(req), userId(req), parsed.data);
      if (!item) return res.status(404).json({ message: "Budget item not found" });
      res.json(item);
    } catch (err) { next(err); }
  });

  app.delete("/api/budget/items/:id", requireAuth, async (req, res, next) => {
    try {
      const ok = await storage.deleteBudgetItem(pid(req), userId(req));
      if (!ok) return res.status(404).json({ message: "Budget item not found" });
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  // ── Quotes (unified quote library) ──────────────────────────────────────────

  // Build a single line-item row from a quote for a given category.
  async function ensureBudgetItemForQuote(
    uid: string,
    quoteId: string,
    categoryId: string,
    vendorName: string,
    adjustedTotal: number,
    categoryName?: string,
  ) {
    const existing = await storage.getBudgetItemByQuoteId(quoteId, uid);
    if (existing) return existing;
    const trimmed = (vendorName || "").trim();
    const isUnknown = !trimmed || /^unknown vendor$/i.test(trimmed);
    const displayVendor = isUnknown
      ? (categoryName ? `Untitled ${categoryName} quote` : "Untitled quote")
      : trimmed;
    const name = isUnknown ? displayVendor : `${displayVendor} — quote`;
    return storage.createBudgetItem(uid, {
      categoryId,
      name,
      cost: Math.max(0, Math.round(adjustedTotal || 0)),
      paid: false,
      quoteId,
    });
  }

  // Returns the budget category whose name matches `category` case-insensitively, or undefined.
  async function findMatchingCategory(uid: string, category: string) {
    if (!category.trim()) return undefined;
    const cats = await storage.getBudgetCategories(uid);
    const target = category.trim().toLowerCase();
    return cats.find((c) => c.name.trim().toLowerCase() === target);
  }

  app.get("/api/quotes", requireAuth, async (req, res, next) => {
    try {
      const uid = userId(req);
      const [list, items] = await Promise.all([
        storage.getQuotes(uid),
        storage.getBudgetItems(uid),
      ]);
      const byQuoteId = new Map<string, string>();
      for (const it of items) {
        if (it.quoteId) byQuoteId.set(it.quoteId, it.id);
      }
      const enriched = list
        .map((q) => ({ ...q, budgetItemId: byQuoteId.get(q.id) ?? null }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      res.json(enriched);
    } catch (err) { next(err); }
  });

  app.post("/api/quotes", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertQuoteSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      // Defense-in-depth FX fallback: clients shouldn't ever send 0 totals when
      // source-currency values + fxRate are populated, but if they do (e.g. a
      // pre-FX caller, or the extraction agent regressed), derive USD totals
      // server-side so no quote lands in the DB at $0.
      const fxNum = Number(parsed.data.fxRate ?? "1");
      const fxRateClean = Number.isFinite(fxNum) && fxNum > 0 ? fxNum : 1;
      const data = { ...parsed.data };
      if ((!data.originalTotal || data.originalTotal === 0) && (data.originalTotalSource ?? 0) > 0) {
        data.originalTotal = Math.max(0, Math.round((data.originalTotalSource ?? 0) * fxRateClean));
      }
      if ((!data.adjustedTotal || data.adjustedTotal === 0)) {
        if ((data.adjustedTotalSource ?? 0) > 0) {
          data.adjustedTotal = Math.max(0, Math.round((data.adjustedTotalSource ?? 0) * fxRateClean));
        } else if ((data.originalTotal ?? 0) > 0) {
          data.adjustedTotal = data.originalTotal;
        }
      }
      const uid = userId(req);
      const quote = await storage.createQuote(uid, data);

      let linkedBudgetItem = null;
      const category = await findMatchingCategory(uid, quote.category);
      if (category) {
        linkedBudgetItem = await ensureBudgetItemForQuote(
          uid,
          quote.id,
          category.id,
          quote.vendorName,
          quote.adjustedTotal,
          category.name,
        );
      }

      res.status(201).json({ quote, linkedBudgetItem });
    } catch (err) { next(err); }
  });

  app.put("/api/quotes/:id", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertQuoteSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const uid = userId(req);
      const before = await storage.getQuote(pid(req), uid);
      if (!before) return res.status(404).json({ message: "Quote not found" });

      const quote = await storage.updateQuote(pid(req), uid, parsed.data);
      if (!quote) return res.status(404).json({ message: "Quote not found" });

      // Sync linked unpaid line item when the adjusted total changes.
      if (
        parsed.data.adjustedTotal !== undefined &&
        parsed.data.adjustedTotal !== before.adjustedTotal
      ) {
        const linked = await storage.getBudgetItemByQuoteId(quote.id, uid);
        if (linked && !linked.paid) {
          await storage.updateBudgetItem(linked.id, uid, {
            cost: Math.max(0, Math.round(quote.adjustedTotal || 0)),
          });
        }
      }

      res.json(quote);
    } catch (err) { next(err); }
  });

  app.delete("/api/quotes/:id", requireAuth, async (req, res, next) => {
    try {
      const ok = await storage.deleteQuote(pid(req), userId(req));
      if (!ok) return res.status(404).json({ message: "Quote not found" });
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  // Manually apply a quote to a chosen budget category (used when there was no name match).
  app.post("/api/quotes/:id/apply", requireAuth, async (req, res, next) => {
    try {
      const uid = userId(req);
      const quote = await storage.getQuote(pid(req), uid);
      if (!quote) return res.status(404).json({ message: "Quote not found" });

      const body = req.body as { categoryId?: string };
      const categoryId = String(body.categoryId ?? "");
      if (!categoryId) return res.status(400).json({ message: "categoryId required" });

      const cats = await storage.getBudgetCategories(uid);
      const cat = cats.find((c) => c.id === categoryId);
      if (!cat) return res.status(400).json({ message: "Category not found" });

      const linkedBudgetItem = await ensureBudgetItemForQuote(
        uid,
        quote.id,
        cat.id,
        quote.vendorName,
        quote.adjustedTotal,
        cat.name,
      );

      res.json({ quote, linkedBudgetItem });
    } catch (err) { next(err); }
  });

  // ── Quote Comparisons ──────────────────────────────────────────────────────

  app.get("/api/quote-comparisons", requireAuth, async (req, res, next) => {
    try {
      const items = await storage.getQuoteComparisons(userId(req));
      res.json(items);
    } catch (err) { next(err); }
  });

  app.post("/api/quote-comparisons", requireAuth, async (req, res, next) => {
    try {
      const parsed = insertQuoteComparisonSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const c = await storage.createQuoteComparison(userId(req), parsed.data);
      res.status(201).json(c);
    } catch (err) { next(err); }
  });

  app.delete("/api/quote-comparisons/:id", requireAuth, async (req, res, next) => {
    try {
      const ok = await storage.deleteQuoteComparison(pid(req), userId(req));
      if (!ok) return res.status(404).json({ message: "Comparison not found" });
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  // ── AI Chat (streaming SSE) ─────────────────────────────────────────────────

  app.post("/api/ai/chat", async (req, res, next) => {
    try {
      if (!process.env.ANTHROPIC_API_KEY) {
        return res.status(503).json({ message: "AI service not configured" });
      }

      const { messages, page } = req.body as {
        messages: { role: "user" | "assistant"; content: string }[];
        page?: string;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ message: "messages required" });
      }

      const pageContext = page ? `\nThe user is currently on the "${page}" page of the app.` : "";

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = anthropic.messages.stream({
        model: "claude-opus-4-6",
        max_tokens: 1024,
        system: CHAT_SYSTEM_PROMPT + pageContext,
        messages,
      });

      for await (const event of stream) {
        if (
          event.type === "content_block_delta" &&
          event.delta.type === "text_delta"
        ) {
          res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`);
        }
      }

      res.write("data: [DONE]\n\n");
      res.end();
    } catch (err) {
      next(err);
    }
  });

  // ── AI Quote Analysis ───────────────────────────────────────────────────────

  app.post("/api/ai/analyze-quote", async (req, res, next) => {
    try {
      if (!process.env.ANTHROPIC_API_KEY) {
        return res.status(503).json({ message: "AI service not configured" });
      }

      const { quoteText, vendorName, category, fileData, currencyHint } = req.body as {
        quoteText?: string;
        vendorName?: string;
        category?: string;
        fileData?: { base64: string; mimeType: string; fileName: string };
        currencyHint?: string;
      };

      if (!quoteText?.trim() && !fileData) {
        return res.status(400).json({ message: "quoteText or fileData required" });
      }

      // Normalize the optional currency hint to a 3-letter code; ignore garbage.
      const rawHint = typeof currencyHint === "string" ? currencyHint.toUpperCase().trim() : "";
      const hintCurrency = /^[A-Z]{3}$/.test(rawHint) ? rawHint : "";

      const userContent: Anthropic.ContentBlockParam[] = [
        {
          type: "text",
          text: `Vendor: ${vendorName || "Unknown"}\nCategory: ${category || "Wedding Vendor"}${hintCurrency ? `\nUser-specified currency: ${hintCurrency} — treat this as the source currency unless the document clearly indicates otherwise.` : ""}${quoteText?.trim() ? `\n\nAdditional context:\n${quoteText}` : ""}`,
        },
      ];

      if (fileData) {
        const isPdf = fileData.mimeType === "application/pdf";
        const isImage = fileData.mimeType.startsWith("image/");
        if (isPdf) {
          userContent.push({
            type: "document",
            source: { type: "base64", media_type: "application/pdf", data: fileData.base64 },
          });
        } else if (isImage) {
          const imageMediaType = fileData.mimeType as "image/jpeg" | "image/png" | "image/gif" | "image/webp";
          userContent.push({
            type: "image",
            source: { type: "base64", media_type: imageMediaType, data: fileData.base64 },
          });
        }
      }

      // ── Parallel sub-agents: extraction (numbers) + advisor (narrative) ──
      // Two concurrent Sonnet calls bounded by the slower of the two, rather
      // than one fat Opus call. Each agent has a focused prompt + small max.
      const EXTRACTION_SYSTEM = `You extract structured pricing AND the vendor name from a wedding vendor quote.

FIRST detect the currency of the quote (MXN, EUR, GBP, INR, CAD, AUD, USD, etc.) from currency symbols ("$" could be USD or MXN — use surrounding language/locale to disambiguate), explicit codes, or context (Spanish-language quote with "$" almost always = MXN; € = EUR; £ = GBP; ₹ = INR).

Then estimate a reasonable current FX rate to USD (use your training-time approximations — don't fabricate precision; round to 2-3 sig figs).

Return ALL numeric totals CONVERTED TO USD (integers). Also return the raw source-currency totals.

Also extract the vendor / business name as it appears in the document (letterhead, contract party, signature block, etc.). Return an empty string only if there really is no identifiable name.

Return ONLY a valid JSON object (no markdown, no commentary) with this exact shape:
{
  "vendorName": "<vendor or business name as written, or empty string>",
  "currency": "<ISO 4217 3-letter code, e.g. USD, MXN, EUR>",
  "fxRate": <number: 1 unit of currency = X USD; for USD this is 1>,
  "originalTotal": <integer USD: the base/quoted price the vendor advertises, converted to USD>,
  "adjustedTotal": <integer USD: true all-in cost including all fees, converted to USD>,
  "originalTotalSource": <integer in source currency: the base/quoted price in raw currency>,
  "adjustedTotalSource": <integer in source currency: true all-in in raw currency>,
  "hiddenFees": [
    { "name": "<short fee name>", "amount": <integer USD>, "severity": "warning" | "info" }
  ]
}

Use "warning" for commonly hidden or misleading fees (admin, service charge, overtime, gratuity). Use "info" for standard expected costs (tax, required rentals).
If you can't pin an exact number for a fee, estimate from industry rates and note "(est.)" in the name.
If the quote is text-only and vague, make reasonable estimates from any numbers mentioned and the vendor category.
If currency is ambiguous and the user supplied no signal, default to "USD" with fxRate 1.

CRITICAL: never return 0 for originalTotal / adjustedTotal when the source quote has a number. If you can read a number in any currency, populate originalTotalSource AND originalTotal (USD). If you give up on USD conversion, set fxRate=1 and copy the source values, but never leave both USD fields at 0 when source has data.`;

      const ADVISOR_SYSTEM = `You are a wedding budget advisor giving sharp, practical guidance on a vendor quote.

Return ONLY a valid JSON object (no markdown, no commentary) with this exact shape:
{
  "summary": "<1-2 sentence finding summary>",
  "tips": ["<short actionable tip>", "..."],
  "typicalBenchmark": "<1-3 sentences: how this quote compares to typical market pricing for this vendor category; qualitative is fine>"
}

Include 3-6 concise tips (negotiation angles, questions to ask, red flags). If uncertain, return an empty tips array.`;

      // Advisor doesn't need to re-OCR the document if we have any text context
      // — it works from quoteText + vendor/category. Re-attach the file only if
      // the user gave us no text at all, so the advisor still has substance.
      const hasText = !!quoteText?.trim();
      const advisorContent: Anthropic.ContentBlockParam[] = hasText
        ? [{
            type: "text",
            text: `Vendor: ${vendorName || "Unknown"}\nCategory: ${category || "Wedding Vendor"}\n\nQuote context:\n${quoteText}`,
          }]
        : userContent;

      const extractionCall = anthropic.messages.create({
        model: "claude-sonnet-4-6",
        // 1500 instead of 768 — the JSON schema can balloon for foreign-currency
        // docs that need vendorName + currency + 4 totals + many hidden fees, and
        // truncation was leaving the parsed object with default 0s/empties.
        max_tokens: 1500,
        system: EXTRACTION_SYSTEM,
        messages: [{ role: "user", content: userContent }],
      });
      const advisorCall = anthropic.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 1024,
        system: ADVISOR_SYSTEM,
        messages: [{ role: "user", content: advisorContent }],
      });

      const parseAgentJson = (resp: Anthropic.Message): Record<string, unknown> | null => {
        const block = resp.content.find((b) => b.type === "text");
        if (!block || block.type !== "text") return null;
        // Brace-walking extractor handles prose / fences / trailing commentary.
        const extracted = extractFirstJsonObject(block.text);
        if (!extracted) return null;
        try { return JSON.parse(extracted) as Record<string, unknown>; } catch { return null; }
      };

      const [extractionResult, advisorResult] = await Promise.allSettled([extractionCall, advisorCall]);

      const extraction = extractionResult.status === "fulfilled" ? parseAgentJson(extractionResult.value) : null;
      const advisor = advisorResult.status === "fulfilled" ? parseAgentJson(advisorResult.value) : null;

      if (!extraction && !advisor) {
        return res.status(500).json({ message: "AI analysis failed for both agents" });
      }

      // Currency normalization — defensive guards on AI output.
      const rawCurrency = typeof extraction?.currency === "string" ? extraction.currency.toUpperCase().trim() : "USD";
      let currency = /^[A-Z]{3}$/.test(rawCurrency) ? rawCurrency : "USD";
      // If the user explicitly chose a non-USD currency but the AI defaulted
      // to USD (often because the doc lacks unambiguous currency markers),
      // honour the user's choice.
      if (hintCurrency && hintCurrency !== "USD" && currency === "USD") {
        currency = hintCurrency;
      }
      const rawFxRate = typeof extraction?.fxRate === "number" ? extraction.fxRate : 1;
      const fxRate = (Number.isFinite(rawFxRate) && rawFxRate > 0.0001 && rawFxRate < 10000) ? rawFxRate : 1;
      const safeInt = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0);

      let originalUsd = safeInt(extraction?.originalTotal);
      let adjustedUsd = safeInt(extraction?.adjustedTotal) || originalUsd;
      const originalSource = safeInt(extraction?.originalTotalSource);
      const adjustedSource = safeInt(extraction?.adjustedTotalSource) || originalSource;

      // FX fallback: if the extraction agent failed to convert (e.g. left USD
      // at 0 but populated the source) — fill USD from source × fxRate. Never
      // surface a $0 total when the agent visibly read a number from the doc.
      if (!originalUsd && originalSource > 0 && fxRate > 0) {
        originalUsd = Math.max(0, Math.round(originalSource * fxRate));
      }
      if (!adjustedUsd && adjustedSource > 0 && fxRate > 0) {
        adjustedUsd = Math.max(0, Math.round(adjustedSource * fxRate));
      }
      // Adjusted always ≥ original after fallback.
      if (adjustedUsd < originalUsd) adjustedUsd = originalUsd;

      let extractedVendor = typeof extraction?.vendorName === "string" ? extraction.vendorName.trim() : "";

      // ── Last-resort: scrape the advisor's summary if the extractor punted ──
      // The advisor often writes a clean sentence like:
      //   "Centro Cultural Estación Indianilla is quoting MXN $132,500 (~USD $6,600 at ~20:1) ..."
      // even when the extraction agent returned 0/empty. Pull the USD figure
      // and the leading proper-noun cluster as a fallback. Never overrides a
      // value the extractor did populate.
      const summaryText = typeof advisor?.summary === "string" ? advisor.summary : "";
      if (summaryText) {
        if (!originalUsd && !adjustedUsd) {
          // Prefer a number explicitly labelled USD; fall back to the first $ figure.
          const usdMatch =
            summaryText.match(/USD\s*\$?\s*([\d,]+(?:\.\d+)?)/i) ||
            summaryText.match(/\$\s*([\d,]+(?:\.\d+)?)\s*(?:USD|all-?in|total)/i) ||
            summaryText.match(/\$\s*([\d,]+(?:\.\d+)?)/);
          if (usdMatch) {
            const parsed = Math.round(Number(usdMatch[1].replace(/,/g, "")));
            if (parsed > 0 && parsed < 10_000_000) {
              originalUsd = parsed;
              adjustedUsd = parsed;
            }
          }
        }
        if (!extractedVendor) {
          // First proper-noun cluster at the start of a sentence (the vendor
          // is usually the subject), capped at 6 capitalized words.
          const sentence = summaryText.split(/(?<=[.!?])\s+/)[0] || summaryText;
          const subjectMatch = sentence.match(/^([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ&'.-]*(?:\s+[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ&'.-]*){0,5})/);
          if (subjectMatch && subjectMatch[1].length >= 3) {
            extractedVendor = subjectMatch[1].trim();
          }
        }
      }

      // Merge with safe fallbacks so the client always gets a coherent shape.
      const merged = {
        vendorName: extractedVendor,
        currency,
        fxRate: String(fxRate),
        originalTotal: originalUsd,
        adjustedTotal: adjustedUsd,
        originalTotalSource: originalSource,
        adjustedTotalSource: adjustedSource,
        hiddenFees: Array.isArray(extraction?.hiddenFees) ? extraction.hiddenFees : [],
        summary: typeof advisor?.summary === "string" ? advisor.summary : "",
        tips: Array.isArray(advisor?.tips) ? advisor.tips : [],
        typicalBenchmark: typeof advisor?.typicalBenchmark === "string" ? advisor.typicalBenchmark : "",
      };

      res.json(merged);
    } catch (err) {
      next(err);
    }
  });

  // ── AI Quote Comparison (requires two normalized analyses) ────────────────

  app.post("/api/ai/compare-quotes", async (req, res, next) => {
    try {
      if (!process.env.ANTHROPIC_API_KEY) {
        return res.status(503).json({ message: "AI service not configured" });
      }

      type ComparePayload = {
        vendorName: string;
        category: string;
        originalTotal: number;
        adjustedTotal: number;
        hiddenFees: { name: string; amount: number; severity?: string }[];
        summary: string;
        tips: string[];
        typicalBenchmark: string;
      };

      const { quoteA, quoteB } = req.body as { quoteA?: ComparePayload; quoteB?: ComparePayload };

      const isValidQuote = (q: unknown): q is ComparePayload => {
        if (!q || typeof q !== "object") return false;
        const o = q as Record<string, unknown>;
        return (
          typeof o.vendorName === "string" &&
          typeof o.category === "string" &&
          typeof o.originalTotal === "number" &&
          typeof o.adjustedTotal === "number" &&
          Array.isArray(o.hiddenFees)
        );
      };

      if (!isValidQuote(quoteA) || !isValidQuote(quoteB)) {
        return res.status(400).json({ message: "quoteA and quoteB full analysis payloads required" });
      }

      const formatQuoteForPrompt = (label: string, q: ComparePayload): string => {
        const fees = q.hiddenFees
          .map((f) => `  - ${f.name}: $${typeof f.amount === "number" ? f.amount.toLocaleString() : f.amount}`)
          .join("\n");
        const tips = Array.isArray(q.tips) ? q.tips.filter((t): t is string => typeof t === "string") : [];
        return `${label}: ${q.vendorName} (${q.category})
Headline quote: $${q.originalTotal.toLocaleString()}
Estimated all-in: $${q.adjustedTotal.toLocaleString()}
Summary: ${typeof q.summary === "string" && q.summary.trim() ? q.summary.trim() : "(none)"}
Benchmark / positioning: ${typeof q.typicalBenchmark === "string" && q.typicalBenchmark.trim() ? q.typicalBenchmark.trim() : "(none)"}
Tips from prior analysis:\n${tips.length ? tips.map((t) => `  - ${t}`).join("\n") : "  - (none)"}
Hidden/excluded fees:\n${fees || "  - (none listed)"}`;
      };

      const userText = `Compare these TWO wedding vendor quotes on an apples-to-apples basis. The totals below already include hidden-fee normalization from earlier analysis.\n\n${formatQuoteForPrompt("QUOTE A", quoteA)}\n\n${formatQuoteForPrompt("QUOTE B", quoteB)}\n\nThe couple wants practical guidance: value, risk (fine print gaps), transparency, and what to clarify before deciding.`;

      const response = await anthropic.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 2048,
        system: `You are a wedding budget expert helping couples choose between two vendor proposals.

Return ONLY valid JSON — no markdown, no explanation. Structure:
{
  "overview": "<2-4 sentences tying both quotes together>",
  "differences": ["<meaningful apples-to-apples difference>", "..." ],
  "valueTake": "<1-3 sentences on which quote likely offers stronger overall value under common assumptions — say \"depends\" and name the axes if ambiguous>",
  "finePrintWatchouts": ["<risk or missing clarity>", "..."],
  "questionsToAsk": ["<specific question for vendor(s)>", "..."]
}

Use between 4 and 8 bullets total across differences, finePrintWatchouts, and questionsToAsk combined. Stay neutral; cite uncertainty when totals or inclusions were inferred.`,
        messages: [{ role: "user", content: userText }],
      });

      const textBlock = response.content.find((b) => b.type === "text");
      if (!textBlock || textBlock.type !== "text") {
        return res.status(500).json({ message: "No response from AI" });
      }

      let parsed: unknown;
      try {
        const raw = textBlock.text.replace(/```(?:json)?\n?/g, "").trim();
        parsed = JSON.parse(raw);
      } catch {
        return res.status(500).json({ message: "Could not parse AI response as JSON" });
      }

      res.json(parsed);
    } catch (err) {
      next(err);
    }
  });

  // ── AI Email Draft (analysis-aware vendor emails) ──────────────────────────

  app.post("/api/ai/draft-email", async (req, res, next) => {
    try {
      if (!process.env.ANTHROPIC_API_KEY) {
        return res.status(503).json({ message: "AI service not configured" });
      }

      const draftSchema = z.object({
        quote: z.object({
          vendorName: z.string(),
          category: z.string(),
          currency: z.string().optional(),
          fxRate: z.string().optional(),
          originalTotal: z.number(),
          adjustedTotal: z.number(),
          originalTotalSource: z.number().optional(),
          adjustedTotalSource: z.number().optional(),
          hiddenFees: z.array(z.object({
            name: z.string(),
            amount: z.number(),
            severity: z.string().optional(),
          })).default([]),
          summary: z.string().optional(),
          tips: z.array(z.string()).optional(),
          typicalBenchmark: z.string().optional(),
        }),
        templateType: z.enum([
          "initial-inquiry",
          "follow-up-no-response",
          "follow-up-after-quote",
          "booking-confirmation",
          "clarification",
          "negotiation",
        ]),
        weddingDate: z.string().optional(),
        guestCount: z.string().optional(),
      });

      const parsed = draftSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const { quote, templateType, weddingDate, guestCount } = parsed.data;

      const isForeign = quote.currency && quote.currency !== "USD" && quote.currency.length === 3;
      const topFees = (quote.hiddenFees || [])
        .slice()
        .sort((a, b) => (b.amount || 0) - (a.amount || 0))
        .slice(0, 3)
        .map((f) => `${f.name} (~$${(f.amount || 0).toLocaleString()})`);

      const toneByType: Record<typeof templateType, string> = {
        "initial-inquiry": "warm, curious, opens a conversation; no proposal to react to yet, but you can hint at the budget range",
        "follow-up-no-response": "polite nudge; assumes no proposal received yet; brief and friendly",
        "follow-up-after-quote": "thoughtful and professional; references the proposal received and asks for clarification on the specific hidden-fee items the analysis flagged",
        "booking-confirmation": "confident and grateful; references the agreed all-in figure and next steps",
        "clarification": "direct but warm; explicitly asks the vendor to confirm or revise the hidden-fee items so the couple can compare apples-to-apples",
        "negotiation": "warm but firm; references the gap between quoted and all-in, asks for flexibility (package adjustment, fee reduction, complimentary extras)",
      };

      const contextLines = [
        `Vendor: ${quote.vendorName || "Unknown vendor"}`,
        `Category: ${quote.category || "Wedding Vendor"}`,
        isForeign
          ? `Quoted total: ${quote.currency} ${(quote.originalTotalSource ?? quote.originalTotal).toLocaleString()} (~$${quote.originalTotal.toLocaleString()} USD)`
          : `Quoted total: $${quote.originalTotal.toLocaleString()}`,
        isForeign
          ? `All-in (after hidden fees): ${quote.currency} ${(quote.adjustedTotalSource ?? quote.adjustedTotal).toLocaleString()} (~$${quote.adjustedTotal.toLocaleString()} USD)`
          : `All-in (after hidden fees): $${quote.adjustedTotal.toLocaleString()}`,
        topFees.length > 0 ? `Top hidden fees: ${topFees.join("; ")}` : "Hidden fees: none flagged",
        quote.summary ? `Analysis summary: ${quote.summary}` : null,
        weddingDate ? `Wedding date: ${weddingDate}` : null,
        guestCount ? `Guest count: ${guestCount}` : null,
      ].filter(Boolean).join("\n");

      const system = `You are drafting a wedding vendor email on behalf of a couple. Write a single email that is personalized to the specific findings below — NOT a generic template.

Tone for this template type: ${toneByType[templateType]}

Rules:
- Reference the vendor by name. Reference specific dollar figures (and the foreign-currency equivalent if applicable). Reference 1-3 specific hidden fees by name when they're relevant to the template type.
- Do NOT use bracketed placeholders for things you already know (vendor, totals, fees). Only use brackets for things only the user can fill in: [Your Names], [Wedding Date] if not provided, [Phone / Email].
- Keep the body tight: 4-7 short paragraphs or numbered points max.
- Output ONLY a JSON object with this exact shape (no markdown, no commentary):
{ "subject": "<subject line>", "body": "<email body, plain text with \\n for line breaks>" }`;

      const userText = contextLines;

      const resp = await anthropic.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 768,
        system,
        messages: [{ role: "user", content: userText }],
      });

      const block = resp.content.find((b) => b.type === "text");
      if (!block || block.type !== "text") {
        return res.status(500).json({ message: "No response from AI" });
      }
      const raw = block.text.replace(/```(?:json)?\n?/g, "").trim();
      let out: { subject?: string; body?: string };
      try {
        out = JSON.parse(raw) as { subject?: string; body?: string };
      } catch {
        return res.status(500).json({ message: "Could not parse AI response as JSON" });
      }
      res.json({
        subject: typeof out.subject === "string" ? out.subject : "",
        body: typeof out.body === "string" ? out.body : "",
      });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/ai/suggest-task-bucket — assigns a quick-added task to a month + status.
  // Safe fallback when ANTHROPIC_API_KEY is unset so the page keeps working in dev.
  app.post("/api/ai/suggest-task-bucket", requireAuth, async (req, res, next) => {
    try {
      const schema = z.object({
        name: z.string().min(1).max(200),
        weddingDate: z.string().optional(),
        today: z.string().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const { name } = parsed.data;
      const today = parsed.data.today ? new Date(parsed.data.today) : new Date();
      const wedding = parseWeddingDate(parsed.data.weddingDate ?? null);

      const fallback = (): { timeframe: string; status: "not_started"; reason: string } => {
        if (!wedding) {
          return { timeframe: "unscheduled", status: "not_started", reason: "fallback: no wedding date" };
        }
        const monthsBetween = Math.max(
          0,
          (wedding.getFullYear() - today.getFullYear()) * 12 + (wedding.getMonth() - today.getMonth()),
        );
        const halfBefore = Math.round(monthsBetween / 2);
        const target = new Date(wedding.getFullYear(), wedding.getMonth() - halfBefore, 1);
        const earliest = new Date(today.getFullYear(), today.getMonth(), 1);
        const clamped = target < earliest ? earliest : target;
        const yyyymm = `${clamped.getFullYear()}-${String(clamped.getMonth() + 1).padStart(2, "0")}`;
        return { timeframe: yyyymm, status: "not_started", reason: "fallback: midpoint month" };
      };

      if (!process.env.ANTHROPIC_API_KEY) {
        return res.json(fallback());
      }

      const weddingISO = wedding
        ? `${wedding.getFullYear()}-${String(wedding.getMonth() + 1).padStart(2, "0")}`
        : "unknown";
      const todayISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
      const system = `You assign a wedding-planning task to a target month and an initial status.
Output ONLY a JSON object with this exact shape:
{ "timeframe": "YYYY-MM", "status": "not_started" | "in_progress" | "done", "reason": "<one short sentence>" }
Rules:
- timeframe MUST be between the current month (${todayISO}) and the wedding month (${weddingISO}) inclusive. If the wedding month is "unknown", choose a sensible month 1-4 months from now.
- For typical "book/research X" tasks, use ~6-12 months before the wedding when far out, scaling closer as the wedding nears.
- status is almost always "not_started" unless the task is explicitly past-tense ("Booked photographer" → "done") or active ("Currently researching venues" → "in_progress").
- No markdown, no commentary, JSON only.`;

      try {
        const resp = await anthropic.messages.create({
          model: "claude-haiku-4-5",
          max_tokens: 200,
          system,
          messages: [{ role: "user", content: `Task: ${name}` }],
        });
        const block = resp.content.find((b) => b.type === "text");
        if (!block || block.type !== "text") return res.json(fallback());
        const raw = block.text.replace(/```(?:json)?\n?/g, "").trim();
        const out = JSON.parse(raw) as { timeframe?: string; status?: string; reason?: string };
        const validStatus =
          out.status === "not_started" || out.status === "in_progress" || out.status === "done"
            ? out.status
            : "not_started";
        const validTimeframe =
          typeof out.timeframe === "string" && /^\d{4}-\d{2}$/.test(out.timeframe)
            ? out.timeframe
            : fallback().timeframe;
        return res.json({
          timeframe: validTimeframe,
          status: validStatus,
          reason: typeof out.reason === "string" ? out.reason : "ai suggestion",
        });
      } catch {
        return res.json(fallback());
      }
    } catch (err) {
      next(err);
    }
  });

  // ── AI Budget Generation ────────────────────────────────────────────────────

  app.post("/api/ai/generate-budget", requireAuth, async (req, res, next) => {
    try {
      const schema = z.object({
        location: z.string().optional(),
        weddingDate: z.string().optional(),
        isMultiEvent: z.boolean().optional(),
        events: z
          .array(z.object({ name: z.string(), guestCount: z.string() }))
          .optional(),
        totalBudget: z.number().int().nonnegative().optional(),
        flexibility: z.enum(["strict", "moderate", "flexible"]).optional(),
        guestCount: z.number().int().positive().optional(),
        style: z.enum(["intimate", "standard", "premium", "luxury"]).optional(),
        vision: z.string().optional(),
        enabledCategories: z.array(
          z.object({ id: z.string(), name: z.string() }),
        ),
        extraNotes: z.string().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const input = parsed.data;
      const style: WeddingStyle = input.style ?? "premium";
      const userTotal = input.totalBudget && input.totalBudget > 0 ? input.totalBudget : null;
      const anchoredTotal = userTotal ?? inferTotalBudget(style);

      const fallbackCategories = allocateBudgetFallback(anchoredTotal, input.enabledCategories);
      const fallbackSum = fallbackCategories.reduce((s, c) => s + (c.target || 0), 0);
      // Fallback shape — used when the AI is unavailable or returns unusable
      // output. `mode: "fallback"` lets the client surface this to the user
      // instead of silently displaying a deterministic split.
      const fallback = {
        mode: "fallback" as const,
        totalBudget: fallbackSum,
        categories: fallbackCategories,
        feedback: {
          summary: "Used a baseline allocation — the AI was unavailable. Adjust any number below.",
          tips: [],
          redFlags: [],
          breakdownNotes: [],
        } as BudgetAdvisorFeedback,
      };

      if (!process.env.ANTHROPIC_API_KEY) {
        return res.json(fallback);
      }

      const totalDirective = userTotal
        ? `The user has set a TOTAL BUDGET of $${userTotal}. The sum of all category targets MUST equal $${userTotal} (±$500 from rounding). Do not exceed or fall short by more than $500.`
        : `The user has NOT specified a total. Propose a realistic total based on style "${style}", guest count, location, and events; then allocate within it.`;

      const PLANNER_SYSTEM = `You are a wedding budget planner. Given a couple's situation, allocate a realistic per-category budget.

${totalDirective}

Allocate ONLY to the categories listed in "enabledCategories" (use the exact "name" string for each). Each category target must be a positive integer in US dollars, rounded to the nearest $500, minimum $500. Consider the wedding style, guest count, location cost level, flexibility, vision, and any free-form notes when distributing.

Return ONLY a valid JSON object — no markdown, no commentary. Use this exact structure:
{
  "totalBudget": <integer>,
  "categories": [ { "name": "<exact category name from input>", "target": <integer> } ]
}`;

      // Planner call with a retry-on-parse-failure. Anthropic SDK retries
      // transport-level errors internally; the failure we handle here is the
      // model returning unparseable JSON (commentary / fences / truncation),
      // which the brace extractor handles first and a single stricter retry
      // handles otherwise. max_tokens bumped to 2048 to comfortably fit ~18
      // categories of JSON output.
      let cleaned: { name: string; target: number; sortOrder: number }[] = [];
      const runPlanner = async (systemPrompt: string) => {
        const resp = await anthropic.messages.create({
          model: "claude-opus-4-6",
          max_tokens: 2048,
          system: systemPrompt,
          messages: [{ role: "user", content: JSON.stringify(input) }],
        });
        const textBlock = resp.content.find((b) => b.type === "text");
        if (!textBlock || textBlock.type !== "text") return null;
        const extracted = extractFirstJsonObject(textBlock.text);
        if (!extracted) return null;
        try {
          return JSON.parse(extracted) as {
            totalBudget?: number;
            categories?: { name: string; target: number }[];
          };
        } catch { return null; }
      };

      try {
        let aiResult = await runPlanner(PLANNER_SYSTEM);
        if (!aiResult || !Array.isArray(aiResult.categories)) {
          console.warn("Planner returned unparseable JSON; retrying once with stricter framing.");
          aiResult = await runPlanner(
            PLANNER_SYSTEM + "\n\nIMPORTANT: respond with ONLY the JSON object. No prose, no markdown fences, no commentary. Begin your response with `{` and end with `}`.",
          );
        }
        if (!aiResult || !Array.isArray(aiResult.categories)) {
          console.error("Planner failed after retry — returning fallback.");
          return res.json(fallback);
        }

        cleaned = input.enabledCategories.map((cat, idx) => {
          const match = aiResult!.categories!.find((c) => c.name === cat.name);
          const rawTarget = typeof match?.target === "number" ? match.target : 0;
          const target = Math.max(500, Math.round(rawTarget / 500) * 500);
          return { name: cat.name, target, sortOrder: idx };
        });

        const allValid = cleaned.every((c) => c.target >= 500);
        if (!allValid) return res.json(fallback);
      } catch (e) {
        console.error("AI budget generation failed, using fallback:", e);
        return res.json(fallback);
      }

      // Always derive the authoritative total from the sum of cleaned categories
      // so the UI's "Sum of categories" and "Total budget" can never drift.
      const totalFromCategories = cleaned.reduce((s, c) => s + (c.target || 0), 0);

      // Advisor: separate agent gives the couple a reality check on the allocation.
      // Runs against the cleaned numbers (the user will actually see) so its
      // feedback is always self-consistent with the allocation. Best-effort —
      // a failure does not block the response.
      let feedback: BudgetAdvisorFeedback | null = null;
      try {
        const ADVISOR_SYSTEM = `You are a wedding budget advisor reviewing a proposed allocation for a real couple.

The user's situation will be provided as JSON. A planner has already split their budget across categories — that's also included.

Return ONLY a valid JSON object — no markdown, no commentary — with this shape:
{
  "summary": "<1-2 sentences: overall reality check given location, guest count, style, vision>",
  "tips": ["<short actionable tip>", "..."],   // 2-5 items
  "redFlags": ["<allocation that's notably low or high vs market norms>", "..."],   // 0-3 items
  "breakdownNotes": [ { "category": "<exact name>", "note": "<one short sentence: typical range, what to watch out for>" } ]  // one per category
}

Be specific with dollar ranges. Reference the location and guest count. If a category looks tight, say so. If the total seems unrealistic for the style/location, flag it. Use plain language; no fluff.`;

        const advisorInput = {
          ...input,
          proposedTotalBudget: totalFromCategories,
          proposedAllocation: cleaned.map((c) => ({ name: c.name, target: c.target })),
        };

        const advisorResp = await anthropic.messages.create({
          model: "claude-sonnet-4-6",
          // 18 enabled categories × ~80 tokens each = 1440+ for `breakdownNotes`
          // alone. 1024 truncated the JSON for typical inputs; bump to 2048.
          max_tokens: 2048,
          system: ADVISOR_SYSTEM,
          messages: [{ role: "user", content: JSON.stringify(advisorInput) }],
        });
        const advisorBlock = advisorResp.content.find((b) => b.type === "text");
        if (advisorBlock && advisorBlock.type === "text") {
          // Use the same brace-walking extractor the planner uses so prose,
          // fences, or trailing commentary don't silently kill feedback.
          const extracted = extractFirstJsonObject(advisorBlock.text);
          if (!extracted) {
            console.error("Advisor JSON could not be extracted from response:", advisorBlock.text.slice(0, 200));
            throw new Error("advisor-unparseable");
          }
          const parsedAdvisor = JSON.parse(extracted) as Partial<BudgetAdvisorFeedback>;
          feedback = {
            summary: typeof parsedAdvisor.summary === "string" ? parsedAdvisor.summary : "",
            tips: Array.isArray(parsedAdvisor.tips)
              ? parsedAdvisor.tips.filter((t): t is string => typeof t === "string")
              : [],
            redFlags: Array.isArray(parsedAdvisor.redFlags)
              ? parsedAdvisor.redFlags.filter((t): t is string => typeof t === "string")
              : [],
            breakdownNotes: Array.isArray(parsedAdvisor.breakdownNotes)
              ? parsedAdvisor.breakdownNotes.filter(
                  (n): n is { category: string; note: string } =>
                    !!n && typeof n === "object" && typeof (n as { category?: unknown }).category === "string" && typeof (n as { note?: unknown }).note === "string",
                )
              : [],
          };
        }
      } catch (e) {
        console.error("AI budget advisor failed (best-effort):", e);
      }

      return res.json({ mode: "ai" as const, totalBudget: totalFromCategories, categories: cleaned, feedback });
    } catch (err) {
      next(err);
    }
  });

  // ── Google OAuth — link/unlink ───────────────────────────────────────────────

  app.get("/auth/google", requireAuth, passport.authenticate("google", {
    scope: [
      "https://www.googleapis.com/auth/drive.file",
      "https://www.googleapis.com/auth/gmail.send",
    ],
    accessType: "offline",
    prompt: "consent",
  }));

  app.get("/auth/google/callback",
    requireAuth,
    passport.authenticate("google", { failureRedirect: "/home?google=error", session: false }),
    (_req, res) => { res.redirect("/home?google=linked"); },
  );

  app.delete("/api/google/disconnect", requireAuth, async (req, res, next) => {
    try {
      await storage.deleteOAuthToken(req.user!.id, "google");
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  app.get("/api/google/status", requireAuth, async (req, res, next) => {
    try {
      const token = await storage.getOAuthToken(req.user!.id, "google");
      res.json({ linked: !!token });
    } catch (err) { next(err); }
  });

  // ── Google Drive export ──────────────────────────────────────────────────────

  app.post("/api/drive/export/budget", requireAuth, async (req, res, next) => {
    try {
      const userId = req.user!.id;
      const [budgetData, categories, items] = await Promise.all([
        storage.getBudget(userId),
        storage.getBudgetCategories(userId),
        storage.getBudgetItems(userId),
      ]);
      const total = budgetData?.totalBudget ?? 0;
      const rows = ["Category,Target ($),Spent ($),Remaining ($)"];
      for (const cat of categories) {
        const spent = items.filter((i) => i.categoryId === cat.id).reduce((s, i) => s + i.cost, 0);
        rows.push(`"${cat.name}",${cat.target},${spent},${Math.max(0, cat.target - spent)}`);
      }
      rows.push(`"TOTAL",${total},,`);
      const url = await exportToDrive(userId, "Unveil Budget.csv", rows.join("\n"), "text/csv");
      res.json({ url });
    } catch (err) { next(err); }
  });

  app.post("/api/drive/export/guests", requireAuth, async (req, res, next) => {
    try {
      const guestList = await storage.getGuests(req.user!.id);
      const rows = ["Name,Plus One,RSVP,Dietary,Table,Side,Notes"];
      for (const g of guestList) {
        rows.push(`"${g.name}",${g.plusOne ? "Yes" : "No"},"${g.rsvp}","${g.dietary}","${g.table}","${g.side}","${g.notes}"`);
      }
      const url = await exportToDrive(req.user!.id, "Unveil Guest List.csv", rows.join("\n"), "text/csv");
      res.json({ url });
    } catch (err) { next(err); }
  });

  app.post("/api/drive/export/milestones", requireAuth, async (req, res, next) => {
    try {
      const items = await storage.getMilestones(req.user!.id);
      const rows = ["Milestone,Timeframe,Status,Target Date"];
      for (const m of items) {
        rows.push(`"${m.label}","${m.timeframe}","${m.done ? "Done" : "Pending"}","${m.targetDate ?? ""}"`);
      }
      const url = await exportToDrive(req.user!.id, "Unveil Milestones.csv", rows.join("\n"), "text/csv");
      res.json({ url });
    } catch (err) { next(err); }
  });

  app.post("/api/drive/export/vendors", requireAuth, async (req, res, next) => {
    try {
      const vendorList = await storage.getVendors(req.user!.id);
      const rows = ["Category,Vendor,Contact,Email,Phone,Status,Deposit ($),Deposit Due,Final ($),Final Due,Notes"];
      for (const v of vendorList) {
        rows.push(`"${v.category}","${v.vendorName}","${v.contactName ?? ""}","${v.email ?? ""}","${v.phone ?? ""}","${v.status}",${v.depositAmount ?? ""},"${v.depositDue ?? ""}",${v.finalAmount ?? ""},"${v.finalDue ?? ""}","${v.notes ?? ""}"`);
      }
      const url = await exportToDrive(req.user!.id, "Unveil Vendors.csv", rows.join("\n"), "text/csv");
      res.json({ url });
    } catch (err) { next(err); }
  });

  app.post("/api/drive/export/quote", requireAuth, async (req, res, next) => {
    try {
      const { content, fileName } = req.body as { content: string; fileName?: string };
      if (!content?.trim()) return res.status(400).json({ message: "content required" });
      const url = await exportToDrive(req.user!.id, fileName || "Unveil Quote Analysis.txt", content, "text/plain");
      res.json({ url });
    } catch (err) { next(err); }
  });

  // ── Gmail send ───────────────────────────────────────────────────────────────

  app.post("/api/gmail/send", requireAuth, async (req, res, next) => {
    try {
      const { to, subject, body } = req.body as { to: string; subject: string; body: string };
      if (!to || !subject || !body) return res.status(400).json({ message: "to, subject, body required" });
      await sendGmail(req.user!.id, to, subject, body);
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  return httpServer;
}
