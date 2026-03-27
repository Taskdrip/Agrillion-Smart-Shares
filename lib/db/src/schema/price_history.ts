import { pgTable, serial, numeric, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const priceHistoryTable = pgTable("price_history", {
  id: serial("id").primaryKey(),
  price: numeric("price", { precision: 18, scale: 4 }).notNull(),
  demandMultiplier: numeric("demand_multiplier", { precision: 8, scale: 4 }).notNull().default("1"),
  totalSold: numeric("total_sold", { precision: 24, scale: 6 }).notNull(),
  phase: integer("phase").notNull().default(1),
  txVelocity: numeric("tx_velocity", { precision: 10, scale: 2 }).notNull().default("0"),
  volume24h: numeric("volume_24h", { precision: 18, scale: 2 }).notNull().default("0"),
  recordedAt: timestamp("recorded_at").notNull().defaultNow(),
});

export const insertPriceHistorySchema = createInsertSchema(priceHistoryTable).omit({ id: true, recordedAt: true });
export type InsertPriceHistory = z.infer<typeof insertPriceHistorySchema>;
export type PriceHistory = typeof priceHistoryTable.$inferSelect;
