import { and, asc, eq, gt, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { DEMO_EMAIL } from "@/lib/demo-account";
import { bookings, guides, profiles, tourSlots, tours } from "@/lib/schema";
import type { BookingStatus } from "@/lib/tours";

// Ukázková data pro každého turistu: kdo ještě nemá žádnou rezervaci (a není průvodce), dostane
// tři fiktivní rezervace na prohlídky ze seedu – proběhlou (může napsat recenzi), potvrzenou a čekající.
// Termíny jsou nové sloty relativně k dnešku; katalog prohlídek je sdílený z lib/demo-seed.mjs.

const DEMO_BOOKINGS: { days: number; time: string; persons: number; status: BookingStatus; message: string }[] = [
  { days: -10, time: "10:00", persons: 2, status: "completed", message: "Těšíme se!" },
  { days: 5, time: "10:00", persons: 2, status: "confirmed", message: "Jdeme ve dvou, bude to i za deště?" },
  { days: 12, time: "14:00", persons: 3, status: "requested", message: "Půjdou s námi i děti (10 a 12 let)." },
];

/** Prahský den + hodina jako timestamptz. */
const pragueTime = (days: number, time: string) =>
  sql`(((now() AT TIME ZONE 'Europe/Prague')::date + ${days}::int) + ${time}::time) AT TIME ZONE 'Europe/Prague'`;

/** Idempotentní: zámek podle uživatele + kontrola v jedné transakci, takže ani souběžné načtení nezdvojí data. */
export async function ensureDemoData(userId: string) {
  const hasAny = async (q: Pick<ReturnType<typeof db>, "select"> = db()) => {
    const [booking] = await q.select({ id: bookings.id }).from(bookings).where(eq(bookings.touristId, userId)).limit(1);
    const [guide] = await q.select({ id: guides.userId }).from(guides).where(eq(guides.userId, userId)).limit(1);
    return Boolean(booking || guide);
  };
  if (await hasAny()) return;

  await db().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${userId}))`);
    if (await hasAny(tx)) return;

    const catalog = await tx
      .select({ id: tours.id, maxGroup: tours.maxGroup })
      .from(tours)
      .where(and(eq(tours.status, "published"), eq(tours.hiddenByAdmin, false), ne(tours.guideId, userId)))
      .orderBy(asc(tours.createdAt))
      .limit(DEMO_BOOKINGS.length);

    for (const [i, tour] of catalog.entries()) {
      const b = DEMO_BOOKINGS[i];
      const [slot] = await tx
        .insert(tourSlots)
        .values({
          tourId: tour.id,
          startsAt: pragueTime(b.days, b.time),
          capacity: tour.maxGroup,
          bookedCount: b.status === "requested" ? 0 : b.persons,
        })
        .returning({ id: tourSlots.id });
      await tx.insert(bookings).values({ slotId: slot.id, touristId: userId, persons: b.persons, message: b.message, status: b.status });
    }
  });
}

/**
 * Demo průvodce: když nemá žádnou čekající žádost na budoucí termín (zájemci ji mezitím potvrdili),
 * demo turista požádá o nejbližší volný termín jeho prohlídky. Zájemce tak má vždy co potvrdit.
 */
export async function ensureDemoGuideRequest(guideId: string) {
  await db().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`demo-request:${guideId}`}))`);
    const [pending] = await tx
      .select({ id: bookings.id })
      .from(bookings)
      .innerJoin(tourSlots, eq(tourSlots.id, bookings.slotId))
      .innerJoin(tours, eq(tours.id, tourSlots.tourId))
      .where(and(eq(tours.guideId, guideId), eq(bookings.status, "requested"), gt(tourSlots.startsAt, sql`now()`)))
      .limit(1);
    if (pending) return;

    const persons = 2;
    const [tourist] = await tx.select({ userId: profiles.userId }).from(profiles).where(eq(profiles.email, DEMO_EMAIL));
    const [slot] = await tx
      .select({ id: tourSlots.id })
      .from(tourSlots)
      .innerJoin(tours, eq(tours.id, tourSlots.tourId))
      .where(and(eq(tours.guideId, guideId), gt(tourSlots.startsAt, sql`now()`), sql`${tourSlots.bookedCount} + ${persons} <= ${tourSlots.capacity}`))
      .orderBy(asc(tourSlots.startsAt))
      .limit(1);
    if (!tourist || !slot || tourist.userId === guideId) return;
    await tx.insert(bookings).values({ slotId: slot.id, touristId: tourist.userId, persons, message: "Jdeme ve dvou, můžeme začít o chvilku dřív?" });
  });
}
