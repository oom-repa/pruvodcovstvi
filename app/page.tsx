import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { TourCard } from "@/components/tour-card";
import { currentProfile } from "@/lib/access";
import { ensureDemoData } from "@/lib/demo-data";
import { catalogCities, searchTours } from "@/lib/queries";
import { CURRENCIES, LANGUAGES, languageName, parseFilters, type Locale } from "@/lib/tours";

/** Katalog prohlídek s filtry (město, jazyk, datum, cena). Veřejný i bez přihlášení. */
export default async function CatalogPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Přihlášený turista bez rezervací dostane ukázkové (profil musí existovat kvůli seznamu rezervací).
  const profile = await currentProfile();
  if (profile) await ensureDemoData(profile.userId);
  const filters = parseFilters(await searchParams);
  const [locale, t, list, cities] = await Promise.all([getLocale(), getTranslations("catalog"), searchTours(filters), catalogCities()]);

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-emerald-900 to-emerald-700 px-6 py-10 text-white">
        <h1 className="max-w-2xl text-3xl sm:text-4xl">{t("title")}</h1>
        <p className="mt-2 max-w-2xl text-emerald-50">{t("subtitle")}</p>
      </section>

      <form className="grid grid-cols-2 gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:grid-cols-6">
        <label className="label col-span-2 sm:col-span-2">
          {t("city")}
          <input name="city" list="cities" defaultValue={filters.city} placeholder={t("cityPlaceholder")} className="input" />
          <datalist id="cities">
            {cities.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label className="label">
          {t("language")}
          <select name="language" defaultValue={filters.language ?? ""} className="input">
            <option value="">{t("any")}</option>
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {languageName(l, locale as Locale)}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          {t("date")}
          <input name="date" type="date" defaultValue={filters.date} className="input" />
        </label>
        <label className="label">
          {t("priceMax")}
          <input name="priceMax" type="number" min={0} defaultValue={filters.priceMax} className="input" />
        </label>
        <label className="label">
          {t("currency")}
          <select name="currency" defaultValue={filters.currency ?? ""} className="input">
            <option value="">{t("any")}</option>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <div className="col-span-2 flex gap-2 sm:col-span-6">
          <button className="btn-primary">{t("search")}</button>
          <Link href="/" className="btn">
            {t("reset")}
          </Link>
        </div>
      </form>

      {list.length === 0 ? (
        <p className="text-stone-500">{t("empty")}</p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((tour) => (
            <TourCard key={tour.id} tour={tour} />
          ))}
        </div>
      )}
    </div>
  );
}
