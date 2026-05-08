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
} from "@shared/schema";
import { z } from "zod";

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

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // ── Auth ────────────────────────────────────────────────────────────────────

  app.get("/api/user", (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    return res.json(req.user);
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
        return res.status(201).json(user);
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
          return res.json(user);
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

      const { quoteText, vendorName, category, fileData } = req.body as {
        quoteText?: string;
        vendorName?: string;
        category?: string;
        fileData?: { base64: string; mimeType: string; fileName: string };
      };

      if (!quoteText?.trim() && !fileData) {
        return res.status(400).json({ message: "quoteText or fileData required" });
      }

      const userContent: Anthropic.ContentBlockParam[] = [
        {
          type: "text",
          text: `Vendor: ${vendorName || "Unknown"}\nCategory: ${category || "Wedding Vendor"}${quoteText?.trim() ? `\n\nAdditional context:\n${quoteText}` : ""}`,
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

      const response = await anthropic.messages.create({
        model: "claude-opus-4-6",
        max_tokens: 2048,
        system: `You are a wedding budget expert who analyzes vendor quotes. Extract pricing details and identify costs that are excluded from the headline price.

Return ONLY a valid JSON object — no markdown, no explanation. Use this exact structure:
{
  "originalTotal": <number: the base/quoted price the vendor advertises>,
  "adjustedTotal": <number: true all-in cost including all fees>,
  "hiddenFees": [
    { "name": "<fee name>", "amount": <number>, "severity": "warning" | "info" }
  ],
  "summary": "<1-2 sentence finding summary>"
}

Use "warning" severity for fees that are commonly hidden or misleading (admin fees, service charges, overtime). Use "info" for standard expected costs (tax, required rentals).
If you cannot determine an exact amount for a fee, estimate based on typical industry rates and note it's an estimate in the name.
If the quote text is too vague to extract numbers, make reasonable estimates based on the vendor category and any numbers mentioned.`,
        messages: [{ role: "user", content: userContent }],
      });

      const textBlock = response.content.find((b) => b.type === "text");
      if (!textBlock || textBlock.type !== "text") {
        return res.status(500).json({ message: "No response from AI" });
      }

      let parsed: unknown;
      try {
        // Strip any markdown code fences if present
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
