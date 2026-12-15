import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { BookingList } from "@/components/booking-list";
import { GuideForm } from "@/components/guide-form";
import { TourCard } from "@/components/tour-card";
import { getOwnGuide, requireProfile } from "@/lib/access";
import { machineTranslationAvailable } from "@/lib/content-translations";
import { DEMO_ACCOUNTS, demoLogin, isDemoEmail } from "@/lib/demo-account";
import { ensureDemoGuideRequest } from "@/lib/demo-data";
import { getGuideBookings, getGuideTours } from "@/lib/queries";

/** Průvodce: stav schválení, moje prohlídky a rezervace. Kdo průvodcem není, vyplní profil. */
export default async function GuideDashboard() {
  const profile = await requireProfile();
  const t = await getTranslations("dashboard");
  const guide = await getOwnGuide(profile.userId);

  if (!guide) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <h1>{t("becomeTitle")}</h1>
        {isDemoEmail(profile.email) ? (
          <p className="rounded-xl bg-amber-50 p-3 text-amber-900">{t("demoNoRoleChange", { login: demoLogin("guide") })}</p>
        ) : (
          <>
            <p className="text-stone-600">{t("becomeIntro")}</p>
            <GuideForm machineAvailable={machineTranslationAvailable()} />
          </>
        )}
      </div>
    );
  }

  // Demo průvodce má vždy aspoň jednu čekající žádost k potvrzení.
  if (DEMO_ACCOUNTS.some((a) => a.role === "guide" && a.email === profile.email.toLowerCase())) {
    await ensureDemoGuideRequest(profile.userId);
  }
  const [tours, bookings] = await Promise.all([getGuideTours(profile.userId), getGuideBookings(profile.userId)]);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto">{t("title")}</h1>
        <Link href={`/guides/${profile.userId}`} className="btn">
          {t("publicProfile")}
        </Link>
        <Link href="/guide/profile" className="btn">
          {t("editProfile")}
        </Link>
        <Link href="/guide/tours/new" className="btn-primary">
          {t("newTour")}
        </Link>
      </div>
      {!guide.approved ? (
        <p className="rounded-xl bg-amber-50 p-3 text-amber-900">{t("pending")}</p>
      ) : (
        <p className="rounded-xl bg-emerald-50 p-3 text-emerald-900">
          {t("approved")} {guide.verified && <span className="badge">✓ {t("verified")}</span>}
        </p>
      )}
      {!profile.phone && !profile.whatsapp && (
        <p className="text-sm text-stone-600">
          {t("addContacts")}{" "}
          <Link href="/profile" className="underline">
            {t("profileLink")}
          </Link>
        </p>
      )}
      <section className="space-y-3">
        <h2>{t("bookings")}</h2>
        <BookingList rows={bookings} as="guide" />
      </section>
      <section className="space-y-3">
        <h2>{t("tours")}</h2>
        {tours.length === 0 && <p className="text-sm text-stone-500">{t("noTours")}</p>}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {tours.map((tour) => (
            <div key={tour.id} className="space-y-1">
              <TourCard tour={tour} href={`/guide/tours/${tour.id}`} />
              {tour.status === "draft" && <span className="badge-muted">{t("draft")}</span>}
              {tour.hiddenByAdmin && <span className="badge-muted">{t("hiddenByAdmin")}</span>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
