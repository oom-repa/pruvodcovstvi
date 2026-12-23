"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { PANEL_KINDS } from "@/lib/feedback-format";
import { sendFeedback, trackErrors } from "./feedback-client";

type PanelKind = (typeof PANEL_KINDS)[number];

/** Plovoucí tlačítko „Zpětná vazba“ na každé stránce, i pro nepřihlášené. */
export function FeedbackWidget() {
  const t = useTranslations("feedback");
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<PanelKind>("chyba");
  const [message, setMessage] = useState("");
  const [who, setWho] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "limit" | "error">("idle");

  useEffect(trackErrors, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!message.trim()) return;
    setState("sending");
    try {
      const result = await sendFeedback({ kind, message, who });
      setState(result);
      if (result === "sent") setMessage("");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="fixed right-4 bottom-4 z-50 flex flex-col items-end gap-3 print:hidden">
      {open && (
        <form onSubmit={submit} className="card w-[min(22rem,calc(100vw-2rem))] space-y-3 shadow-xl" data-testid="feedback-panel">
          <div className="flex items-center justify-between">
            <p className="font-semibold">{t("title")}</p>
            <button type="button" onClick={() => setOpen(false)} className="text-stone-500 hover:text-stone-900" aria-label={t("close")}>
              ✕
            </button>
          </div>
          {state === "sent" ? (
            <div className="space-y-3 text-sm">
              <p>{t("thanks")}</p>
              <button type="button" className="btn" onClick={() => setState("idle")}>
                {t("another")}
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {PANEL_KINDS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKind(k)}
                    aria-pressed={kind === k}
                    className={`rounded-full border px-3 py-1 text-sm ${kind === k ? "border-emerald-800 bg-emerald-800 text-white" : "border-stone-300"}`}
                  >
                    {t(`kinds.${k}`)}
                  </button>
                ))}
              </div>
              <div className="relative">
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={4}
                  required
                  placeholder={t(`placeholders.${kind}`)}
                  className="input pr-10 text-sm"
                />
                <Dictation onText={(text) => setMessage((m) => (m ? `${m} ${text}` : text))} />
              </div>
              <input value={who} onChange={(e) => setWho(e.target.value)} placeholder={t("who")} className="input text-sm" />
              {(state === "error" || state === "limit") && <p className="text-sm text-red-700">{t(state)}</p>}
              <button disabled={state === "sending"} className="btn-primary w-full">
                {state === "sending" ? t("sending") : t("send")}
              </button>
              <p className="text-xs text-stone-500">{t("attached")}</p>
            </>
          )}
        </form>
      )}
      <button onClick={() => setOpen((o) => !o)} className="btn-primary shadow-lg">
        {t("button")}
      </button>
    </div>
  );
}

type Recognition = {
  lang: string;
  interimResults: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
};

/** Diktování přes Web Speech API v jazyce rozhraní; kde ho prohlížeč nemá, tlačítko se neukáže. */
export function Dictation({ onText }: { onText: (text: string) => void }) {
  const t = useTranslations("feedback");
  const locale = useLocale();
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);
  const recognition = useRef<Recognition | null>(null);

  useEffect(() => {
    const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dostupnost API jde zjistit až v prohlížeči
    setSupported(Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition));
  }, []);

  if (!supported) return null;

  function toggle() {
    if (active) return recognition.current?.stop();
    const w = window as unknown as Record<string, new () => Recognition>;
    const r = new (w.SpeechRecognition ?? w.webkitSpeechRecognition)();
    r.lang = locale === "cs" ? "cs-CZ" : "en-GB";
    r.interimResults = false;
    r.onresult = (e) => onText(Array.from(e.results, (res) => res[0].transcript).join(" "));
    r.onend = () => setActive(false);
    recognition.current = r;
    r.start();
    setActive(true);
  }

  const label = active ? t("dictateStop") : t("dictate");
  return (
    <button
      type="button"
      onClick={toggle}
      title={label}
      aria-label={label}
      className={`absolute top-2 right-2 rounded-full p-1.5 text-sm ${active ? "bg-red-600 text-white" : "text-stone-500 hover:text-stone-900"}`}
    >
      🎤
    </button>
  );
}
