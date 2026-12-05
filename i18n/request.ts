import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { pickLocale } from "@/lib/tours";

// next-intl bez jazyka v URL: volba se ukládá do cookie NEXT_LOCALE (přepínač v hlavičce).
export default getRequestConfig(async () => {
  const locale = pickLocale((await cookies()).get("NEXT_LOCALE")?.value, (await headers()).get("accept-language"));
  return { locale, messages: (await import(`../messages/${locale}.json`)).default };
});
