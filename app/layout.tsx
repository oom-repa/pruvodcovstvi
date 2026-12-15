import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { FeedbackWidget } from "@/components/feedback-widget";
import { LocaleSwitch } from "@/components/locale-switch";
import { SignOutButton } from "@/components/sign-out-button";
import { currentProfile, getOwnGuide } from "@/lib/access";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("title"), description: t("description") };
}
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, t, profile] = await Promise.all([getLocale(), getTranslations("nav"), currentProfile()]);
  const guide = profile ? await getOwnGuide(profile.userId) : null;

  return (
    <html lang={locale}>
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">
        <NextIntlClientProvider>
          <header className="border-b border-stone-200 bg-white">
            <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 text-sm">
              <Link href="/" className="mr-2 text-lg font-bold tracking-tight text-emerald-900">
                {t("brand")}
              </Link>
              <Link href="/">{t("catalog")}</Link>
              <Link href="/o-demu" className="text-stone-500">
                {t("aboutDemo")}
              </Link>
              {profile && (
                <>
                  <Link href="/bookings">{t("myBookings")}</Link>
                  <Link href="/guide">{guide ? t("guideDashboard") : t("becomeGuide")}</Link>
                  {profile.isAdmin && <Link href="/admin">{t("admin")}</Link>}
                </>
              )}
              <span className="ml-auto flex items-center gap-4">
                <LocaleSwitch />
                {profile ? (
                  <>
                    <Link href="/profile" className="text-stone-500">
                      {profile.name}
                    </Link>
                    <SignOutButton />
                  </>
                ) : (
                  <>
                    <Link href="/auth/sign-in">{t("signIn")}</Link>
                    <Link href="/auth/sign-up" className="font-semibold text-emerald-800">
                      {t("signUp")}
                    </Link>
                  </>
                )}
              </span>
            </nav>
          </header>
          <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
          <footer className="mx-auto max-w-6xl px-4 pt-4 pb-20 text-xs text-stone-500">{t("footer")}</footer>
          <FeedbackWidget />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
