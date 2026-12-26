interface ChoiceProps {
  /** Read by screen readers. */
  label: string;
  value: string;
  options: Record<string, string>;
  onChange: (value: string) => void;
}

/** Switches between a few lists on one page. */
export function Choice({ label, value, options, onChange }: ChoiceProps) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {Object.entries(options).map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`h-8 rounded-lg px-3 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-700 ${
            value === key ? "bg-emerald-50 font-medium text-emerald-900" : "text-ink-soft hover:bg-ink/4 hover:text-ink"
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
