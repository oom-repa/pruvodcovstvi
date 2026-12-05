import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Rating, Stars } from "@/components/stars";
import { TourCard } from "@/components/tour-card";
import { currentProfile } from "@/lib/access";
import { getGuidePublic } from "@/lib/queries";
import { photoUrl } from "@/lib/storage";
import { languageName, type Locale } from "@/lib/tours";

/** Veřejný profil průvodce: o mně, jazyky, badge, prohlídky a recenze. */
export default async function GuidePage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, profile] = await Promise.all([params, currentProfile()]);
  const data = await getGuidePublic(decodeURIComponent(id), profile);
  if (!data) notFound();
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("guide");
  const photo = data.guide.photoKey ? await photoUrl(data.guide.photoKey) : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- podepsané URL z Object Storage */}
        {photo && <img src={photo} alt={data.name} className="h-32 w-32 rounded-full object-cover" />}
        <div className="space-y-1">
          <h1>{data.name}</h1>
          <p className="flex flex-wrap items-center gap-2 text-stone-600">
            {data.guide.city}
            {data.guide.verified ? <span className="badge">✓ {t("verified")}</span> : null}
            {!data.guide.approved && <span className="badge-muted">{t("pending")}</span>}
            <Rating value={data.rating} count={data.reviews.length} locale={locale} />
          </p>
          <p className="text-sm text-stone-600">
            {t("languages")}: {data.guide.languages.map((l) => languageName(l, locale)).join(", ")}
          </p>
        </div>
      </div>
      {data.guide.whyMe && (
        <div>
          <h2>{t("whyMe")}</h2>
          <p className="mt-1">{data.guide.whyMe}</p>
        </div>
      )}
      {data.guide.bio && (
        <div>
          <h2>{t("about")}</h2>
          <p className="mt-1 whitespace-pre-line">{data.guide.bio}</p>
        </div>
      )}
      <div className="space-y-3">
        <h2>{t("tours")}</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.tours.map((tour) => (
            <TourCard key={tour.id} tour={tour} />
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <h2>{t("reviews")}</h2>
        {data.reviews.length === 0 && <p className="text-sm text-stone-500">{t("noReviews")}</p>}
        {data.reviews.map((r) => (
          <div key={r.id} className="card">
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <Stars stars={r.stars} /> <b>{r.authorName}</b> <span className="text-stone-500">· {r.tourTitle}</span>
            </p>
            {r.text && <p className="mt-1">{r.text}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
