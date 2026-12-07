import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdminOrLeagueAdmin, assertInScope } from "@/lib/auth/guards";
import { isLeagueReadOnly } from "@/lib/services/league.service";
import { ConfirmedRosterTable } from "@/components/roster/ConfirmedRosterTable";
import { UploadTeamSponsorImageForm } from "@/components/admin/UploadTeamSponsorImageForm";
import { DeleteTeamSponsorImageButton } from "@/components/admin/DeleteTeamSponsorImageButton";
import { RenameTeamForm } from "@/components/admin/RenameTeamForm";
import { withLeagueParam } from "@/lib/adminNav";
import { card } from "@/lib/ui";

export default async function TournamentTeamRosterPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; teamId: string }>;
  searchParams: Promise<{ league?: string }>;
}) {
  const { id, teamId } = await params;
  const { league: leagueParam } = await searchParams;
  const { leagueIds } = await requireAdminOrLeagueAdmin();

  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: {
      tournament: { include: { league: true } },
      manager: true,
      sponsorImage: { select: { id: true } },
      entries: {
        include: {
          auction: true,
          playersWon: { include: { player: true, category: true }, orderBy: { player: { name: "asc" } } },
        },
        orderBy: { auction: { createdAt: "desc" } },
      },
    },
  });
  if (!team || team.tournamentId !== id) notFound();
  assertInScope(leagueIds, team.tournament.leagueId);

  // A team's identity (its name) is locked in only once an auction it
  // played in has actually concluded — renaming after results are final
  // would be confusing on every roster card, results page, and audit entry
  // that already references it. Renaming is still fine while an auction is
  // merely in progress, since every display reads the name live.
  const canRename =
    !team.entries.some((e) => e.auction.status === "COMPLETED") &&
    !isLeagueReadOnly(team.tournament.league);

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 flex flex-col gap-6">
      <div>
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <h1 className="text-xl font-semibold">{team.name}</h1>
          {canRename && <RenameTeamForm teamId={team.id} name={team.name} />}
        </div>
        <p className="text-sm text-black/60 dark:text-solarized-base0">
          {team.tournament.name} &middot;{" "}
          {team.manager ? `Manager: ${team.manager.name}` : "No manager assigned"}
        </p>
      </div>

      <section>
        <h2 className="text-lg font-medium mb-3">Sponsor picture</h2>
        <div className={`${card} px-4 py-3 flex items-center justify-between gap-4 flex-wrap mb-3`}>
          {team.sponsorImage ? (
            <>
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/teams/${team.id}/sponsor-image`}
                  alt={`${team.name} sponsor`}
                  className="h-32 w-32 rounded object-contain bg-white dark:bg-solarized-base01/30 border border-black/10 dark:border-solarized-base01/30 p-1"
                />
              </div>
              <DeleteTeamSponsorImageButton teamId={team.id} />
            </>
          ) : (
            <p className="text-sm text-black/60 dark:text-solarized-base0">
              No sponsor picture uploaded yet.
            </p>
          )}
        </div>
        <details className={card}>
          <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">
            {team.sponsorImage ? "Replace sponsor picture" : "Upload sponsor picture"}
          </summary>
          <div className="px-4 pb-4">
            <UploadTeamSponsorImageForm teamId={team.id} />
          </div>
        </details>
      </section>

      {team.entries.length === 0 ? (
        <p className="text-black/60 dark:text-solarized-base0">
          This team hasn&apos;t participated in an auction yet.
        </p>
      ) : (
        team.entries.map((entry) => (
          <section key={entry.id}>
            <h2 className="text-lg font-medium mb-1">{entry.auction.name}</h2>
            <p className="text-sm text-black/60 dark:text-solarized-base0 mb-3">
              Status: {entry.status} &middot; Budget remaining: {String(entry.budgetRemaining)}{" "}
              &middot; Slots: {entry.slotsFilled}/{entry.slotsTotal}
            </p>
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
            <Link
              href={withLeagueParam(`/admin/auctions/${entry.auctionId}/teams/${entry.id}`, leagueParam)}
              className="text-sm underline underline-offset-2 mt-2 inline-block"
            >
              View full details for this auction
            </Link>
          </section>
        ))
      )}

      <Link
        href={withLeagueParam(`/admin/tournaments/${id}`, leagueParam)}
        className="text-sm underline underline-offset-2"
      >
        Back to tournament
      </Link>
    </div>
  );
}
