"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createTour } from "@/app/actions";
import { LanguageCheckboxes } from "@/components/language-checkboxes";
import { TranslationFields } from "@/components/translation-fields";
import type { ContentFields } from "@/lib/content-locale";
import { CURRENCIES, type Locale } from "@/lib/tours";
import { pickedFiles, uploadPhotos } from "@/lib/upload";

type Tour = {
  title: string;
  city: string;
  area: string;
  description: string;
  highlights: string;
  durationH: number;
  languages: string[];
  price: number;
  currency: string;
  maxGroup: number;
  meetingPoint: string;
  status: string;
};

/**
 * Formulář prohlídky. Nová: fotky 1–5 se zmenší v prohlížeči a nahrají do Object Storage,
 * server dostane jejich klíče. Úprava (`update`): bez fotek, se stavem.
 */
export function TourForm({
  tour,
  update,
  translation,
  machineAvailable = false,
}: {
  tour?: Tour;
  update?: (form: FormData) => Promise<void>;
  translation?: ContentFields;
  machineAvailable?: boolean;
}) {
  const t = useTranslations("tourForm");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function submit(form: FormData) {
    setError("");
    startTransition(async () => {
      try {
        if (update) return await update(form);
        const files = pickedFiles(form, "photos").slice(0, 5);
        form.delete("photos");
        (await uploadPhotos(files)).forEach((key) => form.append("photoKeys", key)); // v pořadí výběru
        const id = await createTour(form);
        router.push(`/guide/tours/${id}${form.get("status") === "draft" ? "" : "?published=1"}`);
      } catch (e) {
        if ((e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw e;
        setError(t("error"));
      }
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit(new FormData(event.currentTarget));
      }}
      className="space-y-4"
    >
      {!update && (
        <label className="label">
          {t("photos")}
          <input name="photos" type="file" accept="image/*" multiple required className="input" />
        </label>
      )}
      <label className="label">
        {t("title")}
        <input name="title" required defaultValue={tour?.title} className="input" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="label">
          {t("city")}
          <input name="city" required defaultValue={tour?.city} className="input" />
        </label>
        <label className="label">
          {t("area")}
          <input name="area" defaultValue={tour?.area} placeholder={t("areaPlaceholder")} className="input" />
        </label>
      </div>
      <label className="label">
        {t("description")}
        <textarea name="description" rows={4} required defaultValue={tour?.description} className="input" />
      </label>
      <label className="label">
        {t("highlights")}
        <textarea name="highlights" rows={3} defaultValue={tour?.highlights} className="input" />
      </label>
      <TranslationFields kind="tour" values={translation} machineAvailable={machineAvailable} />
      <LanguageCheckboxes locale={locale} selected={tour?.languages} label={t("languages")} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="label">
          {t("durationH")}
          <input name="durationH" type="number" min={0.5} max={24} step={0.5} required defaultValue={tour?.durationH ?? 2} className="input" />
        </label>
        <label className="label">
          {t("price")}
          <input name="price" type="number" min={0} required defaultValue={tour?.price} className="input" />
        </label>
        <label className="label">
          {t("currency")}
          <select name="currency" defaultValue={tour?.currency ?? "CZK"} className="input">
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="label">
          {t("maxGroup")}
          <input name="maxGroup" type="number" min={1} required defaultValue={tour?.maxGroup ?? 8} className="input" />
        </label>
      </div>
      <label className="label">
        {t("meetingPoint")}
        <input name="meetingPoint" required defaultValue={tour?.meetingPoint} placeholder={t("meetingPointPlaceholder")} className="input" />
        <span className="text-xs font-normal text-stone-500">{t("meetingPointHint")}</span>
      </label>
      <label className="label">
        {t("status")}
        <select name="status" defaultValue={tour?.status ?? "published"} className="input">
          <option value="published">{t("published")}</option>
          <option value="draft">{t("draft")}</option>
        </select>
      </label>
      {error && <p className="text-red-600">{error}</p>}
      <button disabled={pending} className="btn-primary">
        {pending ? t("saving") : update ? t("save") : t("create")}
      </button>
    </form>
  );
}
