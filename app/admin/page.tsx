import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { setGuideFlags, setReviewHidden, setTourHidden } from "@/app/actions";
import { BookingList } from "@/components/booking-list";
import { RegenerateDemoButton } from "@/components/regenerate-demo-button";
import { Stars } from "@/components/stars";
import { requireProfile } from "@/lib/access";
import { isDemoEmail } from "@/lib/demo-account";
import { getRecentFeedback } from "@/lib/feedback";
import { getAdminOverview, getAllBookings } from "@/lib/queries";

/** Admin: schvalování průvodců, badge ověření, skrytí prohlídek a recenzí, přehled rezervací. */
export default async function AdminPage() {
  const profile = await requireProfile();
  if (!profile.isAdmin) notFound();
  const [t, tf] = await Promise.all([getTranslations("admin"), getTranslations("adminFeedback")]);
  const demoOnly = isDemoEmail(profile.email);
  const [overview, bookings, feedback] = await Promise.all([getAdminOverview(demoOnly), getAllBookings(demoOnly), getRecentFeedback()]);

  return (
    <div className="space-y-10">
      <h1>{t("title")}</h1>
      {demoOnly && <p className="rounded-xl bg-amber-50 p-3 text-amber-900">{t("demoNote")}</p>}

      <section className="card space-y-2">
        <h2>{t("demoData")}</h2>
        <RegenerateDemoButton />
      </section>

      <section className="space-y-3">
        <h2>{t("guides")}</h2>
        <ul className="divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
          {overview.guides.map(({ guide, name, email }) => (
            <li key={guide.userId} className="flex flex-wrap items-center gap-2 p-3" data-testid="admin-guide">
              <Link href={`/guides/${guide.userId}`} className="mr-auto">
                <b>{name}</b> <span className="text-sm text-stone-500">{email} · {guide.city}</span>
              </Link>
              {guide.approved ? <span className="badge">{t("approved")}</span> : <span className="badge-muted">{t("pending")}</span>}
              <form action={setGuideFlags.bind(null, guide.userId, { approved: !guide.approved })}>
                <button className={guide.approved ? "btn" : "btn-primary"}>{guide.approved ? t("unapprove") : t("approve")}</button>
              </form>
              <form action={setGuideFlags.bind(null, guide.userId, { verified: !guide.verified })}>
                <button className="btn">{guide.verified ? t("unverify") : t("verify")}</button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2>{t("tours")}</h2>
        <ul className="divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
          {overview.tours.map((tour) => (
            <li key={tour.id} className="flex flex-wrap items-center gap-2 p-3">
              <Link href={`/tours/${tour.id}`} className="mr-auto">
                <b>{tour.title}</b>{" "}
                <span className="text-sm text-stone-500">
                  {tour.city} · {tour.guideName}
                </span>
              </Link>
              {!tour.guideApproved && <span className="badge-muted">{t("guidePending")}</span>}
              {tour.status === "draft" && <span className="badge-muted">{t("draft")}</span>}
              <form action={setTourHidden.bind(null, tour.id, !tour.hiddenByAdmin)}>
                <button className={tour.hiddenByAdmin ? "btn" : "btn-danger"}>{tour.hiddenByAdmin ? t("unhide") : t("hide")}</button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2>{t("reviews")}</h2>
        <ul className="divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
          {overview.reviews.map((r) => (
            <li key={r.id} className={`flex flex-wrap items-center gap-2 p-3 ${r.hiddenByAdmin ? "opacity-50" : ""}`}>
              <span className="mr-auto text-sm">
                <Stars stars={r.stars} /> <b>{r.authorName}</b> · {r.tourTitle}: {r.text}
              </span>
              <form action={setReviewHidden.bind(null, r.id, !r.hiddenByAdmin)}>
                <button className={r.hiddenByAdmin ? "btn" : "btn-danger"}>{r.hiddenByAdmin ? t("unhide") : t("hide")}</button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2>{t("bookings")}</h2>
        <BookingList rows={bookings} as="admin" />
      </section>

      <section className="space-y-3">
        <h2>{tf("title")}</h2>
        {feedback.length === 0 && <p className="text-sm text-stone-500">{tf("empty")}</p>}
        <ul className="divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white text-sm">
          {feedback.map((f) => (
            <li key={f.id} className="space-y-1 p-3" data-testid="admin-feedback">
              <p className="flex flex-wrap items-center gap-2">
                <span className="badge-muted">{tf(`kinds.${f.kind as "chyba" | "napad" | "dojem" | "otazka" | "poptavka"}`)}</span>
                {f.question && <span className="text-stone-500">{f.question}</span>}
                {f.rating && <span>{f.rating === "nahoru" ? "👍" : "👎"}</span>}
                <span className="ml-auto text-xs text-stone-400">
                  {f.createdAt.toLocaleString("cs-CZ")} · {[f.who, f.od && `od=${f.od}`, f.account, f.role, f.locale].filter(Boolean).join(" · ")}
                </span>
              </p>
              {f.message && <p className="whitespace-pre-line">{f.message}</p>}
              <p className="text-xs text-stone-400">
                {f.tourId ? (
                  <Link href={`/tours/${f.tourId}`} className="underline">
                    {f.pageUrl}
                  </Link>
                ) : (
                  f.pageUrl
                )}
                {f.githubIssueUrl && (
                  <>
                    {" · "}
                    <a href={f.githubIssueUrl} className="underline">
                      {tf("issue")}
                    </a>
                  </>
                )}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
