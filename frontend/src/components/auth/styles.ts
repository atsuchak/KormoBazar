const BUTTON =
  "flex h-13 w-full items-center justify-center rounded-xl px-5 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

export const PRIMARY_BUTTON = `${BUTTON} bg-emerald-700 text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60`;
export const SECONDARY_BUTTON = `${BUTTON} border border-ink/15 bg-white text-ink hover:border-ink/30`;
export const TEXT_LINK =
  "font-semibold text-emerald-800 underline decoration-emerald-800/30 underline-offset-4 transition-colors hover:decoration-emerald-800";
/** A label around a hidden radio or checkbox. */
export const CHOICE =
  "cursor-pointer rounded-xl border border-ink/20 bg-white transition-colors has-checked:border-emerald-700 has-checked:bg-emerald-100 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-emerald-700";
