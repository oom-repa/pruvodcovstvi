// Číselníky a čistá logika prohlídek a rezervací (bez DB, testuje se v tests/).

export const LANGUAGES = ["cs", "en", "de", "fr", "es", "it", "ru", "pl", "uk", "sk"] as const;
export type Language = (typeof LANGUAGES)[number];

export const CURRENCIES = ["CZK", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const LOCALES = ["cs", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export type TourStatus = "published" | "draft";
export type BookingStatus = "requested" | "confirmed" | "rejected" | "completed" | "cancelled" | "no_show";
export type Role = "guide" | "tourist";

/** Časové pásmo, ve kterém průvodci zadávají a turisté vidí termíny. */
export const TIME_ZONE = "Europe/Prague";

/** Název jazyka v jazyce rozhraní („němčina“ / „German“). */
export function languageName(code: string, locale: Locale) {
  return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
}

/** Cena v měně listingu, bez přepočtů: „450 Kč“, „€25“. */
export function formatPrice(amount: number, currency: Currency, locale: Locale) {
  return new Intl.NumberFormat(locale === "cs" ? "cs-CZ" : "en-GB", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Datum a čas termínu v pražském čase. */
export function formatSlot(date: Date, locale: Locale) {
  return new Intl.DateTimeFormat(locale === "cs" ? "cs-CZ" : "en-GB", {
    timeZone: TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export const freeSeats = (slot: { capacity: number; bookedCount: number }) => Math.max(0, slot.capacity - slot.bookedCount);

/** Průměr hvězdiček zaokrouhlený na desetiny, nebo null bez recenzí. */
export function averageStars(stars: number[]) {
  if (stars.length === 0) return null;
  return Math.round((stars.reduce((a, b) => a + b, 0) / stars.length) * 10) / 10;
}

export type BookingAction = "confirm" | "reject" | "cancel" | "complete" | "no_show" | "review";

/**
 * Co smí strana rezervace udělat. Průvodce potvrdí/odmítne žádost, po termínu označí
 * dokončeno nebo nedorazil; turista může zrušit a po dokončení napsat recenzi.
 */
export function bookingActions(
  booking: { status: BookingStatus; startsAt: Date; hasReview: boolean },
  as: "guide" | "tourist",
  now = new Date(),
): BookingAction[] {
  const past = booking.startsAt.getTime() <= now.getTime();
  switch (booking.status) {
    case "requested":
      return as === "guide" ? (past ? ["reject"] : ["confirm", "reject"]) : ["cancel"];
    case "confirmed":
      if (as === "guide") return past ? ["complete", "no_show"] : ["cancel"];
      return past ? [] : ["cancel"];
    case "completed":
      return as === "tourist" && !booking.hasReview ? ["review"] : [];
    default:
      return [];
  }
}

/** Kontakty a přesné místo srazu vidí strany až u potvrzené (a dokončené) rezervace. */
export const contactsVisible = (status: BookingStatus) => status === "confirmed" || status === "completed";

export type CatalogFilters = {
  city?: string;
  language?: Language;
  date?: string; // YYYY-MM-DD, termín v ten den (pražský čas)
  priceMax?: number;
  currency?: Currency;
};

/** Filtry katalogu z query stringu; neplatné hodnoty se tiše zahodí. */
export function parseFilters(params: Record<string, string | string[] | undefined>): CatalogFilters {
  const get = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
  };
  const language = get("language");
  const currency = get("currency");
  const date = get("date");
  const priceMax = Number(get("priceMax"));
  return {
    city: get("city"),
    language: LANGUAGES.includes(language as Language) ? (language as Language) : undefined,
    date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined,
    priceMax: priceMax > 0 ? priceMax : undefined,
    currency: CURRENCIES.includes(currency as Currency) ? (currency as Currency) : undefined,
  };
}

/** Jazyk rozhraní: uložená volba, jinak podle prohlížeče (čeština → cs, ostatní → en). */
export function pickLocale(cookie: string | undefined, acceptLanguage: string | null): Locale {
  if (cookie === "cs" || cookie === "en") return cookie;
  return /^\s*(cs|sk)\b/i.test(acceptLanguage ?? "") ? "cs" : "en";
}

/** Žádost o rezervaci bez účtu: jméno a aspoň jeden kontakt (e-mail nebo WhatsApp). Vrací očištěná data, nebo null. */
export function parseGuestContact(input: { name?: string; email?: string; whatsapp?: string }) {
  const name = (input.name ?? "").trim().slice(0, 100);
  const email = (input.email ?? "").trim().toLowerCase().slice(0, 200);
  const whatsapp = (input.whatsapp ?? "").trim().slice(0, 40);
  if (!name || (!email && !whatsapp)) return null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  if (whatsapp && !/^\+?[\d\s()-]{6,}$/.test(whatsapp)) return null;
  return { name, email, whatsapp };
}
