import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requestBooking, requestGuestBooking } from "@/app/actions";
import { SlotRequest } from "@/components/slot-request";
import { Rating, Stars } from "@/components/stars";
import { currentProfile } from "@/lib/access";
import { getTour } from "@/lib/queries";
import { photoUrl } from "@/lib/storage";
import { formatPrice, formatSlot, freeSeats, languageName, type Locale } from "@/lib/tours";

/** Detail prohlídky s termíny a rezervací. Přesný sraz až v potvrzené rezervaci. */
export default async function TourPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id }, { error }, profile] = await Promise.all([params, searchParams, currentProfile()]);
  const data = await getTour(id, profile);
  if (!data) notFound();
  const { tour, guide } = data;
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("tour");
  const photos = await Promise.all(data.photoKeys.map(photoUrl));
  const guidePhoto = guide.photoKey ? await photoUrl(guide.photoKey) : null;

  return (
    <div className="space-y-8">
      {!data.isPublic && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{t("notPublic")}</p>}

      <div className="grid gap-2 sm:grid-cols-4 sm:grid-rows-2">
        {photos.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- podepsané URL z Object Storage
          <img
            key={src}
            src={src}
            alt={tour.title}
            className={`h-full w-full rounded-2xl object-cover ${i === 0 ? "aspect-[4/3] sm:col-span-2 sm:row-span-2" : "hidden aspect-[4/3] sm:block"}`}
          />
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <div>
            <h1>{tour.title}</h1>
            <p className="mt-1 text-stone-500">
              {tour.city}
              {tour.area && ` · ${tour.area}`} · {t("hours", { h: tour.durationH })} · {t("maxGroup", { n: tour.maxGroup })}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-3">
              <Rating value={data.rating} count={data.reviewCount} locale={locale} />
              <span className="text-sm text-stone-600">
                {t("languages")}: {tour.languages.map((l) => languageName(l, locale)).join(", ")}
              </span>
            </p>
            {data.isOwner && (
              <Link href={`/guide/tours/${tour.id}`} className="btn mt-3">
                {t("edit")}
              </Link>
            )}
          </div>

          <p className="whitespace-pre-line">{tour.description}</p>
          {tour.highlights && (
            <div>
              <h2>{t("highlights")}</h2>
              <p className="mt-1 whitespace-pre-line text-stone-700">{tour.highlights}</p>
            </div>
          )}

          <Link href={`/guides/${guide.userId}`} className="card flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- podepsané URL z Object Storage */}
            {guidePhoto && <img src={guidePhoto} alt={data.guideName} className="h-16 w-16 rounded-full object-cover" />}
            <div>
              <p className="font-semibold">
                {t("yourGuide")}: {data.guideName} {guide.verified && <span className="badge">✓ {t("verified")}</span>}
              </p>
              {guide.whyMe && <p className="text-sm text-stone-600">{guide.whyMe}</p>}
            </div>
          </Link>

          <p className="text-sm text-stone-600">
            {t("meetingPoint")}: {data.meetingPoint ?? t("meetingPointHidden")}
          </p>

          <div className="space-y-3">
            <h2>{t("reviews")}</h2>
            {data.reviews.length === 0 && <p className="text-sm text-stone-500">{t("noReviews")}</p>}
            {data.reviews.map((r) => (
              <div key={r.id} className="card">
                <p className="flex items-center gap-2 text-sm">
                  <Stars stars={r.stars} /> <b>{r.authorName}</b>
                </p>
                {r.text && <p className="mt-1">{r.text}</p>}
              </div>
            ))}
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <div className="card space-y-3">
            <p>
              <span className="text-2xl font-bold">{formatPrice(tour.price, tour.currency, locale)}</span> {t("perPerson")}
            </p>
            <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{t("payOnSite")}</p>
            {error === "capacity" && <p className="text-sm text-red-600">{t("capacityError")}</p>}
            {error === "guest" && <p className="text-sm text-red-600">{t("guestError")}</p>}
            <h2>{t("slots")}</h2>
            {data.slots.length === 0 && <p className="text-sm text-stone-500">{t("noSlots")}</p>}
            {data.slots.map((slot) => {
              const free = freeSeats(slot);
              return (
                <div key={slot.id} className="space-y-2 rounded-xl border border-stone-200 p-3" data-testid="slot">
                  <p className="flex justify-between text-sm">
                    <b>{formatSlot(slot.startsAt, locale)}</b>
                    <span className={free ? "text-stone-600" : "text-red-600"}>{free ? t("freeSeats", { n: free }) : t("full")}</span>
                  </p>
                  {free > 0 && profile && !data.isOwner && (
                    <form action={requestBooking.bind(null, slot.id)} className="space-y-2">
                      <label className="label">
                        {t("persons")}
                        <select name="persons" defaultValue={Math.min(2, free)} className="input">
                          {Array.from({ length: free }, (_, i) => (
                            <option key={i + 1} value={i + 1}>
                              {i + 1}
                            </option>
                          ))}
                        </select>
                      </label>
                      <textarea name="message" rows={2} placeholder={t("messagePlaceholder")} className="input" />
                      <button className="btn-primary w-full">{t("book")}</button>
                    </form>
                  )}
                  {free > 0 && !profile && (
                    // Rezervace bez registrace: jméno, e-mail nebo WhatsApp, počet osob.
                    <details className="group" data-testid="guest-booking">
                      <summary className="btn-primary block cursor-pointer text-center group-open:hidden">{t("bookThis")}</summary>
                      <form action={requestGuestBooking.bind(null, slot.id)} className="space-y-2">
                        <label className="label">
                          {t("persons")}
                          <select name="persons" defaultValue={Math.min(2, free)} className="input">
                            {Array.from({ length: free }, (_, i) => (
                              <option key={i + 1} value={i + 1}>
                                {i + 1}
                              </option>
                            ))}
                          </select>
                        </label>
                        <input name="name" required autoComplete="name" placeholder={t("guestName")} className="input" />
                        <input name="email" type="email" autoComplete="email" placeholder={t("guestEmail")} className="input" />
                        <input name="whatsapp" type="tel" autoComplete="tel" placeholder={t("guestWhatsapp")} className="input" />
                        <p className="text-xs text-stone-500">{t("guestContactHint")}</p>
                        <textarea name="message" rows={2} placeholder={t("messagePlaceholder")} className="input" />
                        <button className="btn-primary w-full">{t("book")}</button>
                      </form>
                    </details>
                  )}
                </div>
              );
            })}
            {!profile && data.slots.length > 0 && (
              <p className="text-center text-sm text-stone-500">
                {t("noAccountNeeded")}{" "}
                <Link href={`/auth/sign-in?next=/tours/${tour.id}`} className="underline">
                  {t("signInInstead")}
                </Link>
              </p>
            )}
            {!data.isOwner && <SlotRequest tourId={tour.id} />}
          </div>
        </aside>
      </div>
    </div>
  );
}
