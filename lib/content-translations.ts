import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { applyTranslation, planTranslation, SOURCE_LOCALE, TARGET_LOCALES, TRANSLATABLE, translationInput, type ContentFields, type ContentKind } from "@/lib/content-locale";
import type { Locale } from "@/lib/tours";

// Překlady obsahu (migrations/003_content_translations.sql). Čtení je tolerantní: když tabulka ještě
// neexistuje (preview deploy nad databází bez nové migrace), vrátí se originál.

/** Překlady pro dané id v jednom jazyce: Map id → pole. */
export async function getContentTranslations(kind: ContentKind, ids: string[], locale: Locale) {
  const map = new Map<string, ContentFields>();
  if (locale === SOURCE_LOCALE || ids.length === 0) return map;
  try {
    const { rows } = await db().execute<{ ref_id: string; fields: ContentFields }>(
      sql`SELECT ref_id, fields FROM content_translations WHERE kind = ${kind} AND locale = ${locale} AND ref_id IN ${ids.map(String)}`,
    );
    for (const row of rows) map.set(row.ref_id, row.fields);
  } catch (error) {
    console.warn("překlady obsahu nejsou k dispozici:", (error as Error).message);
  }
  return map;
}

/** Přeloží řádky (prohlídky, rezervace s názvem prohlídky…) do jazyka rozhraní. */
export async function localizeRows<T>(
  kind: ContentKind,
  rows: T[],
  locale: Locale,
  idOf: (row: T) => string,
  apply: (row: T, fields: ContentFields) => T = (row, fields) => applyTranslation(row as object, fields) as T,
): Promise<T[]> {
  const map = await getContentTranslations(kind, [...new Set(rows.map(idOf))], locale);
  if (map.size === 0) return rows;
  return rows.map((row) => {
    const fields = map.get(idOf(row));
    return fields ? apply(row, fields) : row;
  });
}

/** Ručně zadané překlady všech jazyků (pro formulář úprav): { en: { title: … } }. */
export async function getAllTranslations(kind: ContentKind, id: string) {
  const out: Partial<Record<Locale, ContentFields>> = {};
  for (const locale of TARGET_LOCALES) out[locale] = (await getContentTranslations(kind, [id], locale)).get(id) ?? {};
  return out;
}

/** Je nastavený strojový překlad? (DeepL, env DEEPL_API_KEY) */
export const machineTranslationAvailable = () => Boolean(process.env.DEEPL_API_KEY);

/** Strojový překlad přes DeepL API; bez klíče nebo při chybě null. */
export async function machineTranslate(texts: string[], from: Locale, to: Locale): Promise<string[] | null> {
  const key = process.env.DEEPL_API_KEY;
  if (!key || texts.length === 0) return null;
  const host = key.endsWith(":fx") ? "api-free.deepl.com" : "api.deepl.com";
  try {
    const response = await fetch(`https://${host}/v2/translate`, {
      method: "POST",
      headers: { Authorization: `DeepL-Auth-Key ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ text: texts, source_lang: from.toUpperCase(), target_lang: to === "en" ? "EN-GB" : to.toUpperCase() }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`DeepL ${response.status}`);
    const data = (await response.json()) as { translations: { text: string }[] };
    return data.translations.map((t) => t.text);
  } catch (error) {
    console.error("strojový překlad selhal:", error);
    return null;
  }
}

/**
 * Uloží překlady z formuláře (pole en_title…). Prázdná pole doplní strojový překlad originálu.
 * Chyba překladů uložení prohlídky ani profilu nezastaví.
 */
export async function saveTranslationsFromForm(kind: ContentKind, id: string, source: Record<string, string>, form: FormData) {
  for (const locale of TARGET_LOCALES) {
    try {
      const manual = Object.fromEntries(TRANSLATABLE[kind].map((f) => [f, String(form.get(translationInput(locale, f)) ?? "")]));
      const { fields, missing } = planTranslation(kind, source, manual);
      let machine = false;
      const translated = await machineTranslate(missing.map((f) => source[f]), SOURCE_LOCALE, locale);
      if (translated) {
        missing.forEach((f, i) => (fields[f] = translated[i]));
        machine = missing.length > 0;
      }
      await db().execute(sql`
        INSERT INTO content_translations (kind, ref_id, locale, fields, machine)
        VALUES (${kind}, ${id}, ${locale}, ${JSON.stringify(fields)}::jsonb, ${machine})
        ON CONFLICT (kind, ref_id, locale) DO UPDATE SET fields = EXCLUDED.fields, machine = EXCLUDED.machine, updated_at = now()`);
    } catch (error) {
      console.error("překlad se neuložil:", error);
    }
  }
}
