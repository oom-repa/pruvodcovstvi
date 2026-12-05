"use client";

import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/app/actions";

/** Přepínač CS / EN (volba se uloží do cookie). */
export function LocaleSwitch() {
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <span className="flex overflow-hidden rounded-full border border-stone-300 text-xs font-semibold">
      {(["cs", "en"] as const).map((l) => (
        <button
          key={l}
          disabled={pending}
          aria-pressed={locale === l}
          onClick={() =>
            startTransition(async () => {
              await setLocale(l);
              router.refresh();
            })
          }
          className={locale === l ? "bg-emerald-800 px-2.5 py-1 text-white" : "px-2.5 py-1 text-stone-600"}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </span>
  );
}
