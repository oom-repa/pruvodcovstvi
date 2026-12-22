"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { sendFeedback } from "./feedback-client";

/** „Nenašli jste vhodný termín?“ – jedno pole, uloží se jako poptávka k prohlídce (vidí ji průvodce i admin). */
export function SlotRequest({ tourId }: { tourId: string }) {
  const t = useTranslations("feedback");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "limit" | "error">("idle");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!message.trim()) return;
    setState("sending");
    try {
      setState(await sendFeedback({ kind: "poptavka", tourId, message }));
    } catch {
      setState("error");
    }
  }

  if (state === "sent") return <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{t("slotRequestThanks")}</p>;

  return (
    <form onSubmit={submit} className="space-y-2 border-t border-stone-200 pt-3" data-testid="slot-request">
      <p className="text-sm font-semibold">{t("slotRequestTitle")}</p>
      <label className="label">
        {t("questions.missingSlot")}
        <span className="flex gap-2">
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
            maxLength={300}
            placeholder={t("slotRequestPlaceholder")}
            className="input"
          />
          <button disabled={state === "sending"} className="btn shrink-0">
            {t("send")}
          </button>
        </span>
      </label>
      {(state === "error" || state === "limit") && <p className="text-sm text-red-700">{t(state)}</p>}
    </form>
  );
}
