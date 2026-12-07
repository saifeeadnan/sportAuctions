"use client";

import { useSearchParams } from "next/navigation";
import { formatCalendarDate } from "@/lib/dates";
import { Badge } from "@/components/ui/Badge";
import { CopyInviteLinkButton } from "@/components/admin/CopyInviteLinkButton";

type League = {
  id: string;
  name: string;
  type: string;
  logo?: { id: string } | null;
  startDate: Date | string | null;
  endDate: Date | string | null;
  maxTournaments: number | null;
  maxTeamsPerTournament: number | null;
  maxSponsorsPerTournament: number | null;
};

// Mirrors lib/services/league.service.ts's isLeagueReadOnly — duplicated
// rather than imported since that file pulls in the Prisma client, which
// can't be bundled into a "use client" component.
function isReadOnly(league: League): boolean {
  return league.endDate != null && new Date(league.endDate) < new Date();
}

export function ActiveLeagueBanner({
  leagues,
  fixedLeague,
}: {
  /** Site-ADMIN case: resolve which league is active from the sidebar's
   * `?league=` selection. Omit when passing `fixedLeague` instead. */
  leagues?: League[];
  /** LEAGUE_ADMIN case: their own league is fixed for the whole session, not
   * a URL selection, so it's passed straight through with no search-param
   * lookup at all. */
  fixedLeague?: League | null;
}) {
  const searchParams = useSearchParams();
  const selectedLeagueId = searchParams.get("league");
  const league =
    fixedLeague ?? (leagues && selectedLeagueId ? leagues.find((l) => l.id === selectedLeagueId) : null);

  return (
    <div className="mb-4 flex items-start gap-3">
      {league?.logo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/leagues/${league.id}/logo`}
          alt={`${league.name} logo`}
          className="h-16 w-16 rounded object-contain bg-white dark:bg-solarized-base01/30 border border-black/10 dark:border-solarized-base01/30 p-1 shrink-0"
        />
      )}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-medium">{league ? league.name : "All leagues"}</span>
          {league && isReadOnly(league) && <Badge variant="warning">Read-only</Badge>}
          {/* Visible to a League Admin too (their own fixedLeague), not just
           * a site Admin — registering for a league is something a League
           * Admin should be able to hand out on their own, without needing
           * a site Admin to look it up from /admin/leagues. */}
          {league && <CopyInviteLinkButton path={`/register?league=${league.id}`} label="Copy registration link" />}
        </div>
        {league && (
          <p className="text-xs text-black/60 dark:text-solarized-base0">
            Start: {league.startDate ? formatCalendarDate(league.startDate) : "—"} &middot; End:{" "}
            {league.endDate ? formatCalendarDate(league.endDate) : "—"} &middot; Max tournaments:{" "}
            {league.maxTournaments ?? "Unlimited"} &middot; Max teams/tournament:{" "}
            {league.maxTeamsPerTournament ?? "Unlimited"} &middot; Max sponsors/tournament:{" "}
            {league.maxSponsorsPerTournament ?? "Unlimited"}
          </p>
        )}
      </div>
    </div>
  );
}
