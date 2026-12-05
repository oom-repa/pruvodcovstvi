import { getTranslations } from "next-intl/server";
import { BookingList } from "@/components/booking-list";
import { getOwnGuide, requireProfile } from "@/lib/access";
import { getGuideBookings, getMyBookings } from "@/lib/queries";

/** Moje rezervace (jako turista) a u průvodce i rezervace jeho prohlídek. */
export default async function BookingsPage() {
  const profile = await requireProfile();
  const t = await getTranslations("booking");
  const guide = await getOwnGuide(profile.userId);
  const [mine, incoming] = await Promise.all([getMyBookings(profile.userId), guide ? getGuideBookings(profile.userId) : []]);
  return (
    <div className="space-y-8">
      {guide && (
        <section className="space-y-3">
          <h1>{t("incoming")}</h1>
          <BookingList rows={incoming} as="guide" />
        </section>
      )}
      <section className="space-y-3">
        <h1>{t("mine")}</h1>
        <BookingList rows={mine} as="tourist" />
      </section>
    </div>
  );
}
