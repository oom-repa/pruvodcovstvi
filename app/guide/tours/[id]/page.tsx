import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { addSlot, deleteSlot, updateTour } from "@/app/actions";
import { FeedbackQuestion } from "@/components/feedback-question";
import { TourForm } from "@/components/tour-form";
import { requireProfile } from "@/lib/access";
import { getAllTranslations, machineTranslationAvailable } from "@/lib/content-translations";
import { getSlotRequests } from "@/lib/feedback";
import { getOwnTour } from "@/lib/queries";
import { formatSlot, type Locale } from "@/lib/tours";

/** Úprava vlastní prohlídky a vypisování termínů (datum + čas + kapacita). */
export default async function EditTourPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ published?: string }>;
}) {
  const [{ id }, { published }, profile] = await Promise.all([params, searchParams, requireProfile()]);
  const tour = await getOwnTour(id, profile.userId);
  if (!tour) notFound();
  const locale = (await getLocale()) as Locale;
  const [t, tr, slotRequests, translations] = await Promise.all([
    getTranslations("slots"),
    getTranslations("slotRequests"),
    getSlotRequests(tour.id),
    getAllTranslations("tour", tour.id),
  ]);
  const now = new Date();

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="mr-auto">{tour.title}</h1>
          <Link href={`/tours/${tour.id}`} className="btn">
            {t("view")}
          </Link>
        </div>
        {published && tour.status === "published" && <FeedbackQuestion question="afterPublish" />}
        <TourForm tour={tour} update={updateTour.bind(null, tour.id)} translation={translations.en} machineAvailable={machineTranslationAvailable()} />
      </div>
      <aside className="space-y-4">
        <div className="card space-y-3">
          <h2>{t("title")}</h2>
          <form action={addSlot.bind(null, tour.id)} className="space-y-2" data-testid="add-slot">
            <label className="label">
              {t("startsAt")}
              <input name="startsAt" type="datetime-local" required className="input" />
            </label>
            <label className="label">
              {t("capacity")}
              <input name="capacity" type="number" min={1} max={tour.maxGroup} defaultValue={tour.maxGroup} className="input" />
            </label>
            <button className="btn-primary">{t("add")}</button>
          </form>
          <ul className="divide-y divide-stone-200 text-sm">
            {tour.slots.map((slot) => (
              <li key={slot.id} className={`flex items-center justify-between gap-2 py-2 ${slot.startsAt < now ? "text-stone-400" : ""}`}>
                <span>
                  {formatSlot(slot.startsAt, locale)} · {t("booked", { booked: slot.bookedCount, capacity: slot.capacity })}
                </span>
                {slot.bookedCount === 0 && (
                  <form action={deleteSlot.bind(null, slot.id)}>
                    <button className="text-red-700 hover:underline">{t("delete")}</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div className="card space-y-2" data-testid="slot-requests">
          <h2>{tr("title")}</h2>
          {slotRequests.length === 0 && <p className="text-sm text-stone-500">{tr("empty")}</p>}
          <ul className="divide-y divide-stone-200 text-sm">
            {slotRequests.map((r) => (
              <li key={r.id} className="py-2">
                {r.message} <span className="text-stone-400">· {r.createdAt.toLocaleDateString(locale === "cs" ? "cs-CZ" : "en-GB")}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
