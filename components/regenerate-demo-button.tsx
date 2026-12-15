"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { regenerateDemoData } from "@/app/actions";

/** Tlačítko „Přegenerovat demo data“ (admin a stránka O tomto demu) s potvrzením. */
export function RegenerateDemoButton() {
  const t = useTranslations("regenerate");
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<"" | "done" | "error">("");

  return (
    <div className="space-y-2" data-testid="regenerate-demo">
      <button
        type="button"
        disabled={pending}
        className="btn-danger"
        onClick={() => {
          if (!window.confirm(t("confirm"))) return;
          setState("");
          startTransition(async () => {
            try {
              await regenerateDemoData();
              setState("done");
            } catch {
              setState("error");
            }
          });
        }}
      >
        {pending ? t("running") : t("button")}
      </button>
      <p className="text-sm text-stone-500">{t("hint")}</p>
      {state === "done" && <p className="text-sm text-emerald-800">{t("done")}</p>}
      {state === "error" && <p className="text-sm text-red-600">{t("error")}</p>}
    </div>
  );
}
