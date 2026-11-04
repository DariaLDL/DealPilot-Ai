import { date, numeric, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const dealpilotApplications = pgTable("dealpilot_applications", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  organization: text("organization").notNull(),
  link: text("link").notNull().default(""),
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  status: text("status").notNull().default("Найдено"),
  sentDate: date("sent_date", { mode: "string" }),
  lastContactDate: date("last_contact_date", { mode: "string" }),
  nextActionDate: date("next_action_date", { mode: "string" }),
  reminderSnoozedUntil: date("reminder_snoozed_until", { mode: "string" }),
  reminderCompletedDate: date("reminder_completed_date", { mode: "string" }),
  orderAmount: numeric("order_amount", { precision: 14, scale: 2, mode: "number" }),
  paidAmount: numeric("paid_amount", { precision: 14, scale: 2, mode: "number" }),
  responseDate: date("response_date", { mode: "string" }),
  responseResult: text("response_result"),
  completionDate: date("completion_date", { mode: "string" }),
  comment: text("comment").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type DealPilotApplication = typeof dealpilotApplications.$inferSelect;
