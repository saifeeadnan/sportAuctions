import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdminOrLeagueAdmin, assertInScope } from "@/lib/auth/guards";
import { isLeagueReadOnly } from "@/lib/services/league.service";
import { isCricketLeague } from "@/lib/leagueSport";
import { TeamStrengthSummary } from "@/components/manager/TeamStrengthSummary";
import { AssignTeamCaptainForm } from "@/components/admin/AssignTeamCaptainForm";
import { RosterCardLinkPanel } from "@/components/roster/RosterCardLinkPanel";
import { withLeagueParam } from "@/lib/adminNav";
import { card, buttonSecondary } from "@/lib/ui";
import { Badge } from "@/components/ui/Badge";

export default async function AuctionResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ league?: string }>;
}) {
  const { id } = await params;
  const { league: leagueParam } = await searchParams;
  const { leagueIds } = await requireAdminOrLeagueAdmin();

  const auction = await prisma.auction.findUnique({
    where: { id },
    include: {
      tournament: true,
      entries: {
        include: {
          team: { include: { sponsorImage: { select: { id: true } } } },
          playersWon: { include: { player: true, category: true }, orderBy: { player: { name: "asc" } } },
        },
        orderBy: { team: { name: "asc" } },
      },
      auctionPlayers: { where: { status: "UNSOLD" }, include: { player: true } },
    },
  });
  if (!auction) notFound();
  assertInScope(leagueIds, auction.tournament.leagueId);

  const league = await prisma.league.findUniqueOrThrow({
    where: { id: auction.tournament.leagueId },
    select: { endDate: true, type: true },
  });
  const readOnly = isLeagueReadOnly(league);
  const isCricket = isCricketLeague(league.type);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold mb-1">{auction.name} — results</h1>
          <p className="text-sm text-black/60 dark:text-solarized-base0">
            {auction.tournament.name} &middot; status: {auction.status}
          </p>
        </div>
        <div className="flex gap-2">
          <a href={`/api/auctions/${auction.id}/export.csv`} className={buttonSecondary}>
            Export CSV
          </a>
          <a href={`/api/auctions/${auction.id}/bid-history/export.csv`} className={buttonSecondary}>
            Export bid history
          </a>
        </div>
      </div>

      {auction.status === "COMPLETED" && readOnly && (
        <p className="text-sm text-black/40 dark:text-solarized-base01">
          This league is read-only — team captains can no longer be changed.
        </p>
      )}

      {auction.entries.map((entry) => {
        const totalSpent = entry.playersWon.reduce((sum, p) => sum + Number(p.soldPrice ?? 0), 0);
        return (
          <section key={entry.id}>
            {/* Logo spans two lines: the name with its actions, then the figures. */}
            <div className="flex items-center gap-3 mb-3">
              {entry.team.sponsorImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/teams/${entry.team.id}/sponsor-image`}
                  alt={`${entry.team.name} logo`}
                  className="h-14 w-14 shrink-0 rounded object-contain bg-white dark:bg-solarized-base01/30 border border-black/10 dark:border-solarized-base01/30 p-1.5"
                />
              ) : (
                <div className="h-14 w-14 shrink-0 rounded border border-dashed border-black/10 dark:border-solarized-base01/30 flex items-center justify-center text-[10px] text-black/30 dark:text-solarized-base01">
                  No logo
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center flex-wrap gap-x-4 gap-y-1">
                  <h2 className="text-lg font-medium">{entry.team.name}</h2>
                  {auction.status === "COMPLETED" && (
                    <div className="flex items-center flex-wrap gap-x-3 gap-y-1 sm:ml-auto">
                      {!readOnly && (
                        <AssignTeamCaptainForm
                          auctionId={auction.id}
                          teamAuctionEntryId={entry.id}
                          currentCaptainAuctionPlayerId={entry.captainAuctionPlayerId}
                          players={entry.playersWon.map((ap) => ({ id: ap.id, name: ap.player.name }))}
                        />
                      )}
                      {/* Not gated on readOnly (unlike captain assignment) — sharing a
                          past auction's final roster is fine for a closed league, same
                          as the highlights link. */}
                      <RosterCardLinkPanel
                        auctionId={auction.id}
                        entryId={entry.id}
                        initialToken={entry.rosterCardToken}
                      />
                    </div>
                  )}
                </div>
                <p className="text-sm text-black/60 dark:text-solarized-base0">
                  Budget left {String(entry.budgetRemaining)} &middot; Spent {totalSpent} on{" "}
                  {entry.playersWon.length} player(s) &middot; Slots {entry.slotsFilled}/{entry.slotsTotal}
                </p>
              </div>
            </div>
            {isCricket && (
              <div className="mb-3">
                <TeamStrengthSummary
                  players={entry.playersWon.map((ap) => ({
                    position: ap.player.position,
                    rating: ap.player.rating != null ? String(ap.player.rating) : null,
                    battingRating:
                      ap.player.battingRating != null ? String(ap.player.battingRating) : null,
                    bowlingRating:
                      ap.player.bowlingRating != null ? String(ap.player.bowlingRating) : null,
                    fieldingRating:
                      ap.player.fieldingRating != null ? String(ap.player.fieldingRating) : null,
                  }))}
                  squadSize={auction.tournament.squadSize}
                />
              </div>
            )}
            {entry.playersWon.length === 0 ? (
              <p className="text-sm text-black/60 dark:text-solarized-base0">No players won.</p>
            ) : (
              <div className={`${card} overflow-x-auto`}>
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="text-left border-b border-black/10 dark:border-solarized-base01/30">
                      <th className="py-2 pl-4 pr-4">Player</th>
                      <th className="py-2 pr-4">Category</th>
                      <th className="py-2 pr-4">Price</th>
                      <th className="py-2 pr-4">Via</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entry.playersWon.map((ap) => (
                      <tr key={ap.id} className="border-b border-black/5 dark:border-solarized-base01/20 last:border-0">
                        <td className="py-2 pl-4 pr-4">
                          <div className="flex items-center gap-2">
                            {ap.player.name}
                            {ap.id === entry.captainAuctionPlayerId && (
                              <Badge variant="warning">Captain</Badge>
                            )}
                          </div>
                        </td>
                        <td className="py-2 pr-4">{ap.category.name}</td>
                        <td className="py-2 pr-4">{String(ap.soldPrice)}</td>
                        <td className="py-2 pr-4">
                          <Badge variant={ap.soldVia === "LIVE_BID" ? "info" : "neutral"}>
                            {ap.soldVia === "PRE_AUCTION_DRAFT"
                              ? "Pre-auction draft"
                              : ap.soldVia === "ADMIN_ASSIGNED"
                                ? "Admin assigned"
                                : "Live bid"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}

      <section>
        <h2 className="text-lg font-medium mb-1">Unsold players ({auction.auctionPlayers.length})</h2>
        {auction.auctionPlayers.length === 0 ? (
          <p className="text-sm text-black/60 dark:text-solarized-base0">None.</p>
        ) : (
          <ul className="text-sm text-black/60 dark:text-solarized-base0">
            {auction.auctionPlayers.map((ap) => (
              <li key={ap.id}>{ap.player.name}</li>
            ))}
          </ul>
        )}
      </section>

      <Link
        href={withLeagueParam(`/admin/auctions/${auction.id}`, leagueParam)}
        className="text-sm underline underline-offset-2"
      >
        Back to auction
      </Link>
    </div>
  );
}
