// Čistá logika překladů obsahu (bez DB, testuje se v tests/). Originál je česky,
// překlady pro další jazyky rozhraní leží v tabulce content_translations.
import type { Locale } from "./tours.ts";

export type ContentKind = "tour" | "guide";
export type ContentFields = Partial<Record<string, string>>;

/** Pole, která se překládají. */
export const TRANSLATABLE = {
  tour: ["title", "description", "highlights"],
  guide: ["whyMe", "bio"],
} as const satisfies Record<ContentKind, readonly string[]>;

/** Jazyk, ve kterém průvodci píší originál. */
export const SOURCE_LOCALE: Locale = "cs";

/** Jazyky rozhraní, do kterých se obsah překládá. */
export const TARGET_LOCALES: Locale[] = ["en"];

/** Název formulářového pole překladu: en_title, en_bio… */
export const translationInput = (locale: Locale, field: string) => `${locale}_${field}`;

/** Přepíše pole objektu neprázdnými překlady; chybějící překlad = originál. */
export function applyTranslation<T extends object>(item: T, fields: ContentFields | undefined): T {
  if (!fields) return item;
  const out = { ...item } as Record<string, unknown>;
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value === "string" && value.trim() && typeof out[key] === "string") out[key] = value;
  }
  return out as T;
}

/**
 * Co uložit jako překlad: ručně zadané hodnoty mají přednost, prázdná pole s neprázdným originálem
 * jsou „chybějící“ a doplní je strojový překlad (je-li k dispozici).
 */
export function planTranslation(
  kind: ContentKind,
  source: Record<string, string>,
  manual: Record<string, string>,
): { fields: Record<string, string>; missing: string[] } {
  const fields: Record<string, string> = {};
  const missing: string[] = [];
  for (const key of TRANSLATABLE[kind]) {
    const value = (manual[key] ?? "").trim();
    if (value) fields[key] = value;
    else if ((source[key] ?? "").trim()) missing.push(key);
  }
  return { fields, missing };
}
