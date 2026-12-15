import { boolean, integer, jsonb, numeric, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { BookingStatus, Currency, Language, Role, TourStatus } from "./tours.ts";

// Zrcadlí migrations/*.sql – tabulky se zakládají migracemi, ne Drizzlem.

export const profiles = pgTable("profiles", {
  userId: text("user_id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull().default(""),
  whatsapp: text("whatsapp").notNull().default(""),
  role: text("role").$type<Role>().notNull().default("tourist"),
  isAdmin: boolean("is_admin").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const guides = pgTable("guides", {
  userId: text("user_id").primaryKey(),
  city: text("city").notNull(),
  languages: text("languages").array().$type<Language[]>().notNull().default([]),
  bio: text("bio").notNull().default(""),
  whyMe: text("why_me").notNull().default(""),
  photoKey: text("photo_key"),
  approved: boolean("approved").notNull().default(false),
  verified: boolean("verified").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const tours = pgTable("tours", {
  id: uuid("id").primaryKey().defaultRandom(),
  guideId: text("guide_id").notNull(),
  title: text("title").notNull(),
  city: text("city").notNull(),
  area: text("area").notNull().default(""),
  description: text("description").notNull().default(""),
  highlights: text("highlights").notNull().default(""),
  durationH: numeric("duration_h", { mode: "number" }).notNull(),
  languages: text("languages").array().$type<Language[]>().notNull().default([]),
  price: integer("price").notNull(),
  currency: text("currency").$type<Currency>().notNull(),
  maxGroup: integer("max_group").notNull(),
  meetingPoint: text("meeting_point").notNull(),
  status: text("status").$type<TourStatus>().notNull().default("published"),
  hiddenByAdmin: boolean("hidden_by_admin").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const tourPhotos = pgTable("tour_photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  tourId: uuid("tour_id").notNull(),
  storageKey: text("storage_key").notNull(),
  position: integer("position").notNull().default(0),
});

export const tourSlots = pgTable("tour_slots", {
  id: uuid("id").primaryKey().defaultRandom(),
  tourId: uuid("tour_id").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  capacity: integer("capacity").notNull(),
  bookedCount: integer("booked_count").notNull().default(0),
});

export const bookings = pgTable("bookings", {
  id: uuid("id").primaryKey().defaultRandom(),
  slotId: uuid("slot_id").notNull(),
  touristId: text("tourist_id").notNull(),
  persons: integer("persons").notNull(),
  message: text("message").notNull().default(""),
  status: text("status").$type<BookingStatus>().notNull().default("requested"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reviews = pgTable("reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id").notNull(),
  stars: integer("stars").notNull(),
  text: text("text").notNull().default(""),
  hiddenByAdmin: boolean("hidden_by_admin").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Zpětná vazba (migrations/002_feedback.sql). Kind/rating viz lib/feedback-format.ts.
export const feedback = pgTable("feedback", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  kind: text("kind").notNull(),
  question: text("question"),
  rating: text("rating"),
  message: text("message"),
  who: text("who"),
  od: text("od"),
  tourId: uuid("tour_id"),
  locale: text("locale"),
  pageUrl: text("page_url"),
  appVersion: text("app_version"),
  account: text("account"),
  role: text("role"),
  userAgent: text("user_agent"),
  viewport: text("viewport"),
  lastError: text("last_error"),
  githubIssueUrl: text("github_issue_url"),
});

// Překlady obsahu (migrations/003_content_translations.sql); čte a zapisuje lib/content-translations.ts.
export const contentTranslations = pgTable("content_translations", {
  kind: text("kind").$type<"tour" | "guide">().notNull(),
  refId: text("ref_id").notNull(),
  locale: text("locale").notNull(),
  fields: jsonb("fields").$type<Record<string, string>>().notNull().default({}),
  machine: boolean("machine").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
