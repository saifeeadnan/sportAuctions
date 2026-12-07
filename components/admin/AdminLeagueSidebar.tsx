"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { card } from "@/lib/ui";

type League = { id: string; name: string; type: string };

export function AdminLeagueSidebar({ leagues }: { leagues: League[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedLeagueId = searchParams.get("league");
  const isAnalyticsPage = pathname.startsWith("/admin/analytics");
  const isLeaguesManagementPage = pathname.startsWith("/admin/leagues");

  function hrefFor(leagueId: string) {
    // Selecting a league from /admin/leagues itself would be a no-op there
    // (that page isn't league-filtered) — land on Tournaments instead, same
    // as every other admin page's default landing spot for a league.
    const targetPath = pathname === "/admin/leagues" ? "/admin/tournaments" : pathname;
    const params = new URLSearchParams(searchParams.toString());
    params.set("league", leagueId);
    return `${targetPath}?${params.toString()}`;
  }

  const itemClass = (active: boolean) =>
    `block rounded-md px-3 py-1.5 text-sm transition-colors ${
      active
        ? "bg-indigo-500/10 text-indigo-700 dark:text-solarized-blue font-medium"
        : "text-black/70 dark:text-solarized-base0 hover:bg-black/[0.04] dark:hover:bg-solarized-base02"
    }`;

  // Folder-node labels only toggle expand/collapse (no navigation of their
  // own) — actual navigation happens on the leaf links nested underneath,
  // same convention a file-explorer tree uses.
  const nodeSummaryClass =
    "cursor-pointer select-none px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-black/50 dark:text-solarized-base01 hover:text-black dark:hover:text-solarized-base1";

  // Site-ADMIN-only — this sidebar only ever renders for a site Admin in the
  // first place (a League Admin never gets it), so no extra role gating is
  // needed for the Analytics node beyond that.
  const tree = (
    <div className="flex flex-col gap-1">
      <details open>
        <summary className={nodeSummaryClass}>All Leagues</summary>
        <div className="flex flex-col gap-0.5 mt-1 pl-2">
          {/* Links to the league management page, not a filter-clear
              shortcut — the individual league links below still set the
              `?league=` filter, but there's no dedicated "clear it" link
              anymore now that this slot points to /admin/leagues. */}
          <Link href="/admin/leagues" className={itemClass(isLeaguesManagementPage)}>
            All leagues
          </Link>
          {leagues.map((league) => (
            <Link
              key={league.id}
              href={hrefFor(league.id)}
              className={itemClass(selectedLeagueId === league.id)}
            >
              {league.name}
            </Link>
          ))}
        </div>
      </details>

      <details open>
        <summary className={nodeSummaryClass}>Analytics</summary>
        <div className="flex flex-col gap-0.5 mt-1 pl-2">
          <Link href="/admin/analytics" className={itemClass(isAnalyticsPage)}>
            Site analytics
          </Link>
        </div>
      </details>
    </div>
  );

  return (
    <>
      {/* Narrow screens: a collapsible dropdown instead of a permanent column,
          so it doesn't push the actual content far down the page. */}
      <details className={`${card} sm:hidden mb-4 p-3`}>
        <summary className="cursor-pointer select-none px-1 py-1 text-sm font-medium">
          Menu
        </summary>
        <div className="mt-2">{tree}</div>
      </details>

      <nav className={`${card} hidden sm:block w-56 shrink-0 self-start p-3`}>{tree}</nav>
    </>
  );
}
