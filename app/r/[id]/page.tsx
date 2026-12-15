import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { cancelGuestBooking } from "@/app/actions";
import { BookingContacts } from "@/components/booking-contacts";
import { StatusBadge } from "@/components/booking-list";
import { getGuestBooking } from "@/lib/queries";
import { bookingActions, formatPrice, formatSlot, type Locale } from "@/lib/tours";

/**
 * Stav rezervace turisty bez účtu na tajném odkazu /r/<id rezervace> (bez přihlášení).
 * Po potvrzení průvodcem kontakt na průvodce a přesné místo srazu.
 */
export default async function GuestBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ new?: string }>;
}) {
  const [{ id }, { new: isNew }] = await Promise.all([params, searchParams]);
  const data = await getGuestBooking(id);
  if (!data) notFound();
  const [locale, t, tb, h] = await Promise.all([getLocale(), getTranslations("guestBooking"), getTranslations("booking"), headers()]);
  const { booking, slot, tour } = data;
  const canCancel = bookingActions({ ...booking, startsAt: slot.startsAt, hasReview: !!data.review }, "tourist").includes("cancel");
  const link = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}/r/${booking.id}`;

  return (
    <div className="mx-auto max-w-2xl space-y-6" data-testid="guest-booking-status">
      <div className="space-y-1">
        <p className="text-sm text-stone-500">{t("title")}</p>
        <h1>
          <Link href={`/tours/${tour.id}`} className="hover:underline">
            {tour.title}
          </Link>
        </h1>
        <p className="flex flex-wrap items-center gap-2 text-stone-600">
          {formatSlot(slot.startsAt, locale as Locale)} · {tb("personsCount", { n: booking.persons })} ·{" "}
          {formatPrice(tour.price * booking.persons, tour.currency, locale as Locale)}
          <StatusBadge status={booking.status} label={tb(`status.${booking.status}`)} />
        </p>
      </div>

      {isNew && <p className="rounded-xl bg-emerald-50 p-3 text-emerald-900">{t("sent")}</p>}
      <div className="card space-y-2">
        <p className="text-sm">{t("saveLink")}</p>
        <p className="text-sm">
          {t("link")}:{" "}
          <a href={link} className="break-all underline">
            {link}
          </a>
        </p>
      </div>
      <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{tb("payOnSite")}</p>

      {data.meetingPoint ? (
        <BookingContacts meetingPoint={data.meetingPoint} heading={tb("guideContact")} contact={data.guide} />
      ) : (
        booking.status === "requested" && <p className="text-sm text-stone-600">{t("waiting", { area: tour.area || tour.city })}</p>
      )}

      {canCancel && (
        <form action={cancelGuestBooking.bind(null, booking.id)}>
          <button className="btn-danger">{t("cancel")}</button>
        </form>
      )}
    </div>
  );
}
