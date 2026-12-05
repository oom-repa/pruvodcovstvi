import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Rating } from "@/components/stars";
import type { TourCard as Card } from "@/lib/queries";
import { photoUrl } from "@/lib/storage";
import { formatPrice, languageName, type Locale } from "@/lib/tours";

/** Karta prohlídky v katalogu: fotka, název, místo, cena za osobu, jazyky, hodnocení. */
export async function TourCard({ tour, href }: { tour: Card; href?: string }) {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("tour");
  const src = tour.photoKey ? await photoUrl(tour.photoKey) : null;
  return (
    <Link href={href ?? `/tours/${tour.id}`} className="group block overflow-hidden rounded-2xl border border-stone-200 bg-white">
      <div className="aspect-[4/3] bg-stone-200">
        {/* eslint-disable-next-line @next/next/no-img-element -- podepsané URL z Object Storage */}
        {src && <img src={src} alt={tour.title} className="h-full w-full object-cover transition group-hover:scale-[1.02]" />}
      </div>
      <div className="space-y-1 p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-snug">{tour.title}</h3>
          <Rating value={tour.rating} count={tour.reviewCount} locale={locale} />
        </div>
        <p className="text-sm text-stone-500">
          {tour.city}
          {tour.area && ` · ${tour.area}`} · {t("hours", { h: tour.durationH })}
        </p>
        <p className="text-sm text-stone-500">{tour.languages.map((l) => languageName(l, locale)).join(", ")}</p>
        <p className="flex items-center justify-between pt-1">
          <span>
            <b>{formatPrice(tour.price, tour.currency, locale)}</b> <span className="text-sm text-stone-500">{t("perPerson")}</span>
          </span>
          {tour.guideVerified && <span className="badge">✓ {t("verified")}</span>}
        </p>
      </div>
    </Link>
  );
}
