import { sql } from "drizzle-orm";
import { pgTable, text, varchar, boolean, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ── Users ────────────────────────────────────────────────────────────────────

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  yourName: text("your_name").notNull().default(""),
  partnerName: text("partner_name").notNull().default(""),
  /** Free-form or ISO date string from onboarding / Budget Builder */
  weddingDate: text("wedding_date"),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
}).extend({
  yourName: z.string().optional(),
  partnerName: z.string().optional(),
  weddingDate: z.string().optional().nullable(),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// ── Guests ───────────────────────────────────────────────────────────────────

export const guests = pgTable("guests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  plusOne: boolean("plus_one").notNull().default(false),
  rsvp: text("rsvp").notNull().default("pending"),
  dietary: text("dietary").notNull().default(""),
  table: text("table_assignment").notNull().default(""),
  side: text("side").notNull().default("both"),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertGuestSchema = createInsertSchema(guests).omit({
  id: true,
  userId: true,
  createdAt: true,
});
export type InsertGuest = z.infer<typeof insertGuestSchema>;
export type Guest = typeof guests.$inferSelect;

// ── Vendors ──────────────────────────────────────────────────────────────────

export const vendors = pgTable("vendors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  category: text("category").notNull(),
  vendorName: text("vendor_name").notNull().default(""),
  contactName: text("contact_name").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  status: text("status").notNull().default("searching"),
  depositAmount: text("deposit_amount").notNull().default(""),
  depositDue: text("deposit_due").notNull().default(""),
  finalAmount: text("final_amount").notNull().default(""),
  finalDue: text("final_due").notNull().default(""),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertVendorSchema = createInsertSchema(vendors).omit({
  id: true,
  userId: true,
  createdAt: true,
});
export type InsertVendor = z.infer<typeof insertVendorSchema>;
export type Vendor = typeof vendors.$inferSelect;

// ── Notes ────────────────────────────────────────────────────────────────────

export const notes = pgTable("notes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull().default(""),
  content: text("content").notNull().default(""),
  tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertNoteSchema = createInsertSchema(notes).omit({
  id: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertNote = z.infer<typeof insertNoteSchema>;
export type Note = typeof notes.$inferSelect;

// ── Milestones ───────────────────────────────────────────────────────────────

export const milestones = pgTable("milestones", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  timeframe: text("timeframe").notNull(),
  done: boolean("done").notNull().default(false),
  status: text("status").notNull().default("not_started"),
  targetDate: text("target_date"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const insertMilestoneSchema = createInsertSchema(milestones).omit({
  id: true,
  userId: true,
});
export type InsertMilestone = z.infer<typeof insertMilestoneSchema>;
export type Milestone = typeof milestones.$inferSelect;

// ── Planning Tasks ────────────────────────────────────────────────────────────

export const planningTasks = pgTable("planning_tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category").notNull().default("General"),
  dueDate: text("due_date").notNull().default(""),
  assignee: text("assignee").notNull().default("self"),
  status: text("status").notNull().default("not_started"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPlanningTaskSchema = createInsertSchema(planningTasks).omit({
  id: true,
  userId: true,
  createdAt: true,
});
export type InsertPlanningTask = z.infer<typeof insertPlanningTaskSchema>;
export type PlanningTask = typeof planningTasks.$inferSelect;

// ── Payment Timeline ──────────────────────────────────────────────────────────

export const payments = pgTable("payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  vendorId: varchar("vendor_id").references(() => vendors.id, { onDelete: "set null" }),
  date: text("date").notNull(),
  label: text("label").notNull(),
  amount: text("amount").notNull(),
  paid: boolean("paid").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPaymentSchema = createInsertSchema(payments).omit({
  id: true,
  userId: true,
  createdAt: true,
});
export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type Payment = typeof payments.$inferSelect;

// ── Budget ───────────────────────────────────────────────────────────────────

export const budget = pgTable("budget", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  totalBudget: integer("total_budget").notNull().default(65000),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type Budget = typeof budget.$inferSelect;

// ── Budget Categories ─────────────────────────────────────────────────────────

export const budgetCategories = pgTable("budget_categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  target: integer("target").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const insertBudgetCategorySchema = createInsertSchema(budgetCategories).omit({
  id: true,
  userId: true,
});
export type InsertBudgetCategory = z.infer<typeof insertBudgetCategorySchema>;
export type BudgetCategory = typeof budgetCategories.$inferSelect;

// ── Quotes ────────────────────────────────────────────────────────────────────

export const quotes = pgTable("quotes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  vendorName: text("vendor_name").notNull().default(""),
  fileName: text("file_name").notNull().default(""),
  category: text("category").notNull().default(""),
  // Monetary totals are always stored as USD integers. Source-currency values
  // are kept alongside for transparency / reverse lookup.
  originalTotal: integer("original_total").notNull().default(0),
  adjustedTotal: integer("adjusted_total").notNull().default(0),
  currency: text("currency").notNull().default("USD"),      // ISO 4217
  fxRate: text("fx_rate").notNull().default("1"),           // text to preserve precision
  originalTotalSource: integer("original_total_source").notNull().default(0),
  adjustedTotalSource: integer("adjusted_total_source").notNull().default(0),
  hiddenFees: text("hidden_fees").notNull().default("[]"),
  summary: text("summary").notNull().default(""),
  tips: text("tips").array().notNull().default(sql`'{}'::text[]`),
  typicalBenchmark: text("typical_benchmark").notNull().default(""),
  source: text("source").notNull().default("quote-analyzer"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertQuoteSchema = createInsertSchema(quotes).omit({
  id: true,
  userId: true,
  createdAt: true,
});
export type InsertQuote = z.infer<typeof insertQuoteSchema>;
export type Quote = typeof quotes.$inferSelect;

// ── Quote Comparisons ─────────────────────────────────────────────────────────

export const quoteComparisons = pgTable("quote_comparisons", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  // Vendor names + adjusted totals are denormalized so the library still shows
  // useful info even if one of the source quote rows has been deleted.
  vendorAName: text("vendor_a_name").notNull().default(""),
  vendorBName: text("vendor_b_name").notNull().default(""),
  adjustedTotalA: integer("adjusted_total_a").notNull().default(0),
  adjustedTotalB: integer("adjusted_total_b").notNull().default(0),
  quoteAId: varchar("quote_a_id").references(() => quotes.id, { onDelete: "set null" }),
  quoteBId: varchar("quote_b_id").references(() => quotes.id, { onDelete: "set null" }),
  insights: text("insights").notNull().default("{}"), // JSON-stringified QuoteComparisonInsights
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertQuoteComparisonSchema = createInsertSchema(quoteComparisons).omit({
  id: true,
  userId: true,
  createdAt: true,
});
export type InsertQuoteComparison = z.infer<typeof insertQuoteComparisonSchema>;
export type QuoteComparison = typeof quoteComparisons.$inferSelect;

// ── Budget Items ──────────────────────────────────────────────────────────────

export const budgetItems = pgTable("budget_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  categoryId: varchar("category_id").notNull().references(() => budgetCategories.id, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  /** Total amount committed for this line (USD integer). */
  cost: integer("cost").notNull().default(0),
  /** Amount actually paid so far. Derived "paid" state: amountPaid >= cost. */
  amountPaid: integer("amount_paid").notNull().default(0),
  /** Legacy boolean — keep for backward compat with any existing rows; new rows set 0/0. */
  paid: boolean("paid").notNull().default(false),
  quoteId: varchar("quote_id").references(() => quotes.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertBudgetItemSchema = createInsertSchema(budgetItems).omit({
  id: true,
  userId: true,
  createdAt: true,
});
export type InsertBudgetItem = z.infer<typeof insertBudgetItemSchema>;
export type BudgetItem = typeof budgetItems.$inferSelect;

// ── User OAuth Tokens ─────────────────────────────────────────────────────────

export const userOAuthTokens = pgTable("user_oauth_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token"),
  expiresAt: timestamp("expires_at"),
  scope: text("scope"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type OAuthToken = typeof userOAuthTokens.$inferSelect;
