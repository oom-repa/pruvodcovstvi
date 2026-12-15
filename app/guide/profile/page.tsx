import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { GuideForm } from "@/components/guide-form";
import { getOwnGuide, requireProfile } from "@/lib/access";
import { getAllTranslations, machineTranslationAvailable } from "@/lib/content-translations";

export default async function GuideProfilePage() {
  const profile = await requireProfile();
  const guide = await getOwnGuide(profile.userId);
  if (!guide) redirect("/guide");
  const [t, translations] = await Promise.all([getTranslations("dashboard"), getAllTranslations("guide", guide.userId)]);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1>{t("editProfile")}</h1>
      <GuideForm guide={guide} translation={translations.en} machineAvailable={machineTranslationAvailable()} />
    </div>
  );
}
