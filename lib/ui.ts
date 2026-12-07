// Shared style primitives — plain Tailwind class strings rather than wrapper
// components, so they drop into existing server components, `<Link>`s, and
// native form elements without changing how any of them behave.

export const card =
  "rounded-xl border border-black/[0.08] dark:border-solarized-base01/30 bg-white dark:bg-solarized-base02 shadow-sm dark:shadow-none";

export const cardInteractive = `${card} hover:border-black/15 dark:hover:border-solarized-base01/50 hover:shadow-md dark:hover:shadow-none transition-shadow`;

export const buttonPrimary =
  "inline-flex items-center justify-center rounded-lg bg-indigo-600 dark:bg-solarized-blue px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-500 dark:hover:bg-solarized-blue/85 transition-colors disabled:opacity-50 disabled:pointer-events-none";

export const buttonSecondary =
  "inline-flex items-center justify-center rounded-lg border border-black/15 dark:border-solarized-base01/40 px-3 py-2 text-sm font-medium dark:text-solarized-base1 hover:bg-black/[0.03] dark:hover:bg-solarized-base01/20 transition-colors disabled:opacity-50 disabled:pointer-events-none";

export const buttonDanger =
  "inline-flex items-center justify-center rounded-lg border border-red-500/40 dark:border-solarized-red/40 px-3 py-2 text-sm font-medium text-red-600 dark:text-solarized-red hover:bg-red-500/5 dark:hover:bg-solarized-red/10 transition-colors disabled:opacity-50 disabled:pointer-events-none";

export const inputClass =
  "rounded-lg border border-black/15 dark:border-solarized-base01/40 bg-transparent dark:text-solarized-base1 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:focus:ring-solarized-blue/40 focus:border-indigo-500/60 dark:focus:border-solarized-blue/60 transition-colors";

// <select>'s open dropdown popup is drawn by the OS on Windows, not the
// browser — Chromium there doesn't reliably apply color-scheme/dark: to it,
// which left option text unreadable (light text inherited from the page,
// against a popup that stayed OS white). Forcing the control itself to
// always render light sidesteps that platform limitation entirely.
export const selectClass =
  "rounded-lg border border-black/15 bg-white text-black px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500/60 transition-colors [color-scheme:light]";

export const tabsTrack = "inline-flex flex-wrap gap-1 rounded-lg bg-black/[0.04] dark:bg-solarized-base02 p-1";

export function tabItem(active: boolean) {
  return `rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
    active
      ? "bg-white dark:bg-solarized-base01/30 text-violet-600 dark:text-solarized-violet shadow-sm dark:shadow-none"
      : "text-black/60 dark:text-solarized-base0 hover:text-violet-600 dark:hover:text-solarized-violet"
  }`;
}
