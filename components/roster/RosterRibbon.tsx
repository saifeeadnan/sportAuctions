import { card } from "@/lib/ui";
import { Badge } from "@/components/ui/Badge";

export type RosterRibbonPlayer = {
  id: string;
  playerName: string;
  photoUrl: string | null;
  position: string | null;
  soldPrice: string | null;
  points?: string | null;
  isCaptain?: boolean;
};

export function RosterRibbon({
  players,
  grid = false,
  highlightId,
}: {
  players: RosterRibbonPlayer[];
  /** Wrap into a 4-per-row grid instead of a single horizontally-scrolling strip. */
  grid?: boolean;
  /** Player id to visually call out (e.g. "you" on a fantasy team). */
  highlightId?: string | null;
}) {
  if (players.length === 0) {
    return <p className="text-sm text-black/60 dark:text-solarized-base0">No players confirmed yet.</p>;
  }

  return (
    <div className={grid ? "grid grid-cols-2 sm:grid-cols-4 gap-3" : "flex gap-3 overflow-x-auto pb-1"}>
      {players.map((p) => {
        const isHighlighted = p.id === highlightId;
        return (
          <div
            key={p.id}
            className={`${card} overflow-hidden ${grid ? "w-full" : "w-[132px] shrink-0"} ${
              isHighlighted ? "ring-2 ring-indigo-500" : ""
            }`}
          >
            <div className="w-full aspect-[3/4] bg-black/5 dark:bg-solarized-base01/15 flex items-center justify-center overflow-hidden">
              {p.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={p.photoUrl}
                  alt={p.playerName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xs text-black/40 dark:text-solarized-base01">No photo</span>
              )}
            </div>
            <div className="p-2 flex flex-col gap-1">
              <p className="text-sm font-medium truncate" title={p.playerName}>
                {p.playerName}
              </p>
              <div className="flex items-center gap-1 flex-wrap">
                {p.position && <Badge variant="neutral">{p.position}</Badge>}
                {isHighlighted && <Badge variant="info">You</Badge>}
                {p.isCaptain && <Badge variant="warning">Captain</Badge>}
              </div>
              <p className="text-sm text-black/70 dark:text-solarized-base0">{p.soldPrice ?? "—"}</p>
              {p.points != null && (
                <p className="text-xs text-indigo-600 dark:text-solarized-blue font-medium">
                  {p.points} pts
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
