import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ConfirmedRosterTable } from "@/components/roster/ConfirmedRosterTable";
import { PlayerPoolPreview } from "@/components/roster/PlayerPoolPreview";
import { RosterCardLinkPanel } from "@/components/roster/RosterCardLinkPanel";
import { UploadTeamSponsorImageForm } from "@/components/admin/UploadTeamSponsorImageForm";
import { DeleteTeamSponsorImageButton } from "@/components/admin/DeleteTeamSponsorImageButton";
import { RenameTeamForm } from "@/components/admin/RenameTeamForm";
import { isAtOrOverCap } from "@/lib/auction/categoryCaps";
import { isLeagueReadOnly } from "@/lib/services/league.service";
import { card } from "@/lib/ui";
import { Badge } from "@/components/ui/Badge";

const ENTRY_STATUS_VARIANT: Record<string, "neutral" | "info" | "success" | "warning"> = {
  AUCTION_LIVE: "info",
  FINAL: "success",
  ALLOCATED_PRE_AUCTION: "warning",
  PRE_AUCTION_SUBMITTED: "warning",
};

const DRAFT_STATUSES = new Set(["PRE_AUCTION_DRAFTING", "PRE_AUCTION_SUBMITTED", "ALLOCATED_PRE_AUCTION"]);
const LIVE_STATUSES = new Set(["AUCTION_LIVE", "FINAL"]);

export default async function ManagerTeamDetailPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const session = await auth();

  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: {
      tournament: { include: { league: true } },
      sponsorImage: { select: { id: true } },
      entries: {
        include: {
          auction: true,
          playersWon: {
            include: { player: true, category: true },
            orderBy: { player: { name: "asc" } },
          },
        },
        orderBy: { auction: { createdAt: "desc" } },
      },
    },
  });
  if (!team || team.managerId !== session!.user.id) notFound();

  // A TeamAuctionEntry (team.entries above) only reflects a *confirmed*
  // pick — empty until pre-auction draft picks are resolved, and even then
  // it only ever shows picks this team actually won, never the rest of the
  // pool. That left a real gap: an auction can sit in PRE_AUCTION_OPEN or
  // PRE_AUCTION_LOCKED (pre-auction draft resolved, but bidding not started)
  // with this team's entry showing zero confirmed players and no way to see
  // who's even up for auction short of clicking through to the draft page.
  // Querying every non-live/non-completed auction's full pool directly —
  // covering both "no entry yet" (CREATED) and "entry exists but bidding
  // hasn't started" (PRE_AUCTION_OPEN/LOCKED) in one place — closes that
  // gap uniformly instead of only fixing the CREATED case.
  const previewAuctions = await prisma.auction.findMany({
    where: { tournamentId: team.tournamentId, status: { notIn: ["BIDDING", "COMPLETED"] } },
    include: {
      auctionPlayers: {
        include: { player: true, category: true, soldToEntry: { include: { team: true } } },
        orderBy: { player: { name: "asc" } },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  const entryByAuctionId = new Map(team.entries.map((e) => [e.auctionId, e]));
  const liveOrDoneEntries = team.entries.filter(
    (e) => e.auction.status === "BIDDING" || e.auction.status === "COMPLETED"
  );
  const canRename =
    !team.entries.some((e) => e.auction.status === "COMPLETED") &&
    !isLeagueReadOnly(team.tournament.league);
  // Each auction is a collapsible section. With several on the page they all
  // start closed; a lone auction has nothing to declutter, so it opens.
  const openByDefault = previewAuctions.length + liveOrDoneEntries.length === 1;
  // A team belongs to one tournament, so every auction on this page shares
  // this League / Tournament prefix.
  const hierarchy = `${team.tournament.league.name} / ${team.tournament.name}`;

  return (
    <div className="flex flex-col gap-6">
      {/* Logo on the left; the name, path and logo controls stacked beside it. */}
      <div className="flex items-start gap-4">
        {team.sponsorImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/teams/${team.id}/sponsor-image`}
            alt={`${team.name} sponsor`}
            className="h-32 w-32 rounded object-contain bg-white dark:bg-solarized-base01/30 border border-black/10 dark:border-solarized-base01/30 p-1 shrink-0"
          />
        )}
        <div className="min-w-0 flex-1 flex flex-col gap-3">
          <div>
            <div className="flex items-center flex-wrap gap-x-3 gap-y-1 mb-1">
              <h1 className="text-xl font-semibold">{team.name}</h1>
              {canRename && <RenameTeamForm teamId={team.id} name={team.name} />}
            </div>
            <p className="text-sm text-black/60 dark:text-solarized-base0">{hierarchy}</p>
          </div>
          <details className="w-full max-w-sm">
            <summary className="cursor-pointer select-none text-sm font-medium">Sponsor logo</summary>
            <div className="mt-2 flex items-center flex-wrap gap-x-3 gap-y-2 rounded-lg border border-black/[0.08] dark:border-solarized-base01/30 p-2">
              <UploadTeamSponsorImageForm teamId={team.id} compact />
              {team.sponsorImage && <DeleteTeamSponsorImageButton teamId={team.id} />}
            </div>
          </details>
        </div>
      </div>

      {previewAuctions.map((auction) => {
        const entry = entryByAuctionId.get(auction.id);
        return (
          <details key={auction.id} open={openByDefault}>
            <summary className={`${card} cursor-pointer select-none px-4 py-3`}>
              <span className="text-sm text-black/50 dark:text-solarized-base01">{hierarchy} / </span>
              <span className="text-lg font-medium">{auction.name}</span>
              <span className="ml-2 align-middle">
                <Badge variant={entry?.status === "ALLOCATED_PRE_AUCTION" ? "warning" : "neutral"}>
                  {auction.status === "CREATED" ? "Not yet opened" : auction.status}
                </Badge>
              </span>
            </summary>
            <div className="pt-3">
              <p className="text-sm text-black/60 dark:text-solarized-base0 mb-3">
                Preview of the player pool — bidding hasn&apos;t started, so nothing here is final yet.
              </p>
              <PlayerPoolPreview
                players={auction.auctionPlayers.map((ap) => ({
                  id: ap.id,
                  playerName: ap.player.name,
                  photoUrl: ap.player.photoUrl,
                  categoryName: ap.category.name,
                  assignedTeamName: ap.soldToEntry?.team.name ?? null,
                }))}
              />
              {entry && !auction.skipPreAuctionDraft && DRAFT_STATUSES.has(entry.status) && (
                <div className="mt-2">
                  <Link
                    href={`/manager/teams/${entry.id}/draft`}
                    className="text-sm underline underline-offset-2"
                  >
                    {entry.status === "ALLOCATED_PRE_AUCTION" ? "View draft results" : "Submit draft"}
                  </Link>
                </div>
              )}
            </div>
          </details>
        );
      })}

      {liveOrDoneEntries.length === 0 ? (
        previewAuctions.length === 0 && (
          <p className="text-black/60 dark:text-solarized-base0">
            This team hasn&apos;t participated in an auction yet.
          </p>
        )
      ) : (
        liveOrDoneEntries.map((entry) => {
          // Advisory only — never affects any action on this page, just
          // shows the team's current composition against any configured cap.
          const categoryCounts: Record<string, number> = {};
          const categoryCaps: Record<string, number | null> = {};
          for (const ap of entry.playersWon) {
            categoryCounts[ap.category.name] = (categoryCounts[ap.category.name] ?? 0) + 1;
            categoryCaps[ap.category.name] = ap.category.maxPerTeam;
          }
          return (
            <details key={entry.id} open={openByDefault}>
              <summary className={`${card} cursor-pointer select-none px-4 py-3`}>
                <span className="text-sm text-black/50 dark:text-solarized-base01">{hierarchy} / </span>
                <span className="text-lg font-medium">{entry.auction.name}</span>
                <span className="ml-2 align-middle">
                  <Badge variant={ENTRY_STATUS_VARIANT[entry.status] ?? "neutral"}>{entry.status}</Badge>
                </span>
              </summary>
              <div className="pt-3">
                <p className="text-sm text-black/60 dark:text-solarized-base0 mb-3">
                  Budget remaining: {String(entry.budgetRemaining)} &middot; Slots: {entry.slotsFilled}/
                  {entry.slotsTotal}
                </p>
                {Object.entries(categoryCaps).some(([, cap]) => cap != null) && (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {Object.entries(categoryCaps)
                      .filter(([, cap]) => cap != null)
                      .map(([categoryName, cap]) => {
                        const count = categoryCounts[categoryName] ?? 0;
                        const atCap = isAtOrOverCap(count, cap);
                        return (
                          <Badge key={categoryName} variant={atCap ? "warning" : "neutral"}>
                            {categoryName}: {count}/{cap}
                          </Badge>
                        );
                      })}
                  </div>
                )}
                <ConfirmedRosterTable
                  players={entry.playersWon.map((ap) => ({
                    id: ap.id,
                    playerName: ap.player.name,
                    photoUrl: ap.player.photoUrl,
                    categoryName: ap.category.name,
                    soldPrice: ap.soldPrice != null ? String(ap.soldPrice) : null,
                    soldVia: ap.soldVia,
                    isCaptain: ap.id === entry.captainAuctionPlayerId,
                  }))}
                />
                <div className="flex items-center gap-4 mt-2 flex-wrap">
                  {LIVE_STATUSES.has(entry.status) && (
                    <Link
                      href={`/manager/teams/${entry.id}/live`}
                      className="text-sm underline underline-offset-2"
                    >
                      View live
                    </Link>
                  )}
                  {entry.analyticsEnabled && (
                    <Link
                      href={`/manager/teams/${entry.id}/analytics`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm underline underline-offset-2"
                    >
                      Analytics dashboard
                    </Link>
                  )}
                  <a
                    href={`/api/auctions/${entry.auctionId}/teams/${entry.id}/roster-card`}
                    className="text-sm underline underline-offset-2"
                  >
                    Download roster card
                  </a>
                  {entry.auction.status === "COMPLETED" && (
                    <Link
                      href={`/manager/auctions/${entry.auctionId}/rosters`}
                      className="text-sm underline underline-offset-2"
                    >
                      View all team rosters
                    </Link>
                  )}
                  {entry.auction.status === "COMPLETED" && (
                    <RosterCardLinkPanel
                      auctionId={entry.auctionId}
                      entryId={entry.id}
                      initialToken={entry.rosterCardToken}
                    />
                  )}
                </div>
              </div>
            </details>
          );
        })
      )}

      <Link href="/manager" className="text-sm underline underline-offset-2">
        &larr; Back to tournaments
      </Link>
    </div>
  );
}
