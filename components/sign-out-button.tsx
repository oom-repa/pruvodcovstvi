"use client";

import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const t = useTranslations("nav");
  async function signOut() {
    await authClient.signOut();
    window.location.replace("/"); // plné načtení zahodí stav přihlášeného uživatele
  }
  return (
    <button onClick={signOut} className="text-stone-500 hover:text-stone-900">
      {t("signOut")}
    </button>
  );
}
