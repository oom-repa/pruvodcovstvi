import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { GuideForm } from "@/components/guide-form";
import { getOwnGuide, requireProfile } from "@/lib/access";

export default async function GuideProfilePage() {
  const profile = await requireProfile();
  const guide = await getOwnGuide(profile.userId);
  if (!guide) redirect("/guide");
  const t = await getTranslations("dashboard");
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1>{t("editProfile")}</h1>
      <GuideForm guide={guide} />
    </div>
  );
}
