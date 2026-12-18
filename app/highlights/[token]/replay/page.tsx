import { notFound } from "next/navigation";
import { getAuctionReplay } from "@/lib/services/auctionReplay.service";
import { PlayerCard } from "@/components/highlights/PlayerCard";
import { assignDistinctCategoryAccents } from "@/lib/categoryAccent";
import { displayFont } from "@/lib/fonts";

/**
 * A public replay of how an auction actually played out — same
 * unguessable-token access as the Highlights page (app/highlights/[token]),
 * no login, no session check (the token is the entire access control).
 * Deliberately generic: for any auction run live through this app's own
 * bidding, every sold player naturally has a full real Bid history, so
 * featuredSales covers most/all of them. unresolvedCount only ever shows up
 * for an auction whose real bid history is incomplete by design (e.g. a
 * backfilled historical event) — see auctionReplay.service.ts.
 */
export default async function AuctionReplayPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const replay = await getAuctionReplay(token);
  if (!replay) notFound();

  const accentByCategory = assignDistinctCategoryAccents(
    [...replay.featuredSales, ...replay.otherSales].map((s) => s.categoryName)
  );

  return (
    <div className="dark">
      <div className="min-h-screen bg-[#05060c] text-white relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 h-[560px] w-[560px] rounded-full bg-indigo-600/25 blur-[120px]"
        />

        <div className="relative mx-auto max-w-4xl px-4 py-12 flex flex-col gap-12">
          <div className="flex flex-col items-center text-center gap-3">
            <h1
              className={`${displayFont.className} text-5xl sm:text-6xl leading-none tracking-wide text-white drop-shadow-[0_2px_20px_rgba(99,102,241,0.35)]`}
            >
              Auction Replay
            </h1>
            <p className="text-sm text-white/50">{replay.tournamentName}</p>
          </div>

          {replay.featuredSales.length > 0 && (
            <section className="flex flex-col gap-4">
              <h2 className="text-xs font-semibold uppercase tracking-[0.25em] text-indigo-300/80 text-center">
                Biggest buys, bid by bid
              </h2>
              <div className="flex flex-col gap-3">
                {replay.featuredSales.map((sale) => (
                  <details
                    key={sale.playerName}
                    className="rounded-xl border border-white/10 bg-white/[0.03] overflow-hidden"
                  >
                    <summary className="cursor-pointer select-none list-none p-4 flex items-center gap-4">
                      <div className="w-16 shrink-0">
                        <PlayerCard
                          playerName={sale.playerName}
                          photoUrl={sale.photoUrl}
                          categoryName={sale.categoryName}
                          accent={accentByCategory.get(sale.categoryName)!}
                          compact
                          showPrice={false}
                        />
                      </div>
                      <div className="flex-1 flex flex-col gap-0.5">
                        <p className="font-semibold">{sale.playerName}</p>
                        <p className="text-xs text-white/50">Won by {sale.teamName}</p>
                        <p className="text-[11px] text-white/35">
                          {sale.bidsByTeam.map((t) => `${t.teamName} ${t.count} bid${t.count === 1 ? "" : "s"}`).join(" · ")}
                        </p>
                      </div>
                      <p className={`${displayFont.className} text-xl text-amber-300 tracking-wide`}>
                        {sale.price}
                      </p>
                    </summary>
                    <div className="px-4 pb-4 flex flex-col gap-3">
                      <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-white/60">
                        {sale.bids.map((bid, i) => (
                          <span key={i} className="whitespace-nowrap">
                            {bid.teamName} {bid.amount}
                            {i < sale.bids.length - 1 && <span className="text-white/25"> &rarr;</span>}
                          </span>
                        ))}
                      </div>
                      <TeamBudgetsAfter teams={sale.teamsBudgetAfter} />
                    </div>
                  </details>
                ))}
              </div>
            </section>
          )}

          {replay.otherSales.length > 0 && (
            <section className="flex flex-col gap-4">
              <h2 className="text-xs font-semibold uppercase tracking-[0.25em] text-indigo-300/80 text-center">
                All results
              </h2>
              <p className="text-center text-[11px] text-white/30 -mt-2">Tap a result to see every team&apos;s budget at that point</p>
              <div className="flex flex-col gap-1.5">
                {replay.otherSales.map((sale) => (
                  <details
                    key={sale.playerName}
                    className="rounded-lg border border-white/10 bg-white/[0.02] overflow-hidden"
                  >
                    <summary className="cursor-pointer select-none list-none px-3 py-2 flex items-center gap-3 text-sm">
                      <span
                        className={`inline-flex items-center rounded-full font-semibold uppercase tracking-wide shrink-0 px-1.5 py-0.5 text-[9px] ${accentByCategory.get(sale.categoryName)!.chipSoft}`}
                      >
                        {sale.categoryName}
                      </span>
                      <span className="flex-1 truncate">{sale.playerName}</span>
                      <span className="text-xs text-white/40 truncate">{sale.teamName}</span>
                      <span className={`${displayFont.className} text-amber-300 tracking-wide`}>{sale.price}</span>
                    </summary>
                    <div className="px-3 pb-3 pt-1">
                      <TeamBudgetsAfter teams={sale.teamsBudgetAfter} />
                    </div>
                  </details>
                ))}
              </div>
            </section>
          )}

          <p className="text-center text-[11px] text-white/30">
            {replay.soldCount} sold &middot; {replay.unsoldCount} unsold
            {replay.unresolvedCount > 0 &&
              ` · +${replay.unresolvedCount} more players in the pool with no confirmed result`}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Every team's reconstructed remaining budget right after one sale,
 * largest remaining first (already sorted by the service) — shared by both
 * the featured and the compact result rows above. */
function TeamBudgetsAfter({ teams }: { teams: { teamName: string; remaining: string }[] }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-[10px] uppercase tracking-wide text-white/30">Budgets after this sale</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-0.5">
        {teams.map((t) => (
          <div key={t.teamName} className="flex items-baseline justify-between gap-2 text-xs">
            <span className="text-white/60 truncate">{t.teamName}</span>
            <span className="text-white/85 tabular-nums">{t.remaining}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
