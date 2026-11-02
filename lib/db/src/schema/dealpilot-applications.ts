import { date, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const dealpilotApplications = pgTable("dealpilot_applications", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  organization: text("organization").notNull(),
  link: text("link").notNull().default(""),
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  status: text("status").notNull().default("Найдено"),
  lastContactDate: date("last_contact_date", { mode: "string" }),
  nextActionDate: date("next_action_date", { mode: "string" }),
  comment: text("comment").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type DealPilotApplication = typeof dealpilotApplications.$inferSelect;
