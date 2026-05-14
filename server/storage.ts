import { eq, and, asc } from "drizzle-orm";
import { db } from "./db";
import {
  users, guests, vendors, notes, milestones, planningTasks, payments,
  budget, budgetCategories, budgetItems, quotes, quoteComparisons, userOAuthTokens,
  type User, type InsertUser,
  type Guest, type InsertGuest,
  type Vendor, type InsertVendor,
  type Note, type InsertNote,
  type Milestone, type InsertMilestone,
  type PlanningTask, type InsertPlanningTask,
  type Payment, type InsertPayment,
  type Budget,
  type BudgetCategory, type InsertBudgetCategory,
  type BudgetItem, type InsertBudgetItem,
  type Quote, type InsertQuote,
  type QuoteComparison, type InsertQuoteComparison,
  type OAuthToken,
} from "@shared/schema";

// ── Interface ────────────────────────────────────────────────────────────────

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, data: Partial<Pick<User, "yourName" | "partnerName" | "weddingDate">>): Promise<User | undefined>;

  // Guests
  getGuests(userId: string): Promise<Guest[]>;
  createGuest(userId: string, guest: InsertGuest): Promise<Guest>;
  updateGuest(id: string, userId: string, data: Partial<InsertGuest>): Promise<Guest | undefined>;
  deleteGuest(id: string, userId: string): Promise<boolean>;

  // Vendors
  getVendors(userId: string): Promise<Vendor[]>;
  createVendor(userId: string, vendor: InsertVendor): Promise<Vendor>;
  updateVendor(id: string, userId: string, data: Partial<InsertVendor>): Promise<Vendor | undefined>;
  deleteVendor(id: string, userId: string): Promise<boolean>;

  // Notes
  getNotes(userId: string): Promise<Note[]>;
  createNote(userId: string, note: InsertNote): Promise<Note>;
  updateNote(id: string, userId: string, data: Partial<InsertNote> & { updatedAt?: Date }): Promise<Note | undefined>;
  deleteNote(id: string, userId: string): Promise<boolean>;

  // Milestones
  getMilestones(userId: string): Promise<Milestone[]>;
  createMilestone(userId: string, milestone: InsertMilestone): Promise<Milestone>;
  createMilestones(userId: string, milestones: InsertMilestone[]): Promise<Milestone[]>;
  updateMilestone(id: string, userId: string, data: Partial<InsertMilestone>): Promise<Milestone | undefined>;
  deleteMilestone(id: string, userId: string): Promise<boolean>;

  // Planning Tasks
  getPlanningTasks(userId: string): Promise<PlanningTask[]>;
  createPlanningTask(userId: string, task: InsertPlanningTask): Promise<PlanningTask>;
  updatePlanningTask(id: string, userId: string, data: Partial<InsertPlanningTask>): Promise<PlanningTask | undefined>;
  deletePlanningTask(id: string, userId: string): Promise<boolean>;

  // Payments
  getPayments(userId: string): Promise<Payment[]>;
  createPayment(userId: string, payment: InsertPayment): Promise<Payment>;
  createPayments(userId: string, payments: InsertPayment[]): Promise<Payment[]>;
  updatePayment(id: string, userId: string, data: Partial<InsertPayment>): Promise<Payment | undefined>;
  deletePayment(id: string, userId: string): Promise<boolean>;

  // Budget
  getBudget(userId: string): Promise<Budget | undefined>;
  upsertBudget(userId: string, totalBudget: number): Promise<Budget>;

  // Budget Categories
  getBudgetCategories(userId: string): Promise<BudgetCategory[]>;
  createBudgetCategory(userId: string, category: InsertBudgetCategory): Promise<BudgetCategory>;
  createBudgetCategories(userId: string, categories: InsertBudgetCategory[]): Promise<BudgetCategory[]>;
  updateBudgetCategory(id: string, userId: string, data: Partial<InsertBudgetCategory>): Promise<BudgetCategory | undefined>;
  deleteBudgetCategory(id: string, userId: string): Promise<boolean>;
  deleteAllBudgetCategories(userId: string): Promise<void>;

  // Budget Items
  getBudgetItems(userId: string): Promise<BudgetItem[]>;
  getBudgetItemsByCategory(categoryId: string, userId: string): Promise<BudgetItem[]>;
  getBudgetItemByQuoteId(quoteId: string, userId: string): Promise<BudgetItem | undefined>;
  createBudgetItem(userId: string, item: InsertBudgetItem): Promise<BudgetItem>;
  updateBudgetItem(id: string, userId: string, data: Partial<InsertBudgetItem>): Promise<BudgetItem | undefined>;
  deleteBudgetItem(id: string, userId: string): Promise<boolean>;

  // Quotes
  getQuotes(userId: string): Promise<Quote[]>;
  getQuote(id: string, userId: string): Promise<Quote | undefined>;
  createQuote(userId: string, quote: InsertQuote): Promise<Quote>;
  updateQuote(id: string, userId: string, data: Partial<InsertQuote>): Promise<Quote | undefined>;
  deleteQuote(id: string, userId: string): Promise<boolean>;

  // Quote Comparisons
  getQuoteComparisons(userId: string): Promise<QuoteComparison[]>;
  createQuoteComparison(userId: string, data: InsertQuoteComparison): Promise<QuoteComparison>;
  deleteQuoteComparison(id: string, userId: string): Promise<boolean>;

  // OAuth Tokens
  getOAuthToken(userId: string, provider: string): Promise<OAuthToken | undefined>;
  upsertOAuthToken(userId: string, provider: string, tokens: { accessToken: string; refreshToken?: string; expiresAt?: Date; scope?: string }): Promise<OAuthToken>;
  deleteOAuthToken(userId: string, provider: string): Promise<void>;
}

// ── DatabaseStorage ───────────────────────────────────────────────────────────

export class DatabaseStorage implements IStorage {

  // ── Users ──────────────────────────────────────────────────────────────────

  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(data: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values({
      username: data.username,
      password: data.password,
      yourName: data.yourName ?? "",
      partnerName: data.partnerName ?? "",
      weddingDate: data.weddingDate ?? null,
    }).returning();
    return user;
  }

  async updateUser(
    id: string,
    data: Partial<Pick<User, "yourName" | "partnerName" | "weddingDate">>,
  ): Promise<User | undefined> {
    const [user] = await db.update(users).set(data).where(eq(users.id, id)).returning();
    return user;
  }

  // ── Guests ─────────────────────────────────────────────────────────────────

  async getGuests(userId: string): Promise<Guest[]> {
    return db.select().from(guests).where(eq(guests.userId, userId));
  }

  async createGuest(userId: string, data: InsertGuest): Promise<Guest> {
    const [guest] = await db.insert(guests).values({
      ...data,
      userId,
      plusOne: data.plusOne ?? false,
      rsvp: data.rsvp ?? "pending",
      dietary: data.dietary ?? "",
      table: data.table ?? "",
      side: data.side ?? "both",
      notes: data.notes ?? "",
    }).returning();
    return guest;
  }

  async updateGuest(id: string, userId: string, data: Partial<InsertGuest>): Promise<Guest | undefined> {
    const [guest] = await db.update(guests)
      .set(data)
      .where(and(eq(guests.id, id), eq(guests.userId, userId)))
      .returning();
    return guest;
  }

  async deleteGuest(id: string, userId: string): Promise<boolean> {
    const result = await db.delete(guests)
      .where(and(eq(guests.id, id), eq(guests.userId, userId)))
      .returning({ id: guests.id });
    return result.length > 0;
  }

  // ── Vendors ────────────────────────────────────────────────────────────────

  async getVendors(userId: string): Promise<Vendor[]> {
    return db.select().from(vendors).where(eq(vendors.userId, userId));
  }

  async createVendor(userId: string, data: InsertVendor): Promise<Vendor> {
    const [vendor] = await db.insert(vendors).values({
      ...data,
      userId,
      vendorName: data.vendorName ?? "",
      contactName: data.contactName ?? "",
      email: data.email ?? "",
      phone: data.phone ?? "",
      status: data.status ?? "searching",
      depositAmount: data.depositAmount ?? "",
      depositDue: data.depositDue ?? "",
      finalAmount: data.finalAmount ?? "",
      finalDue: data.finalDue ?? "",
      notes: data.notes ?? "",
    }).returning();
    return vendor;
  }

  async updateVendor(id: string, userId: string, data: Partial<InsertVendor>): Promise<Vendor | undefined> {
    const [vendor] = await db.update(vendors)
      .set(data)
      .where(and(eq(vendors.id, id), eq(vendors.userId, userId)))
      .returning();
    return vendor;
  }

  async deleteVendor(id: string, userId: string): Promise<boolean> {
    const result = await db.delete(vendors)
      .where(and(eq(vendors.id, id), eq(vendors.userId, userId)))
      .returning({ id: vendors.id });
    return result.length > 0;
  }

  // ── Notes ──────────────────────────────────────────────────────────────────

  async getNotes(userId: string): Promise<Note[]> {
    return db.select().from(notes).where(eq(notes.userId, userId));
  }

  async createNote(userId: string, data: InsertNote): Promise<Note> {
    const now = new Date();
    const [note] = await db.insert(notes).values({
      ...data,
      userId,
      title: data.title ?? "",
      content: data.content ?? "",
      tags: data.tags ?? [],
      createdAt: now,
      updatedAt: now,
    }).returning();
    return note;
  }

  async updateNote(id: string, userId: string, data: Partial<InsertNote> & { updatedAt?: Date }): Promise<Note | undefined> {
    const [note] = await db.update(notes)
      .set({ ...data, updatedAt: data.updatedAt ?? new Date() })
      .where(and(eq(notes.id, id), eq(notes.userId, userId)))
      .returning();
    return note;
  }

  async deleteNote(id: string, userId: string): Promise<boolean> {
    const result = await db.delete(notes)
      .where(and(eq(notes.id, id), eq(notes.userId, userId)))
      .returning({ id: notes.id });
    return result.length > 0;
  }

  // ── Milestones ─────────────────────────────────────────────────────────────

  async getMilestones(userId: string): Promise<Milestone[]> {
    return db.select().from(milestones)
      .where(eq(milestones.userId, userId))
      .orderBy(asc(milestones.sortOrder), asc(milestones.id));
  }

  async createMilestone(userId: string, data: InsertMilestone): Promise<Milestone> {
    const [milestone] = await db.insert(milestones).values({
      ...data,
      userId,
      done: data.done ?? false,
      targetDate: data.targetDate ?? null,
      sortOrder: data.sortOrder ?? 0,
    }).returning();
    return milestone;
  }

  async createMilestones(userId: string, items: InsertMilestone[]): Promise<Milestone[]> {
    if (items.length === 0) return [];
    return db.insert(milestones).values(
      items.map((m) => ({
        ...m,
        userId,
        done: m.done ?? false,
        targetDate: m.targetDate ?? null,
        sortOrder: m.sortOrder ?? 0,
      }))
    ).returning();
  }

  async updateMilestone(id: string, userId: string, data: Partial<InsertMilestone>): Promise<Milestone | undefined> {
    const [milestone] = await db.update(milestones)
      .set(data)
      .where(and(eq(milestones.id, id), eq(milestones.userId, userId)))
      .returning();
    return milestone;
  }

  async deleteMilestone(id: string, userId: string): Promise<boolean> {
    const result = await db.delete(milestones)
      .where(and(eq(milestones.id, id), eq(milestones.userId, userId)))
      .returning({ id: milestones.id });
    return result.length > 0;
  }

  // ── Planning Tasks ─────────────────────────────────────────────────────────

  async getPlanningTasks(userId: string): Promise<PlanningTask[]> {
    return db.select().from(planningTasks).where(eq(planningTasks.userId, userId));
  }

  async createPlanningTask(userId: string, data: InsertPlanningTask): Promise<PlanningTask> {
    const [task] = await db.insert(planningTasks).values({
      ...data,
      userId,
      category: data.category ?? "General",
      dueDate: data.dueDate ?? "",
      assignee: data.assignee ?? "self",
      status: data.status ?? "not_started",
    }).returning();
    return task;
  }

  async updatePlanningTask(id: string, userId: string, data: Partial<InsertPlanningTask>): Promise<PlanningTask | undefined> {
    const [task] = await db.update(planningTasks)
      .set(data)
      .where(and(eq(planningTasks.id, id), eq(planningTasks.userId, userId)))
      .returning();
    return task;
  }

  async deletePlanningTask(id: string, userId: string): Promise<boolean> {
    const result = await db.delete(planningTasks)
      .where(and(eq(planningTasks.id, id), eq(planningTasks.userId, userId)))
      .returning({ id: planningTasks.id });
    return result.length > 0;
  }

  // ── Payments ───────────────────────────────────────────────────────────────

  async getPayments(userId: string): Promise<Payment[]> {
    return db.select().from(payments)
      .where(eq(payments.userId, userId))
      .orderBy(asc(payments.sortOrder), asc(payments.createdAt));
  }

  async createPayment(userId: string, data: InsertPayment): Promise<Payment> {
    const [payment] = await db.insert(payments).values({
      ...data,
      userId,
      vendorId: data.vendorId ?? null,
      paid: data.paid ?? false,
      sortOrder: data.sortOrder ?? 0,
    }).returning();
    return payment;
  }

  async createPayments(userId: string, items: InsertPayment[]): Promise<Payment[]> {
    if (items.length === 0) return [];
    return db.insert(payments).values(
      items.map((p) => ({
        ...p,
        userId,
        vendorId: p.vendorId ?? null,
        paid: p.paid ?? false,
        sortOrder: p.sortOrder ?? 0,
      }))
    ).returning();
  }

  async updatePayment(id: string, userId: string, data: Partial<InsertPayment>): Promise<Payment | undefined> {
    const [payment] = await db.update(payments)
      .set(data)
      .where(and(eq(payments.id, id), eq(payments.userId, userId)))
      .returning();
    return payment;
  }

  async deletePayment(id: string, userId: string): Promise<boolean> {
    const result = await db.delete(payments)
      .where(and(eq(payments.id, id), eq(payments.userId, userId)))
      .returning({ id: payments.id });
    return result.length > 0;
  }

  // ── Budget ─────────────────────────────────────────────────────────────────

  async getBudget(userId: string): Promise<Budget | undefined> {
    const [b] = await db.select().from(budget).where(eq(budget.userId, userId));
    return b;
  }

  async upsertBudget(userId: string, totalBudget: number): Promise<Budget> {
    const [b] = await db.insert(budget)
      .values({ userId, totalBudget, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: budget.userId,
        set: { totalBudget, updatedAt: new Date() },
      })
      .returning();
    return b;
  }

  // ── Budget Categories ──────────────────────────────────────────────────────

  async getBudgetCategories(userId: string): Promise<BudgetCategory[]> {
    return db.select().from(budgetCategories).where(eq(budgetCategories.userId, userId));
  }

  async createBudgetCategory(userId: string, data: InsertBudgetCategory): Promise<BudgetCategory> {
    const [cat] = await db.insert(budgetCategories).values({
      ...data,
      userId,
      target: data.target ?? 0,
      sortOrder: data.sortOrder ?? 0,
    }).returning();
    return cat;
  }

  async createBudgetCategories(userId: string, items: InsertBudgetCategory[]): Promise<BudgetCategory[]> {
    if (items.length === 0) return [];
    return db.insert(budgetCategories).values(
      items.map((c) => ({
        ...c,
        userId,
        target: c.target ?? 0,
        sortOrder: c.sortOrder ?? 0,
      }))
    ).returning();
  }

  async updateBudgetCategory(id: string, userId: string, data: Partial<InsertBudgetCategory>): Promise<BudgetCategory | undefined> {
    const [cat] = await db.update(budgetCategories)
      .set(data)
      .where(and(eq(budgetCategories.id, id), eq(budgetCategories.userId, userId)))
      .returning();
    return cat;
  }

  async deleteBudgetCategory(id: string, userId: string): Promise<boolean> {
    const result = await db.delete(budgetCategories)
      .where(and(eq(budgetCategories.id, id), eq(budgetCategories.userId, userId)))
      .returning({ id: budgetCategories.id });
    return result.length > 0;
  }

  async deleteAllBudgetCategories(userId: string): Promise<void> {
    await db.delete(budgetCategories).where(eq(budgetCategories.userId, userId));
  }

  // ── Budget Items ───────────────────────────────────────────────────────────

  async getBudgetItems(userId: string): Promise<BudgetItem[]> {
    return db.select().from(budgetItems).where(eq(budgetItems.userId, userId));
  }

  async getBudgetItemsByCategory(categoryId: string, userId: string): Promise<BudgetItem[]> {
    return db.select().from(budgetItems)
      .where(and(eq(budgetItems.categoryId, categoryId), eq(budgetItems.userId, userId)));
  }

  async getBudgetItemByQuoteId(quoteId: string, userId: string): Promise<BudgetItem | undefined> {
    const [item] = await db.select().from(budgetItems)
      .where(and(eq(budgetItems.quoteId, quoteId), eq(budgetItems.userId, userId)));
    return item;
  }

  async createBudgetItem(userId: string, data: InsertBudgetItem): Promise<BudgetItem> {
    const [item] = await db.insert(budgetItems).values({
      ...data,
      userId,
      cost: data.cost ?? 0,
      amountPaid: data.amountPaid ?? 0,
      paid: data.paid ?? false,
      quoteId: data.quoteId ?? null,
    }).returning();
    return item;
  }

  async updateBudgetItem(id: string, userId: string, data: Partial<InsertBudgetItem>): Promise<BudgetItem | undefined> {
    const [item] = await db.update(budgetItems)
      .set(data)
      .where(and(eq(budgetItems.id, id), eq(budgetItems.userId, userId)))
      .returning();
    return item;
  }

  async deleteBudgetItem(id: string, userId: string): Promise<boolean> {
    const result = await db.delete(budgetItems)
      .where(and(eq(budgetItems.id, id), eq(budgetItems.userId, userId)))
      .returning({ id: budgetItems.id });
    return result.length > 0;
  }

  // ── Quotes ─────────────────────────────────────────────────────────────────

  async getQuotes(userId: string): Promise<Quote[]> {
    return db.select().from(quotes).where(eq(quotes.userId, userId));
  }

  async getQuote(id: string, userId: string): Promise<Quote | undefined> {
    const [q] = await db.select().from(quotes)
      .where(and(eq(quotes.id, id), eq(quotes.userId, userId)));
    return q;
  }

  async createQuote(userId: string, data: InsertQuote): Promise<Quote> {
    const [q] = await db.insert(quotes).values({
      ...data,
      userId,
      vendorName: data.vendorName ?? "",
      fileName: data.fileName ?? "",
      category: data.category ?? "",
      originalTotal: data.originalTotal ?? 0,
      adjustedTotal: data.adjustedTotal ?? 0,
      currency: data.currency ?? "USD",
      fxRate: data.fxRate ?? "1",
      originalTotalSource: data.originalTotalSource ?? 0,
      adjustedTotalSource: data.adjustedTotalSource ?? 0,
      hiddenFees: data.hiddenFees ?? "[]",
      summary: data.summary ?? "",
      tips: data.tips ?? [],
      typicalBenchmark: data.typicalBenchmark ?? "",
      source: data.source ?? "quote-analyzer",
    }).returning();
    return q;
  }

  async updateQuote(id: string, userId: string, data: Partial<InsertQuote>): Promise<Quote | undefined> {
    const [q] = await db.update(quotes)
      .set(data)
      .where(and(eq(quotes.id, id), eq(quotes.userId, userId)))
      .returning();
    return q;
  }

  async deleteQuote(id: string, userId: string): Promise<boolean> {
    const result = await db.delete(quotes)
      .where(and(eq(quotes.id, id), eq(quotes.userId, userId)))
      .returning({ id: quotes.id });
    return result.length > 0;
  }

  // ── Quote Comparisons ──────────────────────────────────────────────────────

  async getQuoteComparisons(userId: string): Promise<QuoteComparison[]> {
    return db.select().from(quoteComparisons).where(eq(quoteComparisons.userId, userId));
  }
  async createQuoteComparison(userId: string, data: InsertQuoteComparison): Promise<QuoteComparison> {
    const [c] = await db.insert(quoteComparisons).values({
      ...data,
      userId,
      vendorAName: data.vendorAName ?? "",
      vendorBName: data.vendorBName ?? "",
      adjustedTotalA: data.adjustedTotalA ?? 0,
      adjustedTotalB: data.adjustedTotalB ?? 0,
      quoteAId: data.quoteAId ?? null,
      quoteBId: data.quoteBId ?? null,
      insights: data.insights ?? "{}",
    }).returning();
    return c;
  }
  async deleteQuoteComparison(id: string, userId: string): Promise<boolean> {
    const result = await db.delete(quoteComparisons)
      .where(and(eq(quoteComparisons.id, id), eq(quoteComparisons.userId, userId)))
      .returning({ id: quoteComparisons.id });
    return result.length > 0;
  }

  async getOAuthToken(userId: string, provider: string): Promise<OAuthToken | undefined> {
    const [token] = await db.select().from(userOAuthTokens)
      .where(and(eq(userOAuthTokens.userId, userId), eq(userOAuthTokens.provider, provider)));
    return token;
  }

  async upsertOAuthToken(userId: string, provider: string, tokens: { accessToken: string; refreshToken?: string; expiresAt?: Date; scope?: string }): Promise<OAuthToken> {
    const existing = await this.getOAuthToken(userId, provider);
    if (existing) {
      const [updated] = await db.update(userOAuthTokens)
        .set({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken ?? existing.refreshToken, expiresAt: tokens.expiresAt, scope: tokens.scope })
        .where(and(eq(userOAuthTokens.userId, userId), eq(userOAuthTokens.provider, provider)))
        .returning();
      return updated;
    }
    const [created] = await db.insert(userOAuthTokens).values({ userId, provider, ...tokens }).returning();
    return created;
  }

  async deleteOAuthToken(userId: string, provider: string): Promise<void> {
    await db.delete(userOAuthTokens)
      .where(and(eq(userOAuthTokens.userId, userId), eq(userOAuthTokens.provider, provider)));
  }
}

// ── MemoryStorage ─────────────────────────────────────────────────────────────
// In-memory implementation used while we run without a real Postgres locally.
// Data is lost on server restart. Swap the export below to `new DatabaseStorage()`
// once `DATABASE_URL` is wired in and `npm run db:push` has been applied.

function uid(): string {
  return (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));
}

export class MemoryStorage implements IStorage {
  private users = new Map<string, User>();
  private guests = new Map<string, Guest>();
  private vendors = new Map<string, Vendor>();
  private notes = new Map<string, Note>();
  private milestones = new Map<string, Milestone>();
  private planningTasks = new Map<string, PlanningTask>();
  private payments = new Map<string, Payment>();
  private budgets = new Map<string, Budget>(); // keyed by userId
  private budgetCategories = new Map<string, BudgetCategory>();
  private budgetItems = new Map<string, BudgetItem>();
  private quotes = new Map<string, Quote>();
  private quoteComparisons = new Map<string, QuoteComparison>();
  private oauthTokens = new Map<string, OAuthToken>(); // keyed by `${userId}:${provider}`

  // Users
  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }
  async getUserByUsername(username: string): Promise<User | undefined> {
    const all = Array.from(this.users.values());
    return all.find((u) => u.username === username);
  }
  async createUser(data: InsertUser): Promise<User> {
    const user: User = {
      id: uid(),
      username: data.username,
      password: data.password,
      yourName: data.yourName ?? "",
      partnerName: data.partnerName ?? "",
      weddingDate: data.weddingDate ?? null,
    };
    this.users.set(user.id, user);
    return user;
  }
  async updateUser(
    id: string,
    data: Partial<Pick<User, "yourName" | "partnerName" | "weddingDate">>,
  ): Promise<User | undefined> {
    const u = this.users.get(id);
    if (!u) return undefined;
    const updated = { ...u, ...data };
    this.users.set(id, updated);
    return updated;
  }

  // Guests
  async getGuests(userId: string): Promise<Guest[]> {
    return Array.from(this.guests.values()).filter((g) => g.userId === userId);
  }
  async createGuest(userId: string, data: InsertGuest): Promise<Guest> {
    const g: Guest = {
      id: uid(),
      userId,
      name: data.name,
      plusOne: data.plusOne ?? false,
      rsvp: data.rsvp ?? "pending",
      dietary: data.dietary ?? "",
      table: data.table ?? "",
      side: data.side ?? "both",
      notes: data.notes ?? "",
      createdAt: new Date(),
    };
    this.guests.set(g.id, g);
    return g;
  }
  async updateGuest(id: string, userId: string, data: Partial<InsertGuest>): Promise<Guest | undefined> {
    const g = this.guests.get(id);
    if (!g || g.userId !== userId) return undefined;
    const updated = { ...g, ...data };
    this.guests.set(id, updated);
    return updated;
  }
  async deleteGuest(id: string, userId: string): Promise<boolean> {
    const g = this.guests.get(id);
    if (!g || g.userId !== userId) return false;
    this.guests.delete(id);
    return true;
  }

  // Vendors
  async getVendors(userId: string): Promise<Vendor[]> {
    return Array.from(this.vendors.values()).filter((v) => v.userId === userId);
  }
  async createVendor(userId: string, data: InsertVendor): Promise<Vendor> {
    const v: Vendor = {
      id: uid(),
      userId,
      category: data.category,
      vendorName: data.vendorName ?? "",
      contactName: data.contactName ?? "",
      email: data.email ?? "",
      phone: data.phone ?? "",
      status: data.status ?? "searching",
      depositAmount: data.depositAmount ?? "",
      depositDue: data.depositDue ?? "",
      finalAmount: data.finalAmount ?? "",
      finalDue: data.finalDue ?? "",
      notes: data.notes ?? "",
      createdAt: new Date(),
    };
    this.vendors.set(v.id, v);
    return v;
  }
  async updateVendor(id: string, userId: string, data: Partial<InsertVendor>): Promise<Vendor | undefined> {
    const v = this.vendors.get(id);
    if (!v || v.userId !== userId) return undefined;
    const updated = { ...v, ...data };
    this.vendors.set(id, updated);
    return updated;
  }
  async deleteVendor(id: string, userId: string): Promise<boolean> {
    const v = this.vendors.get(id);
    if (!v || v.userId !== userId) return false;
    this.vendors.delete(id);
    return true;
  }

  // Notes
  async getNotes(userId: string): Promise<Note[]> {
    return Array.from(this.notes.values()).filter((n) => n.userId === userId);
  }
  async createNote(userId: string, data: InsertNote): Promise<Note> {
    const now = new Date();
    const n: Note = {
      id: uid(),
      userId,
      title: data.title ?? "",
      content: data.content ?? "",
      tags: data.tags ?? [],
      createdAt: now,
      updatedAt: now,
    };
    this.notes.set(n.id, n);
    return n;
  }
  async updateNote(id: string, userId: string, data: Partial<InsertNote> & { updatedAt?: Date }): Promise<Note | undefined> {
    const n = this.notes.get(id);
    if (!n || n.userId !== userId) return undefined;
    const updated: Note = { ...n, ...data, tags: data.tags ?? n.tags, updatedAt: data.updatedAt ?? new Date() };
    this.notes.set(id, updated);
    return updated;
  }
  async deleteNote(id: string, userId: string): Promise<boolean> {
    const n = this.notes.get(id);
    if (!n || n.userId !== userId) return false;
    this.notes.delete(id);
    return true;
  }

  // Milestones
  async getMilestones(userId: string): Promise<Milestone[]> {
    return Array.from(this.milestones.values())
      .filter((m) => m.userId === userId)
      .sort((a, b) => (a.sortOrder - b.sortOrder) || a.id.localeCompare(b.id));
  }
  async createMilestone(userId: string, data: InsertMilestone): Promise<Milestone> {
    const status = (data as { status?: string }).status ?? "not_started";
    const m: Milestone = {
      id: uid(),
      userId,
      label: data.label,
      timeframe: data.timeframe,
      done: data.done ?? status === "done",
      status,
      targetDate: data.targetDate ?? null,
      sortOrder: data.sortOrder ?? 0,
    };
    this.milestones.set(m.id, m);
    return m;
  }
  async createMilestones(userId: string, items: InsertMilestone[]): Promise<Milestone[]> {
    const created: Milestone[] = [];
    for (const item of items) created.push(await this.createMilestone(userId, item));
    return created;
  }
  async updateMilestone(id: string, userId: string, data: Partial<InsertMilestone>): Promise<Milestone | undefined> {
    const m = this.milestones.get(id);
    if (!m || m.userId !== userId) return undefined;
    const updated = { ...m, ...data };
    this.milestones.set(id, updated);
    return updated;
  }
  async deleteMilestone(id: string, userId: string): Promise<boolean> {
    const m = this.milestones.get(id);
    if (!m || m.userId !== userId) return false;
    this.milestones.delete(id);
    return true;
  }

  // Planning Tasks
  async getPlanningTasks(userId: string): Promise<PlanningTask[]> {
    return Array.from(this.planningTasks.values()).filter((t) => t.userId === userId);
  }
  async createPlanningTask(userId: string, data: InsertPlanningTask): Promise<PlanningTask> {
    const t: PlanningTask = {
      id: uid(),
      userId,
      name: data.name,
      category: data.category ?? "General",
      dueDate: data.dueDate ?? "",
      assignee: data.assignee ?? "self",
      status: data.status ?? "not_started",
      createdAt: new Date(),
    };
    this.planningTasks.set(t.id, t);
    return t;
  }
  async updatePlanningTask(id: string, userId: string, data: Partial<InsertPlanningTask>): Promise<PlanningTask | undefined> {
    const t = this.planningTasks.get(id);
    if (!t || t.userId !== userId) return undefined;
    const updated = { ...t, ...data };
    this.planningTasks.set(id, updated);
    return updated;
  }
  async deletePlanningTask(id: string, userId: string): Promise<boolean> {
    const t = this.planningTasks.get(id);
    if (!t || t.userId !== userId) return false;
    this.planningTasks.delete(id);
    return true;
  }

  // Payments
  async getPayments(userId: string): Promise<Payment[]> {
    return Array.from(this.payments.values())
      .filter((p) => p.userId === userId)
      .sort((a, b) => (a.sortOrder - b.sortOrder) || a.createdAt.getTime() - b.createdAt.getTime());
  }
  async createPayment(userId: string, data: InsertPayment): Promise<Payment> {
    const p: Payment = {
      id: uid(),
      userId,
      vendorId: data.vendorId ?? null,
      date: data.date,
      label: data.label,
      amount: data.amount,
      paid: data.paid ?? false,
      sortOrder: data.sortOrder ?? 0,
      createdAt: new Date(),
    };
    this.payments.set(p.id, p);
    return p;
  }
  async createPayments(userId: string, items: InsertPayment[]): Promise<Payment[]> {
    const created: Payment[] = [];
    for (const item of items) created.push(await this.createPayment(userId, item));
    return created;
  }
  async updatePayment(id: string, userId: string, data: Partial<InsertPayment>): Promise<Payment | undefined> {
    const p = this.payments.get(id);
    if (!p || p.userId !== userId) return undefined;
    const updated = { ...p, ...data };
    this.payments.set(id, updated);
    return updated;
  }
  async deletePayment(id: string, userId: string): Promise<boolean> {
    const p = this.payments.get(id);
    if (!p || p.userId !== userId) return false;
    this.payments.delete(id);
    return true;
  }

  // Budget
  async getBudget(userId: string): Promise<Budget | undefined> {
    return this.budgets.get(userId);
  }
  async upsertBudget(userId: string, totalBudget: number): Promise<Budget> {
    const existing = this.budgets.get(userId);
    const b: Budget = {
      id: existing?.id ?? uid(),
      userId,
      totalBudget,
      updatedAt: new Date(),
    };
    this.budgets.set(userId, b);
    return b;
  }

  // Budget Categories
  async getBudgetCategories(userId: string): Promise<BudgetCategory[]> {
    return Array.from(this.budgetCategories.values()).filter((c) => c.userId === userId);
  }
  async createBudgetCategory(userId: string, data: InsertBudgetCategory): Promise<BudgetCategory> {
    const c: BudgetCategory = {
      id: uid(),
      userId,
      name: data.name,
      target: data.target ?? 0,
      sortOrder: data.sortOrder ?? 0,
    };
    this.budgetCategories.set(c.id, c);
    return c;
  }
  async createBudgetCategories(userId: string, items: InsertBudgetCategory[]): Promise<BudgetCategory[]> {
    const created: BudgetCategory[] = [];
    for (const item of items) created.push(await this.createBudgetCategory(userId, item));
    return created;
  }
  async updateBudgetCategory(id: string, userId: string, data: Partial<InsertBudgetCategory>): Promise<BudgetCategory | undefined> {
    const c = this.budgetCategories.get(id);
    if (!c || c.userId !== userId) return undefined;
    const updated = { ...c, ...data };
    this.budgetCategories.set(id, updated);
    return updated;
  }
  async deleteBudgetCategory(id: string, userId: string): Promise<boolean> {
    const c = this.budgetCategories.get(id);
    if (!c || c.userId !== userId) return false;
    // Cascade: remove items in this category
    Array.from(this.budgetItems.entries()).forEach(([itemId, item]) => {
      if (item.categoryId === id) this.budgetItems.delete(itemId);
    });
    this.budgetCategories.delete(id);
    return true;
  }
  async deleteAllBudgetCategories(userId: string): Promise<void> {
    Array.from(this.budgetCategories.entries()).forEach(([id, c]) => {
      if (c.userId === userId) this.budgetCategories.delete(id);
    });
    Array.from(this.budgetItems.entries()).forEach(([id, item]) => {
      if (item.userId === userId) this.budgetItems.delete(id);
    });
  }

  // Budget Items
  async getBudgetItems(userId: string): Promise<BudgetItem[]> {
    return Array.from(this.budgetItems.values()).filter((i) => i.userId === userId);
  }
  async getBudgetItemsByCategory(categoryId: string, userId: string): Promise<BudgetItem[]> {
    return Array.from(this.budgetItems.values()).filter((i) => i.userId === userId && i.categoryId === categoryId);
  }
  async getBudgetItemByQuoteId(quoteId: string, userId: string): Promise<BudgetItem | undefined> {
    return Array.from(this.budgetItems.values()).find((i) => i.userId === userId && i.quoteId === quoteId);
  }
  async createBudgetItem(userId: string, data: InsertBudgetItem): Promise<BudgetItem> {
    const i: BudgetItem = {
      id: uid(),
      userId,
      categoryId: data.categoryId,
      name: data.name,
      cost: data.cost ?? 0,
      amountPaid: data.amountPaid ?? 0,
      paid: data.paid ?? false,
      quoteId: data.quoteId ?? null,
      createdAt: new Date(),
    };
    this.budgetItems.set(i.id, i);
    return i;
  }
  async updateBudgetItem(id: string, userId: string, data: Partial<InsertBudgetItem>): Promise<BudgetItem | undefined> {
    const i = this.budgetItems.get(id);
    if (!i || i.userId !== userId) return undefined;
    const updated = { ...i, ...data };
    this.budgetItems.set(id, updated);
    return updated;
  }
  async deleteBudgetItem(id: string, userId: string): Promise<boolean> {
    const i = this.budgetItems.get(id);
    if (!i || i.userId !== userId) return false;
    this.budgetItems.delete(id);
    return true;
  }

  // Quotes
  async getQuotes(userId: string): Promise<Quote[]> {
    return Array.from(this.quotes.values()).filter((q) => q.userId === userId);
  }
  async getQuote(id: string, userId: string): Promise<Quote | undefined> {
    const q = this.quotes.get(id);
    if (!q || q.userId !== userId) return undefined;
    return q;
  }
  async createQuote(userId: string, data: InsertQuote): Promise<Quote> {
    const q: Quote = {
      id: uid(),
      userId,
      vendorName: data.vendorName ?? "",
      fileName: data.fileName ?? "",
      category: data.category ?? "",
      originalTotal: data.originalTotal ?? 0,
      adjustedTotal: data.adjustedTotal ?? 0,
      currency: data.currency ?? "USD",
      fxRate: data.fxRate ?? "1",
      originalTotalSource: data.originalTotalSource ?? 0,
      adjustedTotalSource: data.adjustedTotalSource ?? 0,
      hiddenFees: data.hiddenFees ?? "[]",
      summary: data.summary ?? "",
      tips: data.tips ?? [],
      typicalBenchmark: data.typicalBenchmark ?? "",
      source: data.source ?? "quote-analyzer",
      createdAt: new Date(),
    };
    this.quotes.set(q.id, q);
    return q;
  }
  async updateQuote(id: string, userId: string, data: Partial<InsertQuote>): Promise<Quote | undefined> {
    const q = this.quotes.get(id);
    if (!q || q.userId !== userId) return undefined;
    const updated = { ...q, ...data };
    this.quotes.set(id, updated);
    return updated;
  }
  async deleteQuote(id: string, userId: string): Promise<boolean> {
    const q = this.quotes.get(id);
    if (!q || q.userId !== userId) return false;
    // Mirror Postgres ON DELETE SET NULL on budgetItems.quoteId
    Array.from(this.budgetItems.entries()).forEach(([itemId, item]) => {
      if (item.quoteId === id) {
        this.budgetItems.set(itemId, { ...item, quoteId: null });
      }
    });
    // Mirror Postgres ON DELETE SET NULL on quoteComparisons.quoteAId / quoteBId
    Array.from(this.quoteComparisons.entries()).forEach(([cid, c]) => {
      if (c.quoteAId === id || c.quoteBId === id) {
        this.quoteComparisons.set(cid, {
          ...c,
          quoteAId: c.quoteAId === id ? null : c.quoteAId,
          quoteBId: c.quoteBId === id ? null : c.quoteBId,
        });
      }
    });
    this.quotes.delete(id);
    return true;
  }

  // Quote Comparisons
  async getQuoteComparisons(userId: string): Promise<QuoteComparison[]> {
    return Array.from(this.quoteComparisons.values()).filter((c) => c.userId === userId);
  }
  async createQuoteComparison(userId: string, data: InsertQuoteComparison): Promise<QuoteComparison> {
    const c: QuoteComparison = {
      id: uid(),
      userId,
      vendorAName: data.vendorAName ?? "",
      vendorBName: data.vendorBName ?? "",
      adjustedTotalA: data.adjustedTotalA ?? 0,
      adjustedTotalB: data.adjustedTotalB ?? 0,
      quoteAId: data.quoteAId ?? null,
      quoteBId: data.quoteBId ?? null,
      insights: data.insights ?? "{}",
      createdAt: new Date(),
    };
    this.quoteComparisons.set(c.id, c);
    return c;
  }
  async deleteQuoteComparison(id: string, userId: string): Promise<boolean> {
    const c = this.quoteComparisons.get(id);
    if (!c || c.userId !== userId) return false;
    this.quoteComparisons.delete(id);
    return true;
  }

  // OAuth Tokens
  async getOAuthToken(userId: string, provider: string): Promise<OAuthToken | undefined> {
    return this.oauthTokens.get(`${userId}:${provider}`);
  }
  async upsertOAuthToken(userId: string, provider: string, tokens: { accessToken: string; refreshToken?: string; expiresAt?: Date; scope?: string }): Promise<OAuthToken> {
    const key = `${userId}:${provider}`;
    const existing = this.oauthTokens.get(key);
    const t: OAuthToken = {
      id: existing?.id ?? uid(),
      userId,
      provider,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken ?? existing?.refreshToken ?? null,
      expiresAt: tokens.expiresAt ?? null,
      scope: tokens.scope ?? null,
      createdAt: existing?.createdAt ?? new Date(),
    };
    this.oauthTokens.set(key, t);
    return t;
  }
  async deleteOAuthToken(userId: string, provider: string): Promise<void> {
    this.oauthTokens.delete(`${userId}:${provider}`);
  }
}

// In-memory while running without a real Postgres. Swap to `new DatabaseStorage()`
// when DATABASE_URL is configured and `npm run db:push` has been run.
export const storage = new MemoryStorage();
