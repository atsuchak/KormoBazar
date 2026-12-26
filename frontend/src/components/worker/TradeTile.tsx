import { CHOICE } from "@/components/auth/styles";
import { Icon, TradeIcon } from "@/components/worker/icons";
import type { WorkCategory } from "@/lib/api";
import { categoryName } from "@/lib/format";
import { useLanguage } from "@/lib/language";

interface TradeTileProps {
  category: WorkCategory;
  /** One kind of work or several. */
  type: "radio" | "checkbox";
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** A kind of work to choose, with its picture. */
export function TradeTile({ category, type, checked, onChange }: TradeTileProps) {
  const [lang] = useLanguage();
  return (
    <label className={`${CHOICE} relative flex min-h-15 items-center gap-2.5 px-3 py-2`}>
      <TradeIcon trade={category.icon} className="h-6 w-6 shrink-0 text-lagoon-deep" />
      <span className="min-w-0 flex-1 text-base font-medium leading-5">{categoryName(category, lang)}</span>
      <input
        type={type}
        name={type === "radio" ? "category" : undefined}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only"
      />
      {checked && (
        <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-lagoon text-white">
          <Icon name="check" className="h-4 w-4" />
        </span>
      )}
    </label>
  );
}
