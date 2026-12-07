import { Badge } from "@/components/ui/Badge";
import type { GuidanceSignal } from "@/lib/auction/guidance";

const SIGNAL_VARIANT: Record<GuidanceSignal, "success" | "info" | "warning" | "danger"> = {
  BID: "success",
  CONSIDER: "info",
  PASS: "warning",
  SPOILER: "danger",
};

const SIGNAL_LABEL: Record<GuidanceSignal, string> = {
  BID: "Bid",
  CONSIDER: "Consider",
  PASS: "Pass",
  SPOILER: "Spoiler bid",
};

export function BidGuidancePanel({
  signal,
  suggestedMaxBid,
  reason,
}: {
  signal: GuidanceSignal;
  suggestedMaxBid: number | null;
  reason: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-black/10 dark:border-solarized-base01/30 px-3 py-2">
      <div className="flex items-center gap-2">
        <Badge variant={SIGNAL_VARIANT[signal]}>{SIGNAL_LABEL[signal]}</Badge>
        {suggestedMaxBid != null && (
          <span className="text-sm font-medium">Suggested max: {suggestedMaxBid}</span>
        )}
      </div>
      <p
        className={`text-xs ${
          signal === "SPOILER"
            ? "text-red-600 dark:text-solarized-red"
            : "text-black/60 dark:text-solarized-base0"
        }`}
      >
        {reason}
      </p>
    </div>
  );
}
