import { customerContent } from "@/data/customerContent";
import { formatNumber } from "@/lib/format";
import { useLanguage } from "@/lib/language";

const STARS = [1, 2, 3, 4, 5];
const STAR = "M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.3l-5.7 3 1.1-6.3L2.8 9.5l6.4-.9Z";

/** Lets the user choose 1 to 5 stars. 0 means nothing is chosen yet. */
export function StarPicker({ value: rating, onChange }: { value: number; onChange: (rating: number) => void }) {
  const [lang] = useLanguage();
  return (
    <div className="flex">
      {STARS.map((value) => (
        <label
          key={value}
          className="cursor-pointer rounded-xl p-1.5 has-focus-visible:outline-2 has-focus-visible:outline-emerald-700"
        >
          <input type="radio" name="rating" checked={rating === value} onChange={() => onChange(value)} className="sr-only" />
          <span className="sr-only">{customerContent[lang].worker.rating(formatNumber(value, lang))}</span>
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            strokeWidth={1.5}
            strokeLinejoin="round"
            className={`h-10 w-10 transition-colors ${
              value <= rating ? "fill-amber-400 stroke-amber-600" : "fill-transparent stroke-ink/35"
            }`}
          >
            <path d={STAR} />
          </svg>
        </label>
      ))}
    </div>
  );
}

/** An average with the number of ratings. Shows nothing without one. */
export function RatingText({ rating, count }: { rating: number; count: number }) {
  const [lang] = useLanguage();
  if (count === 0) return null;
  const average = formatNumber(rating, lang, 1);
  return (
    <span className="inline-flex items-center gap-1 text-sm leading-5 text-ink-soft">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-amber-500">
        <path d={STAR} />
      </svg>
      <span className="sr-only">{customerContent[lang].worker.rating(average)}</span>
      <span aria-hidden="true">{average}</span>
      <span>({formatNumber(count, lang)})</span>
    </span>
  );
}
