import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { RegenerateDemoButton } from "@/components/regenerate-demo-button";
import { currentProfile } from "@/lib/access";

export async function generateMetadata() {
  const t = await getTranslations("about");
  return { title: t("title") };
}

/** „O tomto demu“: k čemu appka je, role, co funguje, co je simulované a postup ukázky. Veřejná stránka. */
export default async function AboutDemoPage() {
  const [t, profile] = await Promise.all([getTranslations("about"), currentProfile()]);
  const list = (key: "roles" | "works" | "simulated") => (
    <ul className="list-disc space-y-1 pl-5">
      {(t.raw(key) as string[]).map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );

  return (
    <article className="mx-auto max-w-2xl space-y-6" data-testid="about-demo">
      <h1>{t("title")}</h1>
      <section className="space-y-2">
        <h2>{t("purposeTitle")}</h2>
        <p>{t("purpose")}</p>
        <p className="rounded-xl bg-stone-100 p-3 text-sm text-stone-700">{t("fictional")}</p>
      </section>
      <section className="space-y-2">
        <h2>{t("rolesTitle")}</h2>
        <p className="text-stone-600">{t("rolesIntro")}</p>
        {list("roles")}
      </section>
      <section className="space-y-2">
        <h2>{t("worksTitle")}</h2>
        {list("works")}
      </section>
      <section className="space-y-2">
        <h2>{t("simulatedTitle")}</h2>
        {list("simulated")}
      </section>
      <section className="space-y-2">
        <h2>{t("stepsTitle")}</h2>
        <ol className="list-decimal space-y-1 pl-5">
          {(t.raw("steps") as string[]).map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {!profile && (
          <Link href="/auth/sign-in" className="btn-primary inline-block">
            {t("tryIt")}
          </Link>
        )}
      </section>
      <section className="card space-y-2">
        <h2>{t("resetTitle")}</h2>
        {profile?.isAdmin ? <RegenerateDemoButton /> : <p className="text-sm text-stone-600">{t("resetSignIn")}</p>}
      </section>
    </article>
  );
}
