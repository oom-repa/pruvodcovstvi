/** Hvězdičky: „★ 4,7 (3)“ nebo jen řada hvězd u jedné recenze. */
export function Rating({ value, count, locale }: { value: number | string | null; count?: number; locale: string }) {
  if (value === null || value === undefined) return null;
  return (
    <span className="text-sm font-medium text-amber-700">
      ★ {Number(value).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
      {count !== undefined && <span className="font-normal text-stone-500"> ({count})</span>}
    </span>
  );
}

export function Stars({ stars }: { stars: number }) {
  return (
    <span className="text-amber-600" aria-label={`${stars}/5`}>
      {"★".repeat(stars)}
      <span className="text-stone-300">{"★".repeat(5 - stars)}</span>
    </span>
  );
}
