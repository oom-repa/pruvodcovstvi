"use server";

import { and, eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import pg from "pg";
import { getOwnGuide, requireGuide, requireProfile } from "@/lib/access";
import { requireAdmin } from "@/lib/auth";
import { saveTranslationsFromForm } from "@/lib/content-translations";
import { db } from "@/lib/db";
import { isDemoEmail } from "@/lib/demo-account";
import { resetDemoData } from "@/lib/demo-seed.mjs";
import { ensureDemoUsers } from "@/lib/demo-users.mjs";
import { getBookingForParty, getGuestBooking, GUEST_PREFIX, isDemoUser } from "@/lib/queries";
import { bookings, guides, profiles, reviews, tourPhotos, tourSlots, tours } from "@/lib/schema";
import { newPhotoKey, uploadUrl } from "@/lib/storage";
import { bookingActions, CURRENCIES, freeSeats, LANGUAGES, parseGuestContact, TIME_ZONE, type BookingAction, type BookingStatus, type Currency, type Language } from "@/lib/tours";

// Všechny zápisy. Každá akce si ověří přihlášení a vlastnictví (v zadání „RLS“).

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const languages = (form: FormData) =>
  form.getAll("languages").map(String).filter((l): l is Language => LANGUAGES.includes(l as Language));

export async function setLocale(locale: "cs" | "en") {
  (await cookies()).set("NEXT_LOCALE", locale, { maxAge: 60 * 60 * 24 * 365, path: "/" });
  revalidatePath("/", "layout");
}

export async function updateProfile(form: FormData) {
  const profile = await requireProfile();
  await db()
    .update(profiles)
    .set({ name: text(form, "name") || profile.name, phone: text(form, "phone"), whatsapp: text(form, "whatsapp") })
    .where(eq(profiles.userId, profile.userId));
  revalidatePath("/", "layout");
}

/** Presigned URL pro nahrání fotek (max. 5); klíče leží pod id uživatele. */
export async function photoUploads(count: number) {
  const profile = await requireProfile();
  return Promise.all(
    Array.from({ length: Math.min(Math.max(count, 0), 5) }, async () => {
      const key = newPhotoKey(profile.userId);
      return { key, url: await uploadUrl(key) };
    }),
  );
}

/** Fotky smí odkazovat jen na vlastní nahrané soubory. */
const ownKeys = (form: FormData, userId: string) =>
  form
    .getAll("photoKeys")
    .map(String)
    .filter((k) => k.startsWith(`${userId}/`))
    .slice(0, 5);

/** Založení nebo úprava profilu průvodce. Nový průvodce čeká na schválení adminem. */
export async function saveGuide(form: FormData) {
  const profile = await requireProfile();
  // Demo účty mají pevnou roli: demo turista ani demo provozovatel se průvodcem nestane.
  if (isDemoEmail(profile.email) && !(await getOwnGuide(profile.userId))) throw new Error("Demo účet nemůže změnit roli");
  const [photoKey] = ownKeys(form, profile.userId);
  const values = { city: text(form, "city"), languages: languages(form), bio: text(form, "bio"), whyMe: text(form, "whyMe") };
  await db()
    .insert(guides)
    .values({ userId: profile.userId, ...values, photoKey })
    .onConflictDoUpdate({ target: guides.userId, set: photoKey ? { ...values, photoKey } : values });
  await db().update(profiles).set({ role: "guide" }).where(eq(profiles.userId, profile.userId));
  await saveTranslationsFromForm("guide", profile.userId, { whyMe: values.whyMe, bio: values.bio }, form);
  revalidatePath("/", "layout");
  redirect("/guide");
}

function tourValues(form: FormData) {
  const currency = text(form, "currency");
  return {
    title: text(form, "title"),
    city: text(form, "city"),
    area: text(form, "area"),
    description: text(form, "description"),
    highlights: text(form, "highlights"),
    durationH: Number(text(form, "durationH")) || 1,
    languages: languages(form),
    price: Math.max(0, Math.round(Number(text(form, "price")) || 0)),
    currency: (CURRENCIES.includes(currency as Currency) ? currency : "CZK") as Currency,
    maxGroup: Math.max(1, Math.round(Number(text(form, "maxGroup")) || 1)),
    meetingPoint: text(form, "meetingPoint"),
    status: text(form, "status") === "draft" ? ("draft" as const) : ("published" as const),
  };
}

const translatableTour = (v: ReturnType<typeof tourValues>) => ({ title: v.title, description: v.description, highlights: v.highlights });

/** Nová prohlídka; fotky už jsou nahrané v Object Storage, přichází jen jejich klíče. Vrací id. */
export async function createTour(form: FormData) {
  const { profile } = await requireGuide();
  const values = tourValues(form);
  const [tour] = await db()
    .insert(tours)
    .values({ guideId: profile.userId, ...values })
    .returning({ id: tours.id });
  await saveTranslationsFromForm("tour", tour.id, translatableTour(values), form);
  const keys = ownKeys(form, profile.userId);
  if (keys.length) {
    await db()
      .insert(tourPhotos)
      .values(keys.map((storageKey, position) => ({ tourId: tour.id, storageKey, position })));
  }
  revalidatePath("/");
  return tour.id;
}

export async function updateTour(id: string, form: FormData) {
  const { profile } = await requireGuide();
  const values = tourValues(form);
  const [before] = await db()
    .select({ status: tours.status })
    .from(tours)
    .where(and(eq(tours.id, id), eq(tours.guideId, profile.userId)));
  const updated = await db()
    .update(tours)
    .set(values)
    .where(and(eq(tours.id, id), eq(tours.guideId, profile.userId)))
    .returning({ id: tours.id });
  if (updated.length) await saveTranslationsFromForm("tour", id, translatableTour(values), form);
  revalidatePath(`/guide/tours/${id}`);
  // Právě zveřejněná prohlídka (z konceptu) → stránka se zeptá „Co vás zdrželo?“
  redirect(`/guide/tours/${id}${before?.status === "draft" && values.status === "published" ? "?published=1" : ""}`);
}

/** Nový termín: datum a čas v pražském čase, kapacita nejvýš max. skupina. */
export async function addSlot(tourId: string, form: FormData) {
  const { profile } = await requireGuide();
  const [tour] = await db()
    .select({ maxGroup: tours.maxGroup })
    .from(tours)
    .where(and(eq(tours.id, tourId), eq(tours.guideId, profile.userId)));
  if (!tour) throw new Error("Not found");
  const local = text(form, "startsAt").replace("T", " "); // z <input type="datetime-local">
  const capacity = Math.min(tour.maxGroup, Math.max(1, Number(text(form, "capacity")) || tour.maxGroup));
  await db()
    .insert(tourSlots)
    .values({ tourId, startsAt: sql`(${local}::timestamp AT TIME ZONE ${TIME_ZONE})`, capacity });
  revalidatePath(`/guide/tours/${tourId}`);
}

/** Smazání termínu, na který zatím nikdo nemá rezervaci. */
export async function deleteSlot(slotId: string) {
  const { profile } = await requireGuide();
  await db().execute(sql`
    DELETE FROM tour_slots s USING tours t
    WHERE s.id = ${slotId} AND t.id = s.tour_id AND t.guide_id = ${profile.userId}
      AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.slot_id = s.id)`);
  revalidatePath("/guide", "layout");
}

/** Žádost turisty o rezervaci termínu. */
export async function requestBooking(slotId: string, form: FormData) {
  const profile = await requireProfile();
  const [slot] = await db()
    .select({ slot: tourSlots, guideId: tours.guideId })
    .from(tourSlots)
    .innerJoin(tours, eq(tours.id, tourSlots.tourId))
    .where(eq(tourSlots.id, slotId));
  if (!slot || slot.guideId === profile.userId) throw new Error("Not allowed");
  const persons = Math.max(1, Math.round(Number(text(form, "persons")) || 1));
  if (persons > freeSeats(slot.slot) || slot.slot.startsAt <= new Date()) {
    redirect(`/tours/${slot.slot.tourId}?error=capacity`);
  }
  const [booking] = await db()
    .insert(bookings)
    .values({ slotId, touristId: profile.userId, persons, message: text(form, "message") })
    .returning({ id: bookings.id });
  redirect(`/bookings/${booking.id}?new=1`);
}

/** Změna stavu rezervace stranou, které to bookingActions povolí. */
export async function changeBooking(id: string, action: Exclude<BookingAction, "review">) {
  const profile = await requireProfile();
  const data = await getBookingForParty(id, profile.userId);
  if (!data) throw new Error("Not found");
  const allowed = bookingActions({ ...data.booking, startsAt: data.slot.startsAt, hasReview: !!data.review }, data.as);
  if (!allowed.includes(action)) throw new Error("Not allowed");

  if (action === "confirm") {
    // Atomicky: místa se přičtou, jen pokud se ještě vejdou; jinak se nic nezmění.
    const ok = await db().transaction(async (tx) => {
      const seats = await tx
        .update(tourSlots)
        .set({ bookedCount: sql`${tourSlots.bookedCount} + ${data.booking.persons}` })
        .where(and(eq(tourSlots.id, data.slot.id), sql`${tourSlots.bookedCount} + ${data.booking.persons} <= ${tourSlots.capacity}`))
        .returning({ id: tourSlots.id });
      if (!seats.length) return false;
      await tx.update(bookings).set({ status: "confirmed" }).where(and(eq(bookings.id, id), eq(bookings.status, "requested")));
      return true;
    });
    if (!ok) redirect(`/bookings/${id}?error=capacity`);
  } else if (action === "cancel") {
    await cancelBooking(data);
  } else {
    const status = { reject: "rejected", cancel: "cancelled", complete: "completed", no_show: "no_show" } as const;
    await db().update(bookings).set({ status: status[action] }).where(eq(bookings.id, id));
  }
  revalidatePath(`/bookings/${id}`);
  revalidatePath("/guide");
}

/** Zrušení rezervace; u potvrzené se místa zase uvolní. */
async function cancelBooking(data: { booking: { id: string; status: BookingStatus; persons: number }; slot: { id: string } }) {
  await db().transaction(async (tx) => {
    const [cancelled] = await tx
      .update(bookings)
      .set({ status: "cancelled" })
      .where(and(eq(bookings.id, data.booking.id), eq(bookings.status, data.booking.status)))
      .returning({ id: bookings.id });
    if (cancelled && data.booking.status === "confirmed") {
      await tx
        .update(tourSlots)
        .set({ bookedCount: sql`${tourSlots.bookedCount} - ${data.booking.persons}` })
        .where(eq(tourSlots.id, data.slot.id));
    }
  });
}

/**
 * Žádost o rezervaci bez účtu: jméno, e-mail nebo WhatsApp, počet osob a zpráva. Host dostane profil
 * s id „guest:…“ (bez přihlášení) a stav rezervace sleduje na tajném odkazu /r/<id rezervace>.
 */
export async function requestGuestBooking(slotId: string, form: FormData) {
  const [slot] = await db().select().from(tourSlots).where(eq(tourSlots.id, slotId));
  if (!slot) throw new Error("Not found");
  const contact = parseGuestContact({ name: text(form, "name"), email: text(form, "email"), whatsapp: text(form, "whatsapp") });
  if (!contact) redirect(`/tours/${slot.tourId}?error=guest`);
  const persons = Math.max(1, Math.round(Number(text(form, "persons")) || 1));
  if (persons > freeSeats(slot) || slot.startsAt <= new Date()) redirect(`/tours/${slot.tourId}?error=capacity`);
  const userId = `${GUEST_PREFIX}${randomUUID()}`;
  const booking = await db().transaction(async (tx) => {
    await tx.insert(profiles).values({ userId, ...contact, role: "tourist" });
    const [created] = await tx
      .insert(bookings)
      .values({ slotId, touristId: userId, persons, message: text(form, "message") })
      .returning({ id: bookings.id });
    return created;
  });
  redirect(`/r/${booking.id}?new=1`);
}

/** Host zruší svou rezervaci z odkazu. */
export async function cancelGuestBooking(id: string) {
  const data = await getGuestBooking(id);
  if (!data) throw new Error("Not found");
  const allowed = bookingActions({ ...data.booking, startsAt: data.slot.startsAt, hasReview: !!data.review }, "tourist");
  if (!allowed.includes("cancel")) throw new Error("Not allowed");
  await cancelBooking(data);
  revalidatePath(`/r/${id}`);
}

/** Recenze turisty k dokončené rezervaci (jedna na rezervaci). */
export async function addReview(bookingId: string, form: FormData) {
  const profile = await requireProfile();
  const data = await getBookingForParty(bookingId, profile.userId);
  if (!data || data.as !== "tourist" || data.booking.status !== "completed") throw new Error("Not allowed");
  const stars = Math.min(5, Math.max(1, Math.round(Number(text(form, "stars")) || 5)));
  await db().insert(reviews).values({ bookingId, stars, text: text(form, "text") }).onConflictDoNothing();
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath(`/tours/${data.tour.id}`);
}

// --- Admin ---
// Demo provozovatel (veřejný demo účet) smí měnit jen ukázková data, ne skutečné účty a obsah.

const demoAdmin = async () => isDemoEmail((await requireAdmin()).email);

export async function setGuideFlags(userId: string, flags: { approved?: boolean; verified?: boolean }) {
  const demoOnly = await demoAdmin();
  if (!(await getOwnGuide(userId))) throw new Error("Not found");
  await db()
    .update(guides)
    .set(flags)
    .where(and(eq(guides.userId, userId), demoOnly ? isDemoUser(guides.userId) : undefined));
  revalidatePath("/", "layout");
}

export async function setTourHidden(id: string, hidden: boolean) {
  const demoOnly = await demoAdmin();
  await db()
    .update(tours)
    .set({ hiddenByAdmin: hidden })
    .where(and(eq(tours.id, id), demoOnly ? isDemoUser(tours.guideId) : undefined));
  revalidatePath("/", "layout");
}

export async function setReviewHidden(id: string, hidden: boolean) {
  const demoOnly = await demoAdmin();
  const demoReview = sql`${reviews.bookingId} IN (
    SELECT b.id FROM bookings b JOIN tour_slots s ON s.id = b.slot_id JOIN tours t ON t.id = s.tour_id
    WHERE ${isDemoUser(sql`b.tourist_id`)} AND ${isDemoUser(sql`t.guide_id`)})`;
  await db()
    .update(reviews)
    .set({ hiddenByAdmin: hidden })
    .where(and(eq(reviews.id, id), demoOnly ? demoReview : undefined));
  revalidatePath("/", "layout");
}

/**
 * „Přegenerovat demo data“: smaže všechna demo data a nahraje výchozí sadu znovu (lib/demo-seed.mjs),
 * včetně demo účtů pro všechny role a termínů relativních k dnešku. Smí každý admin, i demo provozovatel.
 */
export async function regenerateDemoData() {
  await requireAdmin();
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    // Demo účty (neon_auth) založí/srovná, když je k dispozici heslo; data pak smaže a nahraje znovu.
    if (process.env.DEMO_PASSWORD) await ensureDemoUsers(client, process.env.DEMO_PASSWORD);
    await resetDemoData(client);
  } finally {
    await client.end();
  }
  revalidatePath("/", "layout");
}
