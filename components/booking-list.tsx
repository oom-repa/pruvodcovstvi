import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { BookingRow } from "@/lib/queries";
import { formatSlot, type Locale } from "@/lib/tours";

/** Seznam rezervací (turista vidí průvodce, průvodce turistu). */
export async function BookingList({ rows, as }: { rows: BookingRow[]; as: "guide" | "tourist" | "admin" }) {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("booking");
  if (rows.length === 0) return <p className="text-sm text-stone-500">{t("none")}</p>;
  return (
    <ul className="divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
      {rows.map((b) => {
        const inner = (
          <>
            <span className="min-w-0">
              <b className="block truncate">{b.tourTitle}</b>
              <span className="text-sm text-stone-500">
                {formatSlot(b.startsAt, locale)} · {t("personsCount", { n: b.persons })} ·{" "}
                {as === "guide" ? b.touristName : as === "tourist" ? b.guideName : `${b.touristName} → ${b.guideName}`}
              </span>
            </span>
            <StatusBadge status={b.status} label={t(`status.${b.status}`)} />
          </>
        );
        return (
          <li key={b.id}>
            {as === "admin" ? (
              <div className="flex items-center justify-between gap-3 p-3">{inner}</div>
            ) : (
              <Link href={`/bookings/${b.id}`} className="flex items-center justify-between gap-3 p-3 hover:bg-stone-50">
                {inner}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function StatusBadge({ status, label }: { status: string; label: string }) {
  const color =
    status === "requested"
      ? "bg-amber-100 text-amber-900"
      : status === "confirmed" || status === "completed"
        ? "bg-emerald-100 text-emerald-900"
        : "bg-stone-100 text-stone-600";
  return <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${color}`}>{label}</span>;
}
