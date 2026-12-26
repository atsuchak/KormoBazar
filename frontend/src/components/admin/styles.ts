const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";
const BUTTON = `inline-flex h-9 items-center justify-center rounded-lg px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;

export const PRIMARY = `${BUTTON} bg-emerald-700 text-white hover:bg-emerald-800`;
export const SECONDARY = `${BUTTON} border border-ink/15 bg-white text-ink hover:border-ink/30`;
/** For actions that take something away from a user. */
export const DANGER = `${BUTTON} border border-red-700/40 bg-white text-red-700 hover:border-red-700`;
export const DANGER_CONFIRM = `${BUTTON} bg-red-700 text-white hover:bg-red-800`;
export const LINK = `rounded font-medium text-emerald-800 underline decoration-emerald-800/30 underline-offset-4 transition-colors hover:decoration-emerald-800 ${FOCUS}`;
export const INPUT =
  "rounded-lg border border-ink/20 bg-white px-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-soft focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700";
export const PANEL = "rounded-xl border border-ink/10 bg-white";
