const BUTTON =
  "flex h-13 w-full items-center justify-center rounded-xl px-5 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

export const PRIMARY_BUTTON = `${BUTTON} bg-action text-on-action hover:bg-action-press disabled:cursor-not-allowed disabled:opacity-60`;
export const SECONDARY_BUTTON = `${BUTTON} border border-ink/15 bg-white text-ink hover:border-ink/30`;
/** Second choice on a white sheet of the new look. */
export const QUIET_BUTTON = `${BUTTON} bg-lagoon-tint text-emerald-900 hover:bg-lagoon-mist`;
export const SECONDARY_BUTTON_ON_LAGOON = `${BUTTON} border border-white/40 text-white hover:border-white focus-visible:outline-white`;
export const TEXT_LINK =
  "font-semibold text-emerald-800 underline decoration-emerald-800/30 underline-offset-4 transition-colors hover:decoration-emerald-800";
/** Ways out of the work. They stay quiet, so nobody takes them by mistake. */
export const LEAVE =
  "mx-auto flex h-12 items-center rounded-lg px-4 text-base font-medium text-red-700 transition-colors hover:text-red-800 focus-visible:outline-2 focus-visible:outline-emerald-700";
/** A label around a hidden radio or checkbox. */
export const CHOICE =
  "cursor-pointer rounded-xl border border-ink/20 bg-white transition-colors has-checked:border-emerald-700 has-checked:bg-emerald-100 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-emerald-700";
