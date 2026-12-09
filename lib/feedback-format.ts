// Zpětná vazba: čisté funkce bez DB a sítě (testují se v tests/feedback.test.ts).

export const FEEDBACK_KINDS = {
  chyba: "Chyba",
  napad: "Nápad",
  dojem: "Dojem",
  otazka: "Odpověď na otázku",
  poptavka: "Poptávka termínu",
} as const;

export type FeedbackKind = keyof typeof FEEDBACK_KINDS;

/** Typy, které si uživatel vybírá v panelu (otázky a poptávka se ptají samy). */
export const PANEL_KINDS = ["chyba", "napad", "dojem"] as const satisfies readonly FeedbackKind[];

/**
 * Otázky ve správnou chvíli. Znění se ukládá česky (pro čtení v DB a issue),
 * uživateli se ukazuje přeložené z messages (feedback.questions.*).
 */
export const QUESTIONS = {
  afterBooking: "Co vám na stránce chybělo?",
  afterPublish: "Co vás zdrželo?",
  missingSlot: "Jaký den a jazyk hledáte?",
} as const;

export type QuestionKey = keyof typeof QUESTIONS;

export const OD_COOKIE = "pruvodcovstvi_od";

export type Rating = "nahoru" | "dolu";

export type FeedbackRecord = {
  kind: FeedbackKind;
  question?: string | null;
  rating?: Rating | null;
  message?: string | null;
  who?: string | null;
  od?: string | null;
  tourId?: string | null;
  locale?: string | null;
  pageUrl?: string | null;
  appVersion?: string | null;
  account?: string | null;
  role?: string | null;
  userAgent?: string | null;
  viewport?: string | null;
  lastError?: string | null;
};

/** Osobní odkaz `?od=jmeno`; null, když chybí. */
export function odFromParams(params: URLSearchParams): string | null {
  const value = params.get("od")?.trim().slice(0, 64);
  return value || null;
}

/** Ořízne a vyčistí volný text; prázdný → null. */
export function clean(value: unknown, max = 2000): string | null {
  const text = typeof value === "string" ? value.trim().slice(0, max) : "";
  return text || null;
}

export function issueTitle(app: string, f: FeedbackRecord) {
  const thumb = f.rating === "nahoru" ? "👍" : f.rating === "dolu" ? "👎" : "";
  const head = f.kind === "otazka" ? `${f.question ?? "Otázka"} ${thumb}`.trim() : FEEDBACK_KINDS[f.kind];
  const snippet = (f.message ?? "").replace(/\s+/g, " ").slice(0, 60);
  return `[${app}] ${head}${snippet ? `: ${snippet}` : ""}`;
}

export function issueBody(f: FeedbackRecord) {
  const rows: [string, string | null | undefined][] = [
    ["Typ", FEEDBACK_KINDS[f.kind]],
    ["Otázka", f.question],
    ["Palec", f.rating === "nahoru" ? "👍 nahoru" : f.rating === "dolu" ? "👎 dolů" : null],
    ["Kdo", f.who],
    ["Odkaz ?od=", f.od],
    ["Prohlídka", f.tourId],
    ["Jazyk", f.locale],
    ["Stránka", f.pageUrl],
    ["Verze", f.appVersion],
    ["Účet", f.account],
    ["Role", f.role],
    ["Prohlížeč", f.userAgent],
    ["Okno", f.viewport],
    ["Poslední chyba", f.lastError],
  ];
  const table = rows
    .filter(([, v]) => v)
    .map(([k, v]) => `| ${k} | ${String(v).replace(/\|/g, "\\|").replace(/\n/g, " ")} |`)
    .join("\n");
  return `${f.message ?? "_(bez textu)_"}\n\n| | |\n|---|---|\n${table}\n`;
}
