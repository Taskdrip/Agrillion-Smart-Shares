import { pgTable, serial, integer, text, numeric, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const spinsTable = pgTable("spins", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  prize: text("prize").notNull(),
  prizeType: text("prize_type").notNull(),
  amount: numeric("amount", { precision: 18, scale: 4 }).notNull().default("0"),
  streak: integer("streak").notNull().default(1),
  spunAt: timestamp("spun_at").notNull().defaultNow(),
});

export const insertSpinSchema = createInsertSchema(spinsTable).omit({ id: true, spunAt: true });
export type InsertSpin = z.infer<typeof insertSpinSchema>;
export type Spin = typeof spinsTable.$inferSelect;
