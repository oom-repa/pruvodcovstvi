import { and, asc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings, guides, tourSlots, tours } from "@/lib/schema";
import type { BookingStatus } from "@/lib/tours";

// Ukázková data pro každého turistu: kdo ještě nemá žádnou rezervaci (a není průvodce), dostane
// tři fiktivní rezervace na prohlídky ze seedu – proběhlou (může napsat recenzi), potvrzenou a čekající.
// Termíny jsou nové sloty relativně k dnešku; katalog prohlídek je sdílený ze seed.sql.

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
