import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdminOrLeagueAdmin, assertInScope } from "@/lib/auth/guards";
import { isLeagueReadOnly } from "@/lib/services/league.service";
import { createPlayerAction } from "@/lib/actions/roster.actions";
import { getSeedingSummary } from "@/lib/services/playerSeeding.service";
import { ActionResultForm } from "@/components/ui/ActionResultForm";
import { PlayerFormFields } from "@/components/roster/PlayerFormFields";
import { DeletePlayerButton } from "@/components/admin/DeletePlayerButton";
import { RenameRosterForm } from "@/components/admin/RenameRosterForm";
import { EditSeedingWindowForm } from "@/components/admin/EditSeedingWindowForm";
import { withLeagueParam } from "@/lib/adminNav";
import { formatDateTime, toDateInputValue } from "@/lib/dates";
import { card, buttonPrimary } from "@/lib/ui";
import { Badge } from "@/components/ui/Badge";

const SORT_FIELDS = ["name", "position", "category", "rating", "seed"] as const;
type SortField = (typeof SORT_FIELDS)[number];
type SortDir = "asc" | "desc";

const SORT_FIELD_TO_COLUMN: Record<SortField, string> = {
  name: "name",
  position: "position",
  category: "defaultCategory",
  rating: "rating",
  seed: "seed",
};

function resolveSortField(value?: string): SortField {
  return SORT_FIELDS.includes(value as SortField) ? (value as SortField) : "name";
}

function resolveSortDir(value?: string): SortDir {
  return value === "desc" ? "desc" : "asc";
}

function sortHref(
  field: SortField,
  activeField: SortField,
  activeDir: SortDir,
  leagueParam: string | undefined
): string {
  const nextDir: SortDir = activeField === field && activeDir === "asc" ? "desc" : "asc";
  return withLeagueParam(`?sort=${field}&dir=${nextDir}`, leagueParam);
}

export default async function RosterDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sort?: string; dir?: string; league?: string }>;
}) {
  const { id } = await params;
  const { sort, dir, league: leagueParam } = await searchParams;
  const sortField = resolveSortField(sort);
  const sortDir = resolveSortDir(dir);
  const { leagueIds } = await requireAdminOrLeagueAdmin();

  const orderByValue =
    sortField === "name" ? sortDir : { sort: sortDir, nulls: "last" as const };

  const roster = await prisma.playerRoster.findUnique({
    where: { id },
    include: {
      players: {
        orderBy: { [SORT_FIELD_TO_COLUMN[sortField]]: orderByValue },
      },
    },
  });

  if (!roster) notFound();
  assertInScope(leagueIds, roster.leagueId);

  const rosterLeague = await prisma.league.findUniqueOrThrow({
    where: { id: roster.leagueId },
    select: { endDate: true },
  });
  const readOnly = isLeagueReadOnly(rosterLeague);
  const seeding = await getSeedingSummary(roster.id);

  const columns: { field: SortField; label: string }[] = [
    { field: "name", label: "Name" },
    { field: "position", label: "Position" },
    { field: "category", label: "Category" },
    { field: "rating", label: "Rating" },
    { field: "seed", label: "Seed" },
  ];

  return (
    <div>
      <h1 className="text-xl font-semibold mb-1">{roster.name}</h1>
      <p className="text-sm text-black/60 dark:text-solarized-base0">
        {roster.players.length} players
      </p>
      <div className="flex items-center gap-4 flex-wrap mb-5">
        <RenameRosterForm rosterId={roster.id} name={roster.name} />
        <a
          href={`/api/rosters/${roster.id}/export.csv`}
          className="text-xs font-medium text-indigo-600 dark:text-solarized-blue hover:underline underline-offset-2"
        >
          Export CSV
        </a>
        <a
          href={`/api/rosters/${roster.id}/export.xlsx`}
          className="text-xs font-medium text-indigo-600 dark:text-solarized-blue hover:underline underline-offset-2"
        >
          Export XLSX
        </a>
      </div>

      <div className={`${card} mb-6 px-4 py-3 flex flex-col gap-2`}>
        <h2 className="text-sm font-medium">Peer seeding</h2>
        {seeding.status === "not-started" && (
          <p className="text-sm text-black/60 dark:text-solarized-base0">
            Not started — roster members haven&apos;t been asked to rate each other yet.
          </p>
        )}
        {seeding.status === "scheduled" && seeding.window && (
          <p className="text-sm text-black/60 dark:text-solarized-base0">
            Opens <span className="font-medium">{formatDateTime(seeding.window.opensAt)}</span> · closes{" "}
            {formatDateTime(seeding.window.closesAt)}
          </p>
        )}
        {seeding.status === "open" && seeding.window && (
          <p className="text-sm text-black/60 dark:text-solarized-base0">
            <Badge variant="warning">Open</Badge> until{" "}
            <span className="font-medium">{formatDateTime(seeding.window.closesAt)}</span> ·{" "}
            {seeding.participation.submitted}/{seeding.participation.eligible} members have rated
          </p>
        )}
        {seeding.status === "closed" && seeding.window && (
          <p className="text-sm text-black/60 dark:text-solarized-base0">
            <Badge variant="info">Closed</Badge> {formatDateTime(seeding.window.closesAt)} — ready to finalize ·{" "}
            {seeding.participation.submitted}/{seeding.participation.eligible} members rated
          </p>
        )}
        {seeding.status === "finalized" && seeding.window && (
          <p className="text-sm text-black/60 dark:text-solarized-base0">
            <Badge variant="success">Finalized</Badge>
          </p>
        )}
        <div className="flex items-center gap-3 flex-wrap">
          <EditSeedingWindowForm
            rosterId={roster.id}
            hasWindow={seeding.window != null}
            opensAt={seeding.window ? toDateInputValue(seeding.window.opensAt) : null}
            closesAt={seeding.window ? toDateInputValue(seeding.window.closesAt) : null}
            maxSeed={seeding.window?.maxSeed ?? 10}
            disabled={seeding.status === "finalized"}
          />
          {(seeding.status === "closed" || seeding.status === "finalized") && (
            <Link
              href={withLeagueParam(`/admin/rosters/${roster.id}/seeding`, leagueParam)}
              className="text-xs font-medium text-indigo-600 dark:text-solarized-blue hover:underline underline-offset-2"
            >
              Review &amp; finalize seeding
            </Link>
          )}
        </div>
      </div>

      {readOnly ? (
        <div className={`${card} mb-6 px-4 py-3 text-sm text-black/60 dark:text-solarized-base0`}>
          Add player — this league is read-only.
        </div>
      ) : (
        <details className={`${card} mb-6`}>
          <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">
            Add player
          </summary>
          <ActionResultForm
            action={createPlayerAction.bind(null, roster.id)}
            className="flex flex-col gap-3 max-w-xl px-4 pb-4"
          >
            <PlayerFormFields />
            <button type="submit" className={`${buttonPrimary} mt-2 self-start`}>
              Add player
            </button>
          </ActionResultForm>
        </details>
      )}

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-left border-b border-black/10 dark:border-solarized-base01/30">
              <th className="py-2 pl-4 pr-4">#</th>
              {columns.map((col) => (
                <th key={col.field} className="py-2 pr-4">
                  <Link
                    href={sortHref(col.field, sortField, sortDir, leagueParam)}
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    {col.label}
                    {sortField === col.field && (
                      <span className="text-black/50 dark:text-solarized-base01">
                        {sortDir === "asc" ? "▲" : "▼"}
                      </span>
                    )}
                  </Link>
                </th>
              ))}
              <th className="py-2 pr-4"></th>
            </tr>
          </thead>
          <tbody>
            {roster.players.map((player, index) => (
              <tr key={player.id} className="border-b border-black/5 dark:border-solarized-base01/20 last:border-0">
                <td className="py-2 pl-4 pr-4 text-black/50 dark:text-solarized-base01">{index + 1}</td>
                <td className="py-2 pr-4">
                  <div className="flex items-center gap-2">
                    {player.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={player.photoUrl}
                        alt={player.name}
                        className="h-7 w-7 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <span className="h-7 w-7 rounded-full bg-black/5 dark:bg-solarized-base01/30 shrink-0" />
                    )}
                    {player.name}
                  </div>
                </td>
                <td className="py-2 pr-4">{player.position ?? "—"}</td>
                <td className="py-2 pr-4">{player.defaultCategory ?? "—"}</td>
                <td className="py-2 pr-4">
                  {player.rating != null ? String(player.rating) : "—"}
                </td>
                <td className="py-2 pr-4">{player.seed ?? "—"}</td>
                <td className="py-2 pr-4">
                  <div className="flex items-center justify-end gap-3">
                    <Link
                      href={withLeagueParam(`/admin/rosters/${roster.id}/players/${player.id}/edit`, leagueParam)}
                      className="text-xs underline underline-offset-2"
                    >
                      Edit
                    </Link>
                    <DeletePlayerButton
                      rosterId={roster.id}
                      playerId={player.id}
                      playerName={player.name}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
