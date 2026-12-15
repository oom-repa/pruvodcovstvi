"use client";

import { useTranslations } from "next-intl";
import { TARGET_LOCALES, TRANSLATABLE, translationInput, type ContentFields, type ContentKind } from "@/lib/content-locale";

/**
 * Texty pro zahraniční turisty (anglicky). Prázdná pole se při uložení doplní strojovým překladem,
 * pokud je zapnutý; průvodce ho pak může upravit.
 */
export function TranslationFields({
  kind,
  values,
  machineAvailable,
}: {
  kind: ContentKind;
  values?: ContentFields;
  machineAvailable: boolean;
}) {
  const t = useTranslations("translationFields");
  return (
    <>
      {TARGET_LOCALES.map((locale) => (
        <fieldset key={locale} className="space-y-3 rounded-2xl border border-stone-200 p-4" data-testid={`translation-${locale}`}>
          <legend className="px-1 font-semibold">{t(`legend_${locale}`)}</legend>
          <p className="text-sm text-stone-500">{machineAvailable ? t("hintMachine") : t("hintManual")}</p>
          {TRANSLATABLE[kind].map((field) => (
            <label key={field} className="label">
              {t(`${kind}_${field}`)}
              {field === "title" || field === "whyMe" ? (
                <input name={translationInput(locale, field)} defaultValue={values?.[field]} className="input" />
              ) : (
                <textarea name={translationInput(locale, field)} rows={3} defaultValue={values?.[field]} className="input" />
              )}
            </label>
          ))}
        </fieldset>
      ))}
    </>
  );
}
