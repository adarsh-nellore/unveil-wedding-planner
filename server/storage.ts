import { eq, and } from "drizzle-orm";
import { db } from "./db";
import {
  users, guests, vendors, notes, milestones, planningTasks, payments,
  budget, budgetCategories, budgetItems, userOAuthTokens,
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
  type OAuthToken,
} from "@shared/schema";

// ── Interface ────────────────────────────────────────────────────────────────

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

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
  createBudgetItem(userId: string, item: InsertBudgetItem): Promise<BudgetItem>;
  updateBudgetItem(id: string, userId: string, data: Partial<InsertBudgetItem>): Promise<BudgetItem | undefined>;
  deleteBudgetItem(id: string, userId: string): Promise<boolean>;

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
    }).returning();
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
    return db.select().from(milestones).where(eq(milestones.userId, userId));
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
    return db.select().from(payments).where(eq(payments.userId, userId));
  }

  async createPayment(userId: string, data: InsertPayment): Promise<Payment> {
    const [payment] = await db.insert(payments).values({
      ...data,
      userId,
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

  async createBudgetItem(userId: string, data: InsertBudgetItem): Promise<BudgetItem> {
    const [item] = await db.insert(budgetItems).values({
      ...data,
      userId,
      cost: data.cost ?? 0,
      paid: data.paid ?? false,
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

export const storage = new DatabaseStorage();
