type BadgeVariant = "neutral" | "info" | "warning" | "success" | "danger";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: "bg-black/5 dark:bg-solarized-base01/20 text-black/70 dark:text-solarized-base0",
  info: "bg-indigo-500/10 text-indigo-700 dark:text-solarized-blue",
  warning: "bg-amber-500/10 text-amber-700 dark:text-solarized-yellow",
  success: "bg-emerald-500/10 text-emerald-700 dark:text-solarized-green",
  danger: "bg-red-500/10 text-red-700 dark:text-solarized-red",
};

export function Badge({
  children,
  variant = "neutral",
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${VARIANT_CLASSES[variant]}`}
    >
      {children}
    </span>
  );
}
