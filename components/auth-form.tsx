"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const t = useTranslations("auth");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  // onSubmit místo `action`: React po akci formulář vyprázdní a po špatném hesle by zmizel i e-mail.
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    try {
      // @neon/auth při chybě (např. špatné heslo) výjimku vyhazuje, jindy ji vrací v `error`.
      const { error } =
        mode === "sign-up"
          ? await authClient.signUp.email({ email, password, name: String(form.get("name")) })
          : await authClient.signIn.email({ email, password });
      if (error) throw error;
      window.location.href = new URLSearchParams(window.location.search).get("next") || "/";
    } catch (e) {
      const message = (e as { message?: string } | null)?.message ?? "";
      setError(message === "Invalid email or password" ? t("wrongPassword") : message || t("failed"));
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-10 flex max-w-sm flex-col gap-3">
      <h1>{mode === "sign-up" ? t("signUpTitle") : t("signInTitle")}</h1>
      {mode === "sign-up" && <input name="name" placeholder={t("name")} required className="input" />}
      <input
        name="email"
        type={mode === "sign-up" ? "email" : "text"}
        inputMode="email"
        autoComplete="username"
        placeholder={t("email")}
        required
        className="input"
      />
      <input name="password" type="password" placeholder={t("password")} minLength={mode === "sign-up" ? 8 : undefined} required className="input" />
      {mode === "sign-in" && <p className="text-sm text-stone-500">{t("demoHint")}</p>}
      {error && <p className="text-red-600">{error}</p>}
      <button disabled={pending} className="btn-primary">
        {mode === "sign-up" ? t("signUp") : t("signIn")}
      </button>
      <Link href={mode === "sign-up" ? "/auth/sign-in" : "/auth/sign-up"} className="text-sm text-stone-500">
        {mode === "sign-up" ? t("haveAccount") : t("noAccount")}
      </Link>
    </form>
  );
}
