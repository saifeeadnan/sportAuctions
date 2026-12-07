import Link from "next/link";
import {
  FANTASY_SORT_LABELS,
  fantasySortHref,
  FANTASY_STANDINGS_PAGE_SIZE,
  type FantasySortDir,
  type FantasySortKey,
  type FantasyStanding,
} from "@/lib/fantasyStandingsSort";
import { DeleteFantasyTeamButton } from "@/components/admin/DeleteFantasyTeamButton";
import { TablePagination } from "@/components/admin/TablePagination";
import { RankMovement } from "@/components/fantasy/RankMovement";
import { Badge } from "@/components/ui/Badge";
import { withLeagueParam } from "@/lib/adminNav";
import { formatDateTime } from "@/lib/dates";
import { card } from "@/lib/ui";

type UploadInfo = { uploadedAt: Date; label: string | null };

/** A finalized team's roster, once picks can no longer change — just enough
 * to see who was picked and what it cost, no photos or position clutter. */
function RosterTable({
  picks,
  selfAuctionPlayerId,
}: {
  picks: FantasyStanding["team"]["picks"];
  selfAuctionPlayerId?: string;
}) {
  const hasPoints = picks.some((p) => p.auctionPlayer.points != null);
  const sortedPicks = [...picks].sort((a, b) => {
    const aPoints = a.auctionPlayer.points != null ? Number(a.auctionPlayer.points) : -Infinity;
    const bPoints = b.auctionPlayer.points != null ? Number(b.auctionPlayer.points) : -Infinity;
    return bPoints - aPoints;
  });

  return (
    <table className="w-full text-sm border-collapse">
      <thead>
        <tr className="text-left border-b border-black/10 dark:border-solarized-base01/30">
          <th className="py-2 pr-4">Player</th>
          <th className="py-2 pr-4 text-right">Price</th>
          {hasPoints && <th className="py-2 pr-2 text-right">Points</th>}
        </tr>
      </thead>
      <tbody>
        {sortedPicks.map((p) => (
          <tr key={p.auctionPlayerId} className="border-b border-black/5 dark:border-solarized-base01/20 last:border-0">
            <td className="py-2 pr-4">
              <span className="inline-flex items-center gap-2">
                {p.auctionPlayer.player.name}
                {p.auctionPlayerId === selfAuctionPlayerId && <Badge variant="info">You</Badge>}
              </span>
            </td>
            <td className="py-2 pr-4 text-right">{String(p.price)}</td>
            {hasPoints && (
              <td className="py-2 pr-2 text-right">
                {p.auctionPlayer.points != null ? String(p.auctionPlayer.points) : "—"}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Every fantasy team submitted for an auction, as a compact sortable list —
 * shared between the admin overview (with delete controls) and a viewer's/
 * manager's read-only standings view once the tournament has locked. Each
 * row expands to that team's drafted roster.
 */
export function FantasyStandingsList({
  auctionId,
  standings,
  hasPoints,
  sortKey,
  sortDir,
  page = 1,
  highlightUserId,
  showDeleteButton = false,
  leagueParam,
  latestUpload = null,
  previousUpload = null,
}: {
  auctionId: string;
  standings: FantasyStanding[];
  hasPoints: boolean;
  sortKey: FantasySortKey;
  sortDir: FantasySortDir;
  page?: number;
  /** Highlights this user's own row (e.g. a viewer looking at the full list). */
  highlightUserId?: string;
  showDeleteButton?: boolean;
  /** Admin-only sidebar league filter — undefined on the viewer's read-only
   * standings page, which has no such concept. */
  leagueParam?: string;
  /** The newest points upload (what the standings reflect) and the one before
   * it (what the ▲/▼ arrows compare against). Either may be null. */
  latestUpload?: UploadInfo | null;
  previousUpload?: UploadInfo | null;
}) {
  const pageStart = (page - 1) * FANTASY_STANDINGS_PAGE_SIZE;
  const pagedStandings = standings.slice(pageStart, pageStart + FANTASY_STANDINGS_PAGE_SIZE);
  const showMovement = hasPoints && previousUpload != null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-xs text-black/50 dark:text-solarized-base01">
          {hasPoints ? (
            <>
              Ranked by total points
              {latestUpload && (
                <>
                  {" "}
                  &middot; updated {formatDateTime(latestUpload.uploadedAt)}
                  {latestUpload.label && <> &mdash; {latestUpload.label}</>}
                </>
              )}
              {showMovement && <> &middot; arrows vs. {formatDateTime(previousUpload!.uploadedAt)}</>}.
            </>
          ) : (
            "Points haven't been uploaded yet — ranked by team strength in the meantime."
          )}
        </p>
        <div className="flex items-center gap-3 text-xs">
          <span className="text-black/50 dark:text-solarized-base01">Sort:</span>
          {(Object.keys(FANTASY_SORT_LABELS) as FantasySortKey[]).map((key) => (
            <Link
              key={key}
              href={withLeagueParam(fantasySortHref(key, sortKey, sortDir), leagueParam)}
              className={
                key === sortKey
                  ? "font-semibold underline underline-offset-2"
                  : "text-black/60 dark:text-solarized-base0 hover:underline underline-offset-2"
              }
            >
              {FANTASY_SORT_LABELS[key]}
              {key === sortKey && (sortDir === "asc" ? " ↑" : " ↓")}
            </Link>
          ))}
        </div>
      </div>

      <div className={card}>
        {pagedStandings.map(
          ({ team, totalSpend, totalPoints, selfAuctionPlayerId, rank, previousRank, rankDelta }, i) => {
          const isYou = team.userId === highlightUserId;
          return (
            <details
              key={team.id}
              className={i < pagedStandings.length - 1 ? "border-b border-black/[0.08] dark:border-solarized-base01/30" : ""}
            >
              <summary
                className={`cursor-pointer select-none px-4 py-2 text-sm font-medium flex items-center justify-between gap-3 flex-wrap ${
                  isYou ? "bg-indigo-50 dark:bg-solarized-blue/10" : ""
                }`}
              >
                <span className="flex items-center gap-2">
                  #{rank}
                  {showMovement && <RankMovement delta={rankDelta} isNew={previousRank == null} />}
                  &middot; {team.name || team.user.name}
                  {team.name && (
                    <span className="text-black/40 dark:text-solarized-base01 font-normal">
                      ({team.user.name})
                    </span>
                  )}
                  {isYou && <Badge variant="info">You</Badge>}
                </span>
                <span className="text-black/60 dark:text-solarized-base0 font-normal">
                  {hasPoints && (
                    <>
                      <span className="font-medium text-indigo-600 dark:text-solarized-blue">
                        {totalPoints} pts
                      </span>{" "}
                      &middot;{" "}
                    </>
                  )}
                  spent {totalSpend}
                </span>
              </summary>
              <div className="px-4 pb-4 flex flex-col gap-3">
                {showDeleteButton && (
                  <div className="flex items-center justify-end gap-3">
                    <DeleteFantasyTeamButton
                      auctionId={auctionId}
                      fantasyTeamId={team.id}
                      viewerName={team.user.name}
                    />
                  </div>
                )}
                <RosterTable picks={team.picks} selfAuctionPlayerId={selfAuctionPlayerId} />
              </div>
            </details>
          );
          }
        )}
      </div>

      <TablePagination
        page={page}
        pageSize={FANTASY_STANDINGS_PAGE_SIZE}
        total={standings.length}
        paramName="page"
        otherParams={{ sort: sortKey, dir: sortDir, league: leagueParam }}
      />
    </div>
  );
}
