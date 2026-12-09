import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { addReview, changeBooking } from "@/app/actions";
import { StatusBadge } from "@/components/booking-list";
import { FeedbackQuestion } from "@/components/feedback-question";
import { Stars } from "@/components/stars";
import { requireProfile } from "@/lib/access";
import { getBookingForParty } from "@/lib/queries";
import { bookingActions, formatPrice, formatSlot, type Locale } from "@/lib/tours";

/** Detail rezervace pro turistu i průvodce. Po potvrzení kontakty obou stran a přesný sraz. */
export default async function BookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; new?: string }>;
}) {
  const [{ id }, { error, new: isNew }, profile] = await Promise.all([params, searchParams, requireProfile()]);
  const data = await getBookingForParty(id, profile.userId);
  if (!data) notFound();
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("booking");
  const { booking, slot, tour } = data;
  const actions = bookingActions({ ...booking, startsAt: slot.startsAt, hasReview: !!data.review }, data.as);
  const other = data.as === "guide" ? data.tourist : data.guide;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <p className="text-sm text-stone-500">{data.as === "guide" ? t("asGuide") : t("asTourist")}</p>
        <h1>
          <Link href={`/tours/${tour.id}`} className="hover:underline">
            {tour.title}
          </Link>
        </h1>
        <p className="flex flex-wrap items-center gap-2 text-stone-600">
          {formatSlot(slot.startsAt, locale)} · {t("personsCount", { n: booking.persons })} ·{" "}
          {formatPrice(tour.price * booking.persons, tour.currency, locale)}
          <StatusBadge status={booking.status} label={t(`status.${booking.status}`)} />
        </p>
      </div>

      <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{t("payOnSite")}</p>
      {isNew && data.as === "tourist" && <FeedbackQuestion question="afterBooking" />}
      {error === "capacity" && <p className="text-red-600">{t("capacityError")}</p>}
      {booking.message && (
        <div className="card">
          <p className="text-sm text-stone-500">{t("message")}</p>
          <p className="whitespace-pre-line">{booking.message}</p>
        </div>
      )}

      {data.meetingPoint ? (
        <div className="card space-y-2" data-testid="contacts">
          <h2>{t("meetingPoint")}</h2>
          <p>{data.meetingPoint}</p>
          <h2 className="pt-2">{data.as === "guide" ? t("touristContact") : t("guideContact")}</h2>
          <p>
            <b>{other.name}</b>
          </p>
          {other.email && (
            <ul className="text-sm">
              <li>
                {t("email")}: <a href={`mailto:${other.email}`}>{other.email}</a>
              </li>
              {other.phone && (
                <li>
                  {t("phone")}: <a href={`tel:${other.phone}`}>{other.phone}</a>
                </li>
              )}
              {other.whatsapp && (
                <li>
                  WhatsApp: <a href={`https://wa.me/${other.whatsapp.replace(/\D/g, "")}`}>{other.whatsapp}</a>
                </li>
              )}
            </ul>
          )}
        </div>
      ) : (
        booking.status === "requested" && <p className="text-sm text-stone-600">{t("contactsAfterConfirm", { area: tour.area || tour.city })}</p>
      )}

      {actions.some((a) => a !== "review") && (
        <div className="flex flex-wrap gap-2">
          {actions
            .filter((a) => a !== "review")
            .map((action) => (
              <form key={action} action={changeBooking.bind(null, booking.id, action as Exclude<typeof action, "review">)}>
                <button className={action === "confirm" || action === "complete" ? "btn-primary" : action === "reject" || action === "cancel" ? "btn-danger" : "btn"}>
                  {t(`action.${action}`)}
                </button>
              </form>
            ))}
        </div>
      )}

      {actions.includes("review") && (
        <form action={addReview.bind(null, booking.id)} className="card space-y-3">
          <h2>{t("reviewTitle")}</h2>
          <fieldset className="flex flex-col gap-1 sm:flex-row sm:gap-3">
            {[5, 4, 3, 2, 1].map((s) => (
              <label key={s} className="flex items-center gap-1">
                <input type="radio" name="stars" value={s} defaultChecked={s === 5} />
                <Stars stars={s} />
              </label>
            ))}
          </fieldset>
          <textarea name="text" rows={3} placeholder={t("reviewPlaceholder")} className="input" />
          <button className="btn-primary">{t("reviewSubmit")}</button>
        </form>
      )}
      {data.review && (
        <div className="card">
          <p className="text-sm text-stone-500">{t("yourReview")}</p>
          <Stars stars={data.review.stars} />
          {data.review.text && <p>{data.review.text}</p>}
        </div>
      )}
    </div>
  );
}
