import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <div className="py-16 text-center">
      <h1>{t("title")}</h1>
      <Link href="/" className="btn mt-4">
        {t("back")}
      </Link>
    </div>
  );
}
