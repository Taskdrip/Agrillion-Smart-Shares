import { pgTable, serial, integer, numeric, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const shareBalancesTable = pgTable("share_balances", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  shares: numeric("shares", { precision: 24, scale: 6 }).notNull().default("0"),
  miningRewardsEarned: numeric("mining_rewards_earned", { precision: 24, scale: 6 }).notNull().default("0"),
  totalEarned: numeric("total_earned", { precision: 24, scale: 6 }).notNull().default("0"),
  lastMiningClaimedAt: timestamp("last_mining_claimed_at"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const shareTransactionsTable = pgTable("share_transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  type: text("type").notNull(),
  shares: numeric("shares", { precision: 24, scale: 6 }).notNull(),
  nairaAmount: numeric("naira_amount", { precision: 18, scale: 2 }).notNull(),
  sharePrice: numeric("share_price", { precision: 18, scale: 4 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const globalShareStateTable = pgTable("global_share_state", {
  id: serial("id").primaryKey(),
  totalSold: numeric("total_sold", { precision: 24, scale: 6 }).notNull().default("0"),
  liquidityPool: numeric("liquidity_pool", { precision: 18, scale: 2 }).notNull().default("0"),
  shareDemand: numeric("share_demand", { precision: 18, scale: 2 }).notNull().default("0"),
  totalReferralShares: numeric("total_referral_shares", { precision: 24, scale: 6 }).notNull().default("0"),
  generalPool: numeric("general_pool", { precision: 24, scale: 2 }).notNull().default("0"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertShareBalanceSchema = createInsertSchema(shareBalancesTable).omit({ id: true, updatedAt: true });
export type InsertShareBalance = z.infer<typeof insertShareBalanceSchema>;
export type ShareBalance = typeof shareBalancesTable.$inferSelect;

export const insertShareTransactionSchema = createInsertSchema(shareTransactionsTable).omit({ id: true, createdAt: true });
export type InsertShareTransaction = z.infer<typeof insertShareTransactionSchema>;
export type ShareTransaction = typeof shareTransactionsTable.$inferSelect;

export const insertGlobalShareStateSchema = createInsertSchema(globalShareStateTable).omit({ id: true, updatedAt: true });
export type InsertGlobalShareState = z.infer<typeof insertGlobalShareStateSchema>;
export type GlobalShareState = typeof globalShareStateTable.$inferSelect;
