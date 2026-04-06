import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const nextOfKinTable = pgTable("next_of_kin", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  relationship: text("relationship").notNull(),
  sharePercentage: integer("share_percentage").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type NextOfKin = typeof nextOfKinTable.$inferSelect;
export type InsertNextOfKin = typeof nextOfKinTable.$inferInsert;
