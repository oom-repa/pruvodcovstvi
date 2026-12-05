import { LANGUAGES, languageName, type Locale } from "@/lib/tours";

/** Výběr více jazyků (name="languages"). */
export function LanguageCheckboxes({ locale, selected, label }: { locale: Locale; selected?: string[]; label: string }) {
  return (
    <fieldset className="label">
      <legend className="mb-1">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {LANGUAGES.map((l) => (
          <label key={l} className="flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3 py-1 font-normal">
            <input type="checkbox" name="languages" value={l} defaultChecked={selected?.includes(l)} />
            {languageName(l, locale)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
