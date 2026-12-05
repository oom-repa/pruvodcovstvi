import { getTranslations } from "next-intl/server";
import { updateProfile } from "@/app/actions";
import { requireProfile } from "@/lib/access";

/** Jméno a kontakty. Kontakty uvidí jen druhá strana potvrzené rezervace. */
export default async function ProfilePage() {
  const profile = await requireProfile();
  const t = await getTranslations("profile");
  return (
    <form action={updateProfile} className="mx-auto max-w-md space-y-4">
      <h1>{t("title")}</h1>
      <p className="text-sm text-stone-600">{t("intro")}</p>
      <label className="label">
        {t("name")}
        <input name="name" required defaultValue={profile.name} className="input" />
      </label>
      <label className="label">
        {t("email")}
        <input value={profile.email} disabled className="input bg-stone-100" />
      </label>
      <label className="label">
        {t("phone")}
        <input name="phone" type="tel" defaultValue={profile.phone} placeholder="+420 …" className="input" />
      </label>
      <label className="label">
        WhatsApp
        <input name="whatsapp" type="tel" defaultValue={profile.whatsapp} placeholder="+420 …" className="input" />
      </label>
      <button className="btn-primary">{t("save")}</button>
    </form>
  );
}
