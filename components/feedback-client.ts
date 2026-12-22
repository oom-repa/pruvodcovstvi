"use client";

// Sdílené pro panel, otázky a poptávku termínu: poslední chyba z konzole a odeslání na server.

let lastError: string | null = null;
let listening = false;

/** Začne si pamatovat poslední chybu z konzole / nezachycenou výjimku (jen jednou). */
export function trackErrors() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  const remember = (value: unknown) => {
    lastError = String(value instanceof Error ? `${value.name}: ${value.message}` : value).slice(0, 1000);
  };
  window.addEventListener("error", (e) => remember(e.error ?? e.message));
  window.addEventListener("unhandledrejection", (e) => remember(e.reason));
  const original = console.error;
  console.error = (...args: unknown[]) => {
    remember(args.map((a) => (a instanceof Error ? `${a.name}: ${a.message}` : String(a))).join(" "));
    original(...args);
  };
}

/** Pošle zpětnou vazbu; kontext prohlížeče přiloží sám. Obsah formulářů appky se nikdy neposílá. */
export async function sendFeedback(data: {
  kind: string;
  message?: string;
  who?: string;
  rating?: "nahoru" | "dolu";
  question?: string;
  tourId?: string;
}) {
  const res = await fetch("/api/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...data,
      pageUrl: window.location.href,
      viewport: `${window.innerWidth}×${window.innerHeight}`,
      lastError,
    }),
  });
  if (res.status === 429) return "limit" as const;
  if (!res.ok) throw new Error(`Odeslání selhalo (${res.status})`);
  return "sent" as const;
}
