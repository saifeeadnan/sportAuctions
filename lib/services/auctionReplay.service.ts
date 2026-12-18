import { prisma } from "@/lib/prisma";

export type ReplaySaleEntry = {
  playerName: string;
  photoUrl: string | null;
  categoryName: string;
  teamName: string;
  price: string;
  /** Real ordered bids for this player, earliest first — empty for a sale
   * with 0 or 1 real bids (nothing worth replaying). Never backfilled or
   * guessed: only ever as complete as this auction's actual Bid rows. */
  bids: { teamName: string; amount: string }[];
  /** Every team that placed a real bid on this player (not just the
   * eventual winner), with how many — sorted by count descending. Empty
   * whenever bids is empty. */
  bidsByTeam: { teamName: string; count: number }[];
  /** Every team's reconstructed remaining budget immediately after this
   * sale, sorted by remaining budget descending. Reconstructed by walking
   * backward from each team's current (final) budgetRemaining and adding
   * back every later sale of theirs — exact regardless of how that final
   * value was reached (a one-time manager-slot-price deduction at auction
   * setup, or a one-off manual correction like this project's own IPL2027
   * mock-auction setup script makes), since it only ever depends on sale
   * prices recorded after the point in question, never on assuming a flat
   * starting budget. A team with no recorded sale at all yet as of this
   * point in the sequence shows its own true pre-first-sale starting
   * figure (the same reconstruction, extended one step further back); only
   * a team that never won a single player for the whole auction falls back
   * to the auction's flat starting teamBudget, since there's no sale of
   * theirs to reconstruct from at all. */
  teamsBudgetAfter: { teamName: string; remaining: string }[];
};

export type AuctionReplayData = {
  auctionName: string;
  tournamentName: string;
  completedAt: Date;
  soldCount: number;
  unsoldCount: number;
  /** Players still AVAILABLE/IN_PRE_AUCTION_POOL/IN_BIDDING. Always 0 for an
   * auction concluded the normal way (concludeAuction UNSOLDs every
   * leftover) — only nonzero for an auction whose COMPLETED status was set
   * directly rather than through concludeAuction, specifically so a set of
   * players with no real result on record wouldn't be falsely marked
   * UNSOLD. Shown as an honest footnote on the replay page, never hidden
   * and never folded into unsoldCount. */
  unresolvedCount: number;
  /** Sold players with more than one real bid — an actual contest worth
   * replaying. Ordered by the real sale sequence (AuctionPlayer.soldAt
   * ascending) when known, falling back to price descending for any sale
   * whose soldAt is missing. */
  featuredSales: ReplaySaleEntry[];
  /** Sold players with 0–1 real bids — just a result, no race to show. Same
   * ordering rule as featuredSales. */
  otherSales: ReplaySaleEntry[];
};

/**
 * The public read path for the replay view — looked up by the same
 * unguessable token as the Highlights page (Auction.highlightsToken), with
 * the same deliberate absence of a session/role check: the token itself is
 * the access control. No separate token, no schema change.
 */
export async function getAuctionReplay(token: string): Promise<AuctionReplayData | null> {
  const auction = await prisma.auction.findUnique({
    where: { highlightsToken: token },
    select: {
      name: true,
      status: true,
      completedAt: true,
      teamBudget: true,
      tournament: { select: { name: true } },
      entries: { select: { id: true, budgetRemaining: true, team: { select: { name: true } } } },
      auctionPlayers: {
        select: {
          status: true,
          soldPrice: true,
          soldAt: true,
          category: { select: { name: true } },
          player: { select: { name: true, photoUrl: true } },
          soldToEntry: { select: { id: true, team: { select: { name: true } } } },
          bids: {
            orderBy: { createdAt: "asc" },
            select: {
              amount: true,
              teamAuctionEntry: { select: { team: { select: { name: true } } } },
            },
          },
        },
      },
    },
  });
  if (!auction || auction.status !== "COMPLETED") return null;

  const sold = auction.auctionPlayers.filter(
    (ap) => ap.status === "SOLD" && ap.soldPrice != null && ap.soldToEntry != null
  ) as Array<
    (typeof auction.auctionPlayers)[number] & {
      soldPrice: NonNullable<(typeof auction.auctionPlayers)[number]["soldPrice"]>;
      soldToEntry: NonNullable<(typeof auction.auctionPlayers)[number]["soldToEntry"]>;
    }
  >;

  // Real sale order when known (AuctionPlayer.soldAt — set the moment any
  // sale is recorded, so this is the actual sequence for a live-run
  // auction), falling back to price descending only for a sale whose
  // soldAt is somehow missing. Sorted before mapping to ReplaySaleEntry so
  // the same comparator can use soldAt without exposing it in the public
  // type.
  const bySaleOrder = (a: (typeof sold)[number], b: (typeof sold)[number]) => {
    if (a.soldAt && b.soldAt) return a.soldAt.getTime() - b.soldAt.getTime();
    if (a.soldAt) return -1;
    if (b.soldAt) return 1;
    return Number(b.soldPrice) - Number(a.soldPrice);
  };

  const sortedSold = [...sold].sort(bySaleOrder);

  // --- Reconstruct every team's remaining budget immediately after each of
  // its own sales, by walking backward from today's final budgetRemaining
  // and adding back every later sale of theirs (see ReplaySaleEntry.
  // teamsBudgetAfter's doc comment for why this is exact regardless of how
  // that final value was reached). ---
  const pricesByEntryId = new Map<string, number[]>();
  for (const ap of sortedSold) {
    const entryId = ap.soldToEntry.id;
    if (!pricesByEntryId.has(entryId)) pricesByEntryId.set(entryId, []);
    pricesByEntryId.get(entryId)!.push(Number(ap.soldPrice));
  }
  const finalRemainingByEntryId = new Map(auction.entries.map((e) => [e.id, Number(e.budgetRemaining)]));
  // remainingAfterSale.get(entryId)[j] = that team's remaining budget right
  // after their j-th sale (chronologically) = final remaining + the sum of
  // every later sale of theirs (prices after index j).
  const remainingAfterSaleByEntryId = new Map<string, number[]>();
  for (const [entryId, prices] of pricesByEntryId) {
    const finalRemaining = finalRemainingByEntryId.get(entryId) ?? 0;
    const remainingAfter: number[] = new Array(prices.length);
    let suffixSum = 0;
    for (let j = prices.length - 1; j >= 0; j--) {
      remainingAfter[j] = finalRemaining + suffixSum;
      suffixSum += prices[j];
    }
    remainingAfterSaleByEntryId.set(entryId, remainingAfter);
  }
  // A team's own true starting point (before their first sale) — final
  // remaining plus ALL of their sale prices added back, not just the later
  // ones — reconstructed the same exact way, just one step further back
  // than remainingAfterSaleByEntryId's index 0. Used only until that team's
  // own first sale appears in the sweep below.
  const startingBudgetByEntryId = new Map<string, number>();
  for (const [entryId, prices] of pricesByEntryId) {
    const finalRemaining = finalRemainingByEntryId.get(entryId) ?? 0;
    startingBudgetByEntryId.set(entryId, finalRemaining + prices.reduce((a, b) => a + b, 0));
  }

  // Forward sweep across the globally-sorted sold list: each team's own
  // sales appear in the same relative order as in its local list above, so
  // a simple per-team counter (not a timestamp lookup) finds the right
  // index as we go. latestKnownRemaining carries every other team's most
  // recent value forward unchanged until that team's own next sale.
  const nextIndexByEntryId = new Map<string, number>();
  const latestKnownRemaining = new Map<string, number>();
  const teamNameByEntryId = new Map(auction.entries.map((e) => [e.id, e.team.name]));
  const allEntryIds = auction.entries.map((e) => e.id);
  const fallbackStarting = Number(auction.teamBudget);

  const toEntry = (ap: (typeof sold)[number]): ReplaySaleEntry => {
    const entryId = ap.soldToEntry.id;
    const idx = nextIndexByEntryId.get(entryId) ?? 0;
    latestKnownRemaining.set(entryId, remainingAfterSaleByEntryId.get(entryId)![idx]);
    nextIndexByEntryId.set(entryId, idx + 1);

    const teamsBudgetAfter = allEntryIds
      .map((id) => ({
        teamName: teamNameByEntryId.get(id)!,
        remaining: latestKnownRemaining.get(id) ?? startingBudgetByEntryId.get(id) ?? fallbackStarting,
      }))
      .sort((a, b) => b.remaining - a.remaining)
      .map((t) => ({ teamName: t.teamName, remaining: t.remaining.toString() }));

    const bids = ap.bids.map((b) => ({ teamName: b.teamAuctionEntry.team.name, amount: b.amount.toString() }));
    const countByTeam = new Map<string, number>();
    for (const bid of bids) countByTeam.set(bid.teamName, (countByTeam.get(bid.teamName) ?? 0) + 1);
    const bidsByTeam = Array.from(countByTeam, ([teamName, count]) => ({ teamName, count })).sort(
      (a, b) => b.count - a.count
    );

    return {
      playerName: ap.player.name,
      photoUrl: ap.player.photoUrl,
      categoryName: ap.category.name,
      teamName: ap.soldToEntry.team.name,
      price: ap.soldPrice.toString(),
      bids,
      bidsByTeam,
      teamsBudgetAfter,
    };
  };

  // toEntry mutates the running ledger as a side effect, so it must be
  // called exactly once per sale, in sortedSold's own chronological order —
  // map each list from the SAME single pass rather than calling it twice.
  const entriesInOrder = sortedSold.map((ap) => ({ ap, replayEntry: toEntry(ap) }));
  const featuredSales = entriesInOrder.filter((e) => e.ap.bids.length > 1).map((e) => e.replayEntry);
  const otherSales = entriesInOrder.filter((e) => e.ap.bids.length <= 1).map((e) => e.replayEntry);

  const unsoldCount = auction.auctionPlayers.filter((ap) => ap.status === "UNSOLD").length;
  const unresolvedCount = auction.auctionPlayers.filter((ap) =>
    ["AVAILABLE", "IN_PRE_AUCTION_POOL", "IN_BIDDING"].includes(ap.status)
  ).length;

  return {
    auctionName: auction.name,
    tournamentName: auction.tournament.name,
    completedAt: auction.completedAt!,
    soldCount: sold.length,
    unsoldCount,
    unresolvedCount,
    featuredSales,
    otherSales,
  };
}
