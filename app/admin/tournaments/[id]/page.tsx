import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdminOrLeagueAdmin, assertInScope } from "@/lib/auth/guards";
import { isLeagueReadOnly } from "@/lib/services/league.service";
import { getRulesDocumentMeta } from "@/lib/services/tournamentDocument.service";
import { listTournamentSponsors, listKnownSponsors } from "@/lib/services/tournamentSponsor.service";
import { DeleteAuctionButton } from "@/components/admin/DeleteAuctionButton";
import { CloneAuctionButton } from "@/components/admin/CloneAuctionButton";
import { UploadRulesDocumentForm } from "@/components/admin/UploadRulesDocumentForm";
import { DeleteRulesDocumentButton } from "@/components/admin/DeleteRulesDocumentButton";
import { AddTeamForm } from "@/components/admin/AddTeamForm";
import { AttachRosterForm } from "@/components/admin/AttachRosterForm";
import { DeleteTeamButton } from "@/components/admin/DeleteTeamButton";
import { AddTournamentSponsorForm } from "@/components/admin/AddTournamentSponsorForm";
import { DeleteTournamentSponsorButton } from "@/components/admin/DeleteTournamentSponsorButton";
import { EditTournamentDatesForm } from "@/components/admin/EditTournamentDatesForm";
import { SponsorLink } from "@/components/tournament/SponsorLink";
import { toDateInputValue, formatCalendarDate } from "@/lib/dates";
import { withLeagueParam } from "@/lib/adminNav";
import { card, cardInteractive } from "@/lib/ui";
import { Badge } from "@/components/ui/Badge";
import { SPONSOR_TIER_LABELS, type SponsorTier } from "@/lib/sponsorTiers";

const AUCTION_STATUS_VARIANT: Record<string, "neutral" | "info" | "success" | "warning"> = {
  BIDDING: "info",
  COMPLETED: "success",
  PRE_AUCTION_OPEN: "warning",
  PRE_AUCTION_LOCKED: "warning",
};

const SPONSOR_TIER_BADGE_VARIANT: Record<SponsorTier, "success" | "info" | "neutral"> = {
  TITLE: "success",
  MARQUEE: "info",
  COMMUNITY: "neutral",
};

export default async function TournamentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ league?: string }>;
}) {
  const { id } = await params;
  const { league: leagueParam } = await searchParams;
  const { leagueIds } = await requireAdminOrLeagueAdmin();

  const tournament = await prisma.tournament.findUnique({
    where: { id },
    include: {
      roster: true,
      teams: {
        include: {
          manager: true,
          sponsorImage: { select: { id: true } },
          _count: { select: { entries: true } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!tournament) notFound();
  assertInScope(leagueIds, tournament.leagueId);

  // Filtered by the tournament's own league (not the caller's) — a site ADMIN
  // editing one specific tournament should only see that league's managers.
  const [managerMemberships, auctions, rulesDocument, sponsors, knownSponsors, leagueRosters, league] = await Promise.all([
    prisma.leagueMembership.findMany({
      where: { role: "TEAM_MANAGER", leagueId: tournament.leagueId },
      select: { user: { select: { id: true, name: true, loginId: true } } },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.auction.findMany({ where: { tournamentId: id }, orderBy: { createdAt: "desc" } }),
    getRulesDocumentMeta(id),
    listTournamentSponsors(id),
    listKnownSponsors(id, leagueIds),
    tournament.rosterId
      ? Promise.resolve([])
      : prisma.playerRoster.findMany({
          where: { leagueId: tournament.leagueId },
          orderBy: { name: "asc" },
        }),
    prisma.league.findUniqueOrThrow({ where: { id: tournament.leagueId }, select: { endDate: true } }),
  ]);
  const managers = managerMemberships.map((m) => m.user);

  const canAddTeam = tournament.teams.length < tournament.numTeams;
  const readOnly = isLeagueReadOnly(league);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold mb-1">{tournament.name}</h1>
        <p className="text-sm text-black/60 dark:text-solarized-base0">
          Roster: {tournament.roster?.name ?? "Not attached yet"} &middot; {tournament.teams.length}/
          {tournament.numTeams} teams &middot; squad size {tournament.squadSize} &middot;{" "}
          {formatCalendarDate(tournament.startDate)} – {formatCalendarDate(tournament.endDate)}
        </p>
        <EditTournamentDatesForm
          tournamentId={tournament.id}
          startDate={toDateInputValue(tournament.startDate)}
          endDate={toDateInputValue(tournament.endDate)}
        />
      </div>

      <details className={card}>
        <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">
          Actions
        </summary>
        <div className="divide-y divide-black/5 dark:divide-white/5 border-t border-black/5 dark:border-solarized-base01/20">
          <details>
            <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">
              {rulesDocument ? "Replace rules document" : "Upload rules document"}
            </summary>
            <div className="px-4 pb-4 flex flex-col gap-3">
              {rulesDocument && (
                <div className="text-sm flex items-center justify-between gap-3 flex-wrap">
                  <a
                    href={`/tournaments/${tournament.id}/rules`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2"
                  >
                    {rulesDocument.fileName}
                  </a>
                  <DeleteRulesDocumentButton tournamentId={tournament.id} />
                </div>
              )}
              <UploadRulesDocumentForm tournamentId={tournament.id} />
            </div>
          </details>

          {readOnly ? (
            <div className="px-4 py-3 text-sm text-black/40 dark:text-solarized-base01">
              Add team — league is read-only
            </div>
          ) : canAddTeam ? (
            <details>
              <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">
                Add team
              </summary>
              <AddTeamForm tournamentId={tournament.id} managers={managers} />
            </details>
          ) : (
            <div className="px-4 py-3 text-sm text-black/60 dark:text-solarized-base0">
              Maximum number of teams reached.
            </div>
          )}

          {readOnly ? (
            <div className="px-4 py-3 text-sm text-black/40 dark:text-solarized-base01">
              Add sponsor — league is read-only
            </div>
          ) : (
            <details>
              <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">
                Add sponsor
              </summary>
              <AddTournamentSponsorForm tournamentId={tournament.id} knownSponsors={knownSponsors} />
            </details>
          )}

          {!tournament.rosterId && (
            <details>
              <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">
                Attach roster
              </summary>
              <AttachRosterForm tournamentId={tournament.id} rosters={leagueRosters} />
            </details>
          )}

          {readOnly ? (
            <div className="px-4 py-3 text-sm text-black/40 dark:text-solarized-base01">
              New auction — league is read-only
            </div>
          ) : tournament.rosterId ? (
            <Link
              href={withLeagueParam(`/admin/tournaments/${tournament.id}/auctions/new`, leagueParam)}
              className="block px-4 py-3 text-sm font-medium hover:bg-black/[0.02] dark:hover:bg-solarized-base02 transition-colors"
            >
              New auction
            </Link>
          ) : (
            <div className="px-4 py-3 text-sm text-black/60 dark:text-solarized-base0">
              Attach a roster before creating an auction.
            </div>
          )}
        </div>
      </details>

      <details className={card}>
        <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">
          Sponsors ({sponsors.length})
        </summary>
        <div className="px-4 pb-4">
          {sponsors.length === 0 ? (
            <p className="text-sm text-black/60 dark:text-solarized-base0">No sponsors added yet.</p>
          ) : (
            <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {sponsors.map((sponsor) => (
                <li
                  key={sponsor.id}
                  className={`${cardInteractive} relative flex flex-col items-center gap-2 p-3`}
                >
                  <div className="absolute top-2 right-2">
                    <DeleteTournamentSponsorButton sponsorId={sponsor.id} sponsorName={sponsor.name} />
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={sponsor.logoUrl ?? `/api/tournament-sponsors/${sponsor.id}`}
                    alt={sponsor.name}
                    className="h-20 w-20 rounded object-contain bg-white dark:bg-solarized-base01/30 border border-black/10 dark:border-solarized-base01/30 p-2"
                  />
                  <Badge variant={SPONSOR_TIER_BADGE_VARIANT[sponsor.tier]}>
                    {SPONSOR_TIER_LABELS[sponsor.tier]}
                  </Badge>
                  {sponsor.websiteUrl ? (
                    <SponsorLink
                      sponsorId={sponsor.id}
                      websiteUrl={sponsor.websiteUrl}
                      className="text-sm font-medium underline underline-offset-2 text-center"
                    >
                      {sponsor.name}
                    </SponsorLink>
                  ) : (
                    <span className="text-sm font-medium text-center">{sponsor.name}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>

      <section>
        <h2 className="text-lg font-medium mb-3">Teams</h2>
        {tournament.teams.length === 0 ? (
          <p className="text-black/60 dark:text-solarized-base0 mb-4">No teams yet.</p>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            {tournament.teams.map((team) => (
              <li key={team.id} className={`${cardInteractive} relative flex flex-col items-center gap-1 p-3`}>
                <div className="absolute top-1.5 right-1.5">
                  <DeleteTeamButton
                    teamId={team.id}
                    teamName={team.name}
                    entryCount={team._count.entries}
                    readOnly={readOnly}
                    compact
                  />
                </div>
                <Link
                  href={withLeagueParam(`/admin/tournaments/${tournament.id}/teams/${team.id}`, leagueParam)}
                  className="flex flex-col items-center gap-1"
                >
                  {team.sponsorImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/teams/${team.id}/sponsor-image`}
                      alt={`${team.name} sponsor`}
                      className="h-14 w-14 rounded object-contain bg-white dark:bg-solarized-base01/30 border border-black/10 dark:border-solarized-base01/30 p-1.5"
                    />
                  ) : (
                    <div className="h-14 w-14 rounded border border-dashed border-black/10 dark:border-solarized-base01/30 flex items-center justify-center text-[10px] text-black/30 dark:text-solarized-base01">
                      No logo
                    </div>
                  )}
                  <span className="text-sm font-medium underline underline-offset-2 text-center">
                    {team.name}
                  </span>
                </Link>
                <span className="text-xs text-black/60 dark:text-solarized-base0 text-center">
                  {team.manager ? team.manager.name : "No manager assigned"}
                  {team.managerOccupiesSlot ? " (occupies a slot)" : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-lg font-medium mb-3">Auctions</h2>
        {auctions.length === 0 ? (
          <p className="text-black/60 dark:text-solarized-base0">No auctions yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {auctions.map((a) => (
              <li
                key={a.id}
                className={`${cardInteractive} flex items-center justify-between gap-4 px-4 py-3`}
              >
                <Link
                  href={withLeagueParam(`/admin/auctions/${a.id}`, leagueParam)}
                  className="flex-1 flex items-center justify-between hover:underline"
                >
                  <span>{a.name}</span>
                  <span className="mr-4">
                    <Badge variant={AUCTION_STATUS_VARIANT[a.status] ?? "neutral"}>{a.status}</Badge>
                  </span>
                </Link>
                <div className="flex items-start gap-4">
                  <CloneAuctionButton auctionId={a.id} auctionName={a.name} leagueParam={leagueParam} />
                  <DeleteAuctionButton auctionId={a.id} auctionName={a.name} status={a.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
