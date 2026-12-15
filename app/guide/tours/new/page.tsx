import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { TourForm } from "@/components/tour-form";
import { getOwnGuide, requireProfile } from "@/lib/access";
import { machineTranslationAvailable } from "@/lib/content-translations";

export default async function NewTourPage() {
  const profile = await requireProfile();
  if (!(await getOwnGuide(profile.userId))) redirect("/guide");
  const t = await getTranslations("dashboard");
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1>{t("newTour")}</h1>
      <TourForm machineAvailable={machineTranslationAvailable()} />
    </div>
  );
}
