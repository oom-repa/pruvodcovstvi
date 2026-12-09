"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { QuestionKey } from "@/lib/feedback-format";
import { sendFeedback, trackErrors } from "./feedback-client";

/**
 * Jedna otázka ve správnou chvíli (po rezervaci, po zveřejnění prohlídky): palec + nepovinná věta.
 * Nejvýš jednou za návštěvu (sessionStorage), jde zavřít.
 */
export function FeedbackQuestion({ question }: { question: Exclude<QuestionKey, "missingSlot"> }) {
  const t = useTranslations("feedback");
  const [visible, setVisible] = useState(false);
  const [rating, setRating] = useState<"nahoru" | "dolu" | null>(null);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    trackErrors();
    const key = "pruvodcovstvi_question_asked";
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage je jen v prohlížeči
    setVisible(true);
  }, []);

  if (!visible) return null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!rating && !message.trim()) return;
    try {
      await sendFeedback({ kind: "otazka", question, rating: rating ?? undefined, message });
    } catch {
      // happy path: nepovinná otázka nesmí obtěžovat chybou
    }
    setSent(true);
  }

  return (
    <div className="card relative border-emerald-200 bg-emerald-50/40" data-testid="feedback-question">
      <button
        type="button"
        onClick={() => setVisible(false)}
        className="absolute top-3 right-4 text-stone-500 hover:text-stone-900"
        aria-label={t("close")}
      >
        ✕
      </button>
      {sent ? (
        <p className="text-sm">{t("questionThanks")}</p>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <p className="pr-6 font-semibold">{t(`questions.${question}`)}</p>
          <div className="flex gap-2">
            {(["nahoru", "dolu"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRating(r)}
                aria-pressed={rating === r}
                aria-label={r === "nahoru" ? t("thumbUp") : t("thumbDown")}
                className={`rounded-full border px-4 py-1.5 text-lg ${rating === r ? "border-emerald-800 bg-emerald-100" : "border-stone-300 bg-white"}`}
              >
                {r === "nahoru" ? "👍" : "👎"}
              </button>
            ))}
          </div>
          <input value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t("oneSentence")} className="input text-sm" />
          <button className="btn">{t("send")}</button>
        </form>
      )}
    </div>
  );
}
