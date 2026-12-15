"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { saveGuide } from "@/app/actions";
import { LanguageCheckboxes } from "@/components/language-checkboxes";
import { TranslationFields } from "@/components/translation-fields";
import type { ContentFields } from "@/lib/content-locale";
import type { Locale } from "@/lib/tours";
import { pickedFiles, uploadPhotos } from "@/lib/upload";

type Guide = { city: string; languages: string[]; bio: string; whyMe: string; photoKey: string | null };

/** Profil průvodce: fotka, město, jazyky, o mně, proč se mnou. */
export function GuideForm({
  guide,
  translation,
  machineAvailable = false,
}: {
  guide?: Guide;
  translation?: ContentFields;
  machineAvailable?: boolean;
}) {
  const t = useTranslations("guideForm");
  const locale = useLocale() as Locale;
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function submit(form: FormData) {
    setError("");
    startTransition(async () => {
      try {
        const files = pickedFiles(form, "photo").slice(0, 1);
        form.delete("photo");
        (await uploadPhotos(files)).forEach((key) => form.append("photoKeys", key));
        await saveGuide(form);
      } catch (e) {
        // redirect() ze server action se projeví jako výjimka – tu nechat projít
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
      <label className="label">
        {t("photo")}
        <input name="photo" type="file" accept="image/*" required={!guide?.photoKey} className="input" />
      </label>
      <label className="label">
        {t("city")}
        <input name="city" required defaultValue={guide?.city} placeholder={t("cityPlaceholder")} className="input" />
      </label>
      <LanguageCheckboxes locale={locale} selected={guide?.languages} label={t("languages")} />
      <label className="label">
        {t("whyMe")}
        <input name="whyMe" defaultValue={guide?.whyMe} placeholder={t("whyMePlaceholder")} className="input" />
      </label>
      <label className="label">
        {t("bio")}
        <textarea name="bio" rows={5} defaultValue={guide?.bio} className="input" />
      </label>
      <TranslationFields kind="guide" values={translation} machineAvailable={machineAvailable} />
      {error && <p className="text-red-600">{error}</p>}
      <button disabled={pending} className="btn-primary">
        {pending ? t("saving") : t("save")}
      </button>
    </form>
  );
}
