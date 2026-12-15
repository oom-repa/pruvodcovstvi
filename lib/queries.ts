import { and, asc, desc, eq, gt, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getLocale } from "next-intl/server";
import { localizeRows } from "@/lib/content-translations";
import { db } from "@/lib/db";
import { DEMO_DOMAIN } from "@/lib/demo-account";
import { bookings, guides, profiles, reviews, tourPhotos, tourSlots, tours } from "@/lib/schema";
import { contactsVisible, TIME_ZONE, type CatalogFilters, type Locale } from "@/lib/tours";

// Čtení dat. Pravidla soukromí (v zadání „RLS“):
// - kontakty (e-mail, telefon, WhatsApp) a přesný sraz čte jen getBookingForParty, a to jen
//   pro strany potvrzené/dokončené rezervace;
// - neveřejné prohlídky (koncept, skryté adminem, neschválený průvodce) vidí jen vlastník a admin.

// Texty prohlídek a průvodců se vracejí v jazyce rozhraní (překlad z content_translations, jinak originál).
// Výjimka: getOwnTour (formulář úprav) vrací originál.
const uiLocale = async () => (await getLocale()) as Locale;
const localizeCards = async <T extends { id: string }>(rows: T[]) => localizeRows("tour", rows, await uiLocale(), (r) => r.id);
const localizeTitles = async <T extends { tourId: string; tourTitle: string }>(rows: T[]) =>
  localizeRows("tour", rows, await uiLocale(), (r) => r.tourId, (r, f) => (f.title ? { ...r, tourTitle: f.title } : r));

const isUuid = (id: string) => /^[0-9a-f-]{36}$/.test(id);

/** Uživatel patří k ukázkovým datům (e-mail v doméně DEMO_DOMAIN); jen ta smí měnit demo provozovatel. */
export const isDemoUser = (userId: SQL | AnyColumn) =>
  sql<boolean>`${userId} IN (SELECT dp.user_id FROM profiles dp WHERE lower(dp.email) LIKE ${`%${DEMO_DOMAIN}`})`;

/** Prohlídka je veřejná: zveřejněná, neskrytá a od schváleného průvodce. */
const isPublic = sql<boolean>`(${tours.status} = 'published' AND NOT ${tours.hiddenByAdmin} AND ${guides.approved})`;

const firstPhoto = sql<string | null>`(
  SELECT storage_key FROM tour_photos p WHERE p.tour_id = ${tours.id} ORDER BY p.position LIMIT 1
)`;

// Hodnocení prohlídky: recenze z rezervací jejích termínů (bez skrytých adminem).
const tourRating = sql<string | null>`(
  SELECT round(avg(r.stars), 1) FROM reviews r
  JOIN bookings b ON b.id = r.booking_id JOIN tour_slots s ON s.id = b.slot_id
  WHERE s.tour_id = ${tours.id} AND NOT r.hidden_by_admin
)`;
const tourReviewCount = sql<number>`(
  SELECT count(*)::int FROM reviews r
  JOIN bookings b ON b.id = r.booking_id JOIN tour_slots s ON s.id = b.slot_id
  WHERE s.tour_id = ${tours.id} AND NOT r.hidden_by_admin
)`;

const cardColumns = {
  id: tours.id,
  title: tours.title,
  city: tours.city,
  area: tours.area,
  durationH: tours.durationH,
  languages: tours.languages,
  price: tours.price,
  currency: tours.currency,
  status: tours.status,
  hiddenByAdmin: tours.hiddenByAdmin,
  photoKey: firstPhoto,
  rating: tourRating,
  reviewCount: tourReviewCount,
  guideName: profiles.name,
  guideVerified: guides.verified,
};

export type TourCard = Awaited<ReturnType<typeof searchTours>>[number];

/** Katalog: veřejné prohlídky podle filtrů (město bez diakritiky, jazyk, den s volným termínem, cena). */
export async function searchTours(f: CatalogFilters) {
  const where: SQL[] = [isPublic];
  if (f.city) where.push(sql`unaccent(${tours.city}) ILIKE unaccent(${`%${f.city}%`})`);
  if (f.language) where.push(sql`${f.language} = ANY(${tours.languages})`);
  if (f.currency) where.push(eq(tours.currency, f.currency));
  if (f.priceMax) where.push(sql`${tours.price} <= ${f.priceMax}`);
  if (f.date) {
    where.push(sql`EXISTS (
      SELECT 1 FROM tour_slots s WHERE s.tour_id = ${tours.id} AND s.starts_at > now()
        AND s.booked_count < s.capacity AND (s.starts_at AT TIME ZONE ${TIME_ZONE})::date = ${f.date}::date
    )`);
  }
  return localizeCards(
    await db()
      .select(cardColumns)
      .from(tours)
      .innerJoin(guides, eq(guides.userId, tours.guideId))
      .innerJoin(profiles, eq(profiles.userId, tours.guideId))
      .where(and(...where))
      .orderBy(desc(tours.createdAt)),
  );
}

/** Města s veřejnými prohlídkami (nabídka ve filtru). */
export async function catalogCities() {
  const rows = await db()
    .selectDistinct({ city: tours.city })
    .from(tours)
    .innerJoin(guides, eq(guides.userId, tours.guideId))
    .where(isPublic)
    .orderBy(tours.city);
  return rows.map((r) => r.city);
}

const reviewColumns = {
  id: reviews.id,
  stars: reviews.stars,
  text: reviews.text,
  createdAt: reviews.createdAt,
  authorName: profiles.name,
  tourId: tourSlots.tourId,
  tourTitle: tours.title,
  hiddenByAdmin: reviews.hiddenByAdmin,
};

/** Recenze s autorem a prohlídkou (filtr na skryté si přidává volající). */
function publicReviews() {
  return db()
    .select(reviewColumns)
    .from(reviews)
    .innerJoin(bookings, eq(bookings.id, reviews.bookingId))
    .innerJoin(tourSlots, eq(tourSlots.id, bookings.slotId))
    .innerJoin(tours, eq(tours.id, tourSlots.tourId))
    .innerJoin(profiles, eq(profiles.userId, bookings.touristId));
}

/**
 * Detail prohlídky. Neveřejnou vidí jen vlastník a admin. Přesné místo srazu se vrací
 * jen vlastníkovi a adminovi; turista ho uvidí v potvrzené rezervaci.
 */
export async function getTour(id: string, viewer: { userId: string; isAdmin: boolean } | null) {
  if (!isUuid(id)) return null;
  const [row] = await db()
    .select({ tour: tours, rating: tourRating, reviewCount: tourReviewCount, isPublic, guide: guides, guideName: profiles.name })
    .from(tours)
    .innerJoin(guides, eq(guides.userId, tours.guideId))
    .innerJoin(profiles, eq(profiles.userId, tours.guideId))
    .where(eq(tours.id, id));
  if (!row) return null;
  const isOwner = viewer?.userId === row.tour.guideId;
  if (!row.isPublic && !isOwner && !viewer?.isAdmin) return null;

  const [photos, slots, tourReviews] = await Promise.all([
    db().select({ key: tourPhotos.storageKey }).from(tourPhotos).where(eq(tourPhotos.tourId, id)).orderBy(tourPhotos.position),
    db()
      .select()
      .from(tourSlots)
      .where(and(eq(tourSlots.tourId, id), gt(tourSlots.startsAt, sql`now()`)))
      .orderBy(asc(tourSlots.startsAt)),
    publicReviews()
      .where(and(eq(tourSlots.tourId, id), eq(reviews.hiddenByAdmin, false)))
      .orderBy(desc(reviews.createdAt)),
  ]);
  const locale = await uiLocale();
  const [[original], [guide], localizedReviews] = await Promise.all([
    localizeRows("tour", [row.tour], locale, (t) => t.id),
    localizeRows("guide", [row.guide], locale, (g) => g.userId),
    localizeTitles(tourReviews),
  ]);
  const { meetingPoint, ...tour } = original;
  return {
    ...row,
    tour,
    guide,
    meetingPoint: isOwner || viewer?.isAdmin ? meetingPoint : null,
    isOwner,
    photoKeys: photos.map((p) => p.key),
    slots,
    reviews: localizedReviews,
  };
}

/** Veřejný profil průvodce s jeho veřejnými prohlídkami a recenzemi. Neschváleného vidí jen on a admin. */
export async function getGuidePublic(userId: string, viewer: { userId: string; isAdmin: boolean } | null) {
  const [row] = await db()
    .select({ guide: guides, name: profiles.name })
    .from(guides)
    .innerJoin(profiles, eq(profiles.userId, guides.userId))
    .where(eq(guides.userId, userId));
  if (!row || (!row.guide.approved && viewer?.userId !== userId && !viewer?.isAdmin)) return null;
  const [guideTours, guideReviews] = await Promise.all([
    db()
      .select(cardColumns)
      .from(tours)
      .innerJoin(guides, eq(guides.userId, tours.guideId))
      .innerJoin(profiles, eq(profiles.userId, tours.guideId))
      .where(and(eq(tours.guideId, userId), isPublic))
      .orderBy(desc(tours.createdAt)),
    publicReviews()
      .where(and(eq(tours.guideId, userId), eq(reviews.hiddenByAdmin, false)))
      .orderBy(desc(reviews.createdAt)),
  ]);
  const stars = guideReviews.map((r) => r.stars);
  const [[guide], localizedTours, localizedReviews] = await Promise.all([
    localizeRows("guide", [row.guide], await uiLocale(), (g) => g.userId),
    localizeCards(guideTours),
    localizeTitles(guideReviews),
  ]);
  return {
    ...row,
    guide,
    tours: localizedTours,
    reviews: localizedReviews,
    rating: stars.length ? Math.round((stars.reduce((a, b) => a + b, 0) / stars.length) * 10) / 10 : null,
  };
}

/** Vlastní prohlídky průvodce (všechny stavy). */
export async function getGuideTours(guideId: string) {
  return localizeCards(
    await db()
      .select(cardColumns)
      .from(tours)
      .innerJoin(guides, eq(guides.userId, tours.guideId))
      .innerJoin(profiles, eq(profiles.userId, tours.guideId))
      .where(eq(tours.guideId, guideId))
      .orderBy(desc(tours.createdAt)),
  );
}

/** Vlastní prohlídka pro úpravu, se všemi termíny. */
export async function getOwnTour(id: string, guideId: string) {
  if (!isUuid(id)) return null;
  const [tour] = await db()
    .select()
    .from(tours)
    .where(and(eq(tours.id, id), eq(tours.guideId, guideId)));
  if (!tour) return null;
  const slots = await db().select().from(tourSlots).where(eq(tourSlots.tourId, id)).orderBy(asc(tourSlots.startsAt));
  return { ...tour, slots };
}

const tourist = alias(profiles, "tourist");
const guideProfile = alias(profiles, "guide_profile");

const bookingListColumns = {
  id: bookings.id,
  status: bookings.status,
  persons: bookings.persons,
  message: bookings.message,
  createdAt: bookings.createdAt,
  startsAt: tourSlots.startsAt,
  tourId: tours.id,
  tourTitle: tours.title,
  touristName: tourist.name,
  guideName: guideProfile.name,
};

function bookingList() {
  return db()
    .select(bookingListColumns)
    .from(bookings)
    .innerJoin(tourSlots, eq(tourSlots.id, bookings.slotId))
    .innerJoin(tours, eq(tours.id, tourSlots.tourId))
    .innerJoin(tourist, eq(tourist.userId, bookings.touristId))
    .innerJoin(guideProfile, eq(guideProfile.userId, tours.guideId));
}

export type BookingRow = Awaited<ReturnType<typeof getAllBookings>>[number];

/** Rezervace, které jsem udělal jako turista. */
export async function getMyBookings(touristId: string) {
  return localizeTitles(await bookingList().where(eq(bookings.touristId, touristId)).orderBy(desc(tourSlots.startsAt)));
}

/** Rezervace na prohlídky průvodce; nejdřív čekající žádosti. */
export async function getGuideBookings(guideId: string) {
  return localizeTitles(
    await bookingList()
      .where(eq(tours.guideId, guideId))
      .orderBy(sql`${bookings.status} = 'requested' DESC`, asc(tourSlots.startsAt)),
  );
}

/** Všechny rezervace (admin); demo provozovatel jen ukázkové. */
export function getAllBookings(demoOnly = false) {
  return bookingList()
    .where(demoOnly ? and(isDemoUser(bookings.touristId), isDemoUser(tours.guideId)) : undefined)
    .orderBy(desc(bookings.createdAt))
    .limit(200);
}

const nameOnly = (c: { name: string }) => ({ name: c.name, email: null, phone: null, whatsapp: null });

/** Rezervace se vším, co k ní strany smějí vidět (kontakty a sraz se filtrují v presentBooking). */
async function loadBooking(id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db()
    .select({
      booking: bookings,
      slot: tourSlots,
      tour: { id: tours.id, title: tours.title, guideId: tours.guideId, meetingPoint: tours.meetingPoint, area: tours.area, city: tours.city, price: tours.price, currency: tours.currency },
      tourist: { name: tourist.name, email: tourist.email, phone: tourist.phone, whatsapp: tourist.whatsapp },
      guide: { name: guideProfile.name, email: guideProfile.email, phone: guideProfile.phone, whatsapp: guideProfile.whatsapp },
    })
    .from(bookings)
    .innerJoin(tourSlots, eq(tourSlots.id, bookings.slotId))
    .innerJoin(tours, eq(tours.id, tourSlots.tourId))
    .innerJoin(tourist, eq(tourist.userId, bookings.touristId))
    .innerJoin(guideProfile, eq(guideProfile.userId, tours.guideId))
    .where(eq(bookings.id, id));
  return row ?? null;
}

/** Kontakty druhé strany a přesný sraz jen u potvrzené nebo dokončené rezervace; název prohlídky v jazyce rozhraní. */
async function presentBooking(row: NonNullable<Awaited<ReturnType<typeof loadBooking>>>, as: "guide" | "tourist") {
  const [[review], [localized]] = await Promise.all([
    db().select().from(reviews).where(eq(reviews.bookingId, row.booking.id)),
    localizeRows("tour", [row.tour], await uiLocale(), (t) => t.id),
  ]);
  const open = contactsVisible(row.booking.status);
  const { meetingPoint, ...tour } = localized;
  return {
    as,
    booking: row.booking,
    slot: row.slot,
    tour,
    meetingPoint: open ? meetingPoint : null,
    tourist: open ? row.tourist : nameOnly(row.tourist),
    guide: open ? row.guide : nameOnly(row.guide),
    review: review ?? null,
  };
}

/**
 * Rezervace pro jednu z jejích stran (turista, průvodce), jinak null.
 * Kontakty druhé strany a přesný sraz jen u potvrzené nebo dokončené rezervace.
 */
export async function getBookingForParty(id: string, userId: string) {
  const row = await loadBooking(id);
  if (!row) return null;
  const as: "guide" | "tourist" | null =
    row.tour.guideId === userId ? "guide" : row.booking.touristId === userId ? "tourist" : null;
  return as ? presentBooking(row, as) : null;
}

/** Profily turistů bez účtu (rezervace bez registrace) mají id s touto předponou. */
export const GUEST_PREFIX = "guest:";

/**
 * Rezervace turisty bez účtu podle tajného odkazu (/r/<id rezervace>): náhodné UUID zná jen host,
 * průvodce a admin. Rezervace přihlášených uživatelů se tudy nezobrazí.
 */
export async function getGuestBooking(id: string) {
  const row = await loadBooking(id);
  if (!row || !row.booking.touristId.startsWith(GUEST_PREFIX)) return null;
  return presentBooking(row, "tourist");
}

/** Přehled pro admina: průvodci (neschválení první), všechny prohlídky, recenze; demo provozovatel jen ukázková data. */
export async function getAdminOverview(demoOnly = false) {
  const [allGuides, allTours, allReviews] = await Promise.all([
    db()
      .select({ guide: guides, name: profiles.name, email: profiles.email })
      .from(guides)
      .innerJoin(profiles, eq(profiles.userId, guides.userId))
      .where(demoOnly ? isDemoUser(guides.userId) : undefined)
      .orderBy(asc(guides.approved), desc(guides.createdAt)),
    db()
      .select({ id: tours.id, title: tours.title, city: tours.city, status: tours.status, hiddenByAdmin: tours.hiddenByAdmin, guideName: profiles.name, guideApproved: guides.approved })
      .from(tours)
      .innerJoin(guides, eq(guides.userId, tours.guideId))
      .innerJoin(profiles, eq(profiles.userId, tours.guideId))
      .where(demoOnly ? isDemoUser(tours.guideId) : undefined)
      .orderBy(desc(tours.createdAt)),
    publicReviews()
      .where(demoOnly ? and(isDemoUser(bookings.touristId), isDemoUser(tours.guideId)) : undefined)
      .orderBy(desc(reviews.createdAt))
      .limit(100),
  ]);
  return { guides: allGuides, tours: allTours, reviews: allReviews };
}
