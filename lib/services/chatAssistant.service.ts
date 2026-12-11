// POC for the manager chat assistant — see docs/MANAGER_CHAT_ASSISTANT_PLAN.md.
// Every number this feature ever gives a manager comes from a real,
// already-used-elsewhere pure function (computeBidGuidance/computeMaxBid),
// never from the model doing its own arithmetic. This file is
// provider-agnostic — it only imports ./chatProviders/types, never a
// specific provider's SDK.
import { prisma } from "@/lib/prisma";
import { getAuctionState, type AuctionState } from "@/lib/services/auctionState.service";
import { getStrategyForEntry } from "@/lib/services/auctionStrategy.service";
import { computeBidGuidance, computeLiveCategoryAvgPrice, splitBudgetAcrossPendingMustHaves } from "@/lib/auction/guidance";
import { computeMaxBid } from "@/lib/auction/maxBid";
import { loadAuctionAnalyticsSnapshot } from "@/lib/auction/analyticsAdapter";
import { computePlayerValueScores } from "@/lib/auction-analytics/playerValue";
import { computeWishlistFeasibility } from "@/lib/auction-analytics/wishlistFeasibility";
import type { ChatModelProvider, ChatTurn, ToolDefinition } from "./chatProviders/types";

async function loadState(entryId: string): Promise<AuctionState> {
  const entry = await prisma.teamAuctionEntry.findUniqueOrThrow({ where: { id: entryId } });
  const state = await getAuctionState(entry.auctionId);
  if (!state) throw new Error("Auction state not found");
  return state;
}

// Shared by gatherChatContext and buildBidGuidance — budgetTargets are keyed
// by categoryId; callers need the categoryNAME to match
// AuctionStatePlayer.categoryName.
async function budgetTargetsByCategoryName(
  auctionId: string,
  budgetTargets: { categoryId: string; targetAvgPrice: string }[]
): Promise<Record<string, number>> {
  const categories = await prisma.auctionCategory.findMany({ where: { auctionId } });
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));
  const result: Record<string, number> = {};
  for (const t of budgetTargets) {
    const name = categoryNameById.get(t.categoryId);
    if (name) result[name] = Number(t.targetAvgPrice);
  }
  return result;
}

export type ChatContext = {
  teamName: string;
  budgetRemaining: number;
  slotsFilled: number;
  slotsTotal: number;
  mustHaveNames: string[];
  avoidNames: string[];
  /** The manager's OWN real saved budget targets, by category name. */
  budgetTargetsByCategory: Record<string, number>;
  /** Every team's PUBLIC state (budget/slots — already visible to everyone
   * on the live auction view). Deliberately excludes every other team's
   * private Strategy/RivalCategoryBudgetEstimate/predictions — see the
   * "Privacy" section of the plan doc. Only this manager's own must-haves/
   * avoids/budget targets (above) are ever included. */
  allTeams: { teamName: string; isSelf: boolean; budgetRemaining: number; slotsFilled: number; slotsTotal: number }[];
  /** Auction-wide, not per-team — how many lots have actually been sold
   * via LIVE BIDDING (excludes retained/pre-assigned players) versus still
   * to come. */
  totalPlayersSold: number;
  totalPlayersRemaining: number;
  /** Came up for bidding and got no winning bid (status UNSOLD) — still
   * back in the open pool (counted in totalPlayersRemaining too) and can be
   * put up again, but distinct from "never yet offered". Without this the
   * assistant has no way to answer "how many went unsold" and will wrongly
   * guess zero. */
  totalPlayersUnsold: number;
  /** Same live-bid-only sold count, broken down per category name — every
   * category with at least one player in the auction appears here, even at
   * 0 sold. */
  soldCountByCategory: Record<string, number>;
  /** Still-available count (status !== SOLD) per category name — the
   * open-pool equivalent of soldCountByCategory. */
  remainingCountByCategory: Record<string, number>;
};

/** Everything PRIVATE in here is scoped to the CALLING manager's own
 * entryId only — see the "Privacy" section of the plan doc. No other
 * team's private Strategy/estimates/predictions are ever read here; other
 * teams only ever contribute their already-public budget/slots. */
export async function gatherChatContext(entryId: string): Promise<ChatContext> {
  const state = await loadState(entryId);
  const team = state.teams.find((t) => t.id === entryId);
  if (!team) throw new Error("Team not found in this auction");

  const strategy = await getStrategyForEntry(entryId);
  const playerNameById = new Map(state.players.map((p) => [p.id, p.name]));

  return {
    teamName: team.teamName,
    budgetRemaining: Number(team.budgetRemaining),
    slotsFilled: team.slotsFilled,
    slotsTotal: team.slotsTotal,
    mustHaveNames: strategy.mustHaveIds.map((id) => playerNameById.get(id) ?? id),
    avoidNames: strategy.avoidIds.map((id) => playerNameById.get(id) ?? id),
    budgetTargetsByCategory: await budgetTargetsByCategoryName(state.id, strategy.budgetTargets),
    allTeams: state.teams.map((t) => ({
      teamName: t.teamName,
      isSelf: t.id === entryId,
      budgetRemaining: Number(t.budgetRemaining),
      slotsFilled: t.slotsFilled,
      slotsTotal: t.slotsTotal,
    })),
    // "Sold" means actually won via live bidding — excludes retained/
    // pre-assigned players (soldVia ADMIN_ASSIGNED/ADMIN_REPLACED/
    // PRE_AUCTION_DRAFT), same distinction AllRostersTable's "Show retained
    // players" toggle uses. totalPlayersRemaining is unaffected by this —
    // every retained player already has status SOLD, so it was never
    // counted as "remaining" either way.
    totalPlayersSold: state.players.filter((p) => p.status === "SOLD" && p.soldVia === "LIVE_BID").length,
    totalPlayersRemaining: state.players.filter((p) => p.status !== "SOLD").length,
    totalPlayersUnsold: state.players.filter((p) => p.status === "UNSOLD").length,
    soldCountByCategory: state.players.reduce<Record<string, number>>((acc, p) => {
      acc[p.categoryName] = (acc[p.categoryName] ?? 0) + (p.status === "SOLD" && p.soldVia === "LIVE_BID" ? 1 : 0);
      return acc;
    }, {}),
    remainingCountByCategory: state.players.reduce<Record<string, number>>((acc, p) => {
      acc[p.categoryName] = (acc[p.categoryName] ?? 0) + (p.status !== "SOLD" ? 1 : 0);
      return acc;
    }, {}),
  };
}

export const CHAT_TOOLS: ToolDefinition[] = [
  {
    name: "getTeamSnapshot",
    description:
      "This manager's own current team: remaining budget, slots filled/total, and their must-have/avoid player names. Takes no arguments.",
    parameters: { type: "object", properties: {}, required: [] },
  },
  {
    name: "getBidGuidance",
    description:
      "Real bid guidance for a specific player, by name — uses this manager's own strategy, the live category average sale price, and their true legal max bid given remaining budget and slots. If the manager refers to \"the current player\" / \"whoever's on the clock\" without naming them, call getCurrentLot FIRST to find out who that is, then call this with that name. " +
      "For 'assume I don't want my must-have X' / 'if X weren't a must-have', use ignoreMustHaveName. " +
      "For 'if I set aside/reserve N for player X, what's realistic for player Y' — a sequential budget-planning question, NOT a must-have override — use reserveForPlayerName + reserveAmount instead: it deducts that amount and one slot for X, excludes X from the remaining pool, and computes a REAL max bid for the target under that assumption (also automatically treats X as secured, so it no longer blocks on the must-have-pending rule). Both what-if params still run the real engine, never touch the manager's actual saved strategy, and must be reported as hypothetical, not real saved state.",
    parameters: {
      type: "object",
      properties: {
        playerName: { type: "string", description: "The player's exact name" },
        ignoreMustHaveName: {
          type: "string",
          description:
            "Optional — the name of a currently-saved must-have to exclude from this one calculation, for a what-if question. Does not change the manager's real saved strategy.",
        },
        reserveForPlayerName: {
          type: "string",
          description:
            "Optional — a different player's name to assume is already secured (money + one slot set aside for them) for this one calculation. Use with reserveAmount.",
        },
        reserveAmount: {
          type: "number",
          description: "Optional — how much to assume is reserved for reserveForPlayerName. Required if reserveForPlayerName is set.",
        },
      },
      required: ["playerName"],
    },
  },
  {
    name: "getCurrentLot",
    description:
      "Who is currently on the clock (actively being bid on) in this auction right now, if anyone — their name, category, base price, and current bid. Call this whenever the manager refers to \"the current player\" or \"whoever's on the clock\" without naming them.",
    parameters: { type: "object", properties: {}, required: [] },
  },
  {
    name: "getBidHistory",
    description:
      "Real bid activity for a specific player — every bid is public during a live auction (same as watching it happen in the room), so this covers any team, not just the manager's own. Give teamName to get just that team's bid count/amounts on the player ('how many bids did Delhi Capitals make for X'); omit it to get a full breakdown by every team that bid.",
    parameters: {
      type: "object",
      properties: {
        playerName: { type: "string", description: "The player's exact name" },
        teamName: { type: "string", description: "Optional — scope to just this team's bids on the player" },
      },
      required: ["playerName"],
    },
  },
];

async function buildBidGuidance(
  entryId: string,
  playerName: string,
  ignoreMustHaveName?: string,
  reserveForPlayerName?: string,
  reserveAmount?: number
) {
  const state = await loadState(entryId);
  const team = state.teams.find((t) => t.id === entryId);
  if (!team) throw new Error("Team not found in this auction");

  const target = state.players.find((p) => p.name.toLowerCase() === playerName.toLowerCase());
  if (!target) return { error: `No player named "${playerName}" found in this auction.` };
  if (target.status === "SOLD") {
    return { error: `${target.name} is already SOLD — not available to bid on.` };
  }

  const strategy = await getStrategyForEntry(entryId);

  // What-if support (two independent kinds — a manager can ask either):
  // 1. ignoreMustHaveName: drop a must-have from consideration entirely.
  // 2. reserveForPlayerName + reserveAmount: a sequential budget-planning
  //    question ("if I set aside N for X, what's realistic for Y") — X is
  //    assumed SECURED (money + one slot spent, removed from the pool), not
  //    dropped. Both still run the real engine on adjusted real inputs —
  //    never the model doing its own subtraction.
  let effectiveMustHaveIds = strategy.mustHaveIds;
  let effectiveBudgetRemaining = Number(team.budgetRemaining);
  let effectiveSlotsFilled = team.slotsFilled;
  let excludeFromPoolId: string | null = null;
  const whatIfNotes: string[] = [];

  if (ignoreMustHaveName) {
    const ignored = state.players.find((p) => p.name.toLowerCase() === ignoreMustHaveName.toLowerCase());
    if (!ignored) {
      whatIfNotes.push(`"${ignoreMustHaveName}" wasn't found, so no must-have was excluded.`);
    } else if (!strategy.mustHaveIds.includes(ignored.id)) {
      whatIfNotes.push(`"${ignored.name}" isn't currently one of your saved must-haves, so nothing changed.`);
    } else {
      effectiveMustHaveIds = effectiveMustHaveIds.filter((id) => id !== ignored.id);
      whatIfNotes.push(`What-if: calculated as if "${ignored.name}" were NOT a must-have.`);
    }
  }

  if (reserveForPlayerName != null && reserveAmount != null) {
    const reserved = state.players.find((p) => p.name.toLowerCase() === reserveForPlayerName.toLowerCase());
    if (!reserved) {
      whatIfNotes.push(`"${reserveForPlayerName}" wasn't found, so no reservation was applied.`);
    } else if (reserved.id === target.id) {
      whatIfNotes.push(`Can't reserve budget for "${reserved.name}" while also asking about them — ignored.`);
    } else if (reserved.status === "SOLD") {
      whatIfNotes.push(`"${reserved.name}" is already SOLD, so no reservation was needed — real remaining budget/slots used as-is.`);
    } else {
      effectiveBudgetRemaining -= reserveAmount;
      effectiveSlotsFilled += 1; // the reserved pick fills one slot
      effectiveMustHaveIds = effectiveMustHaveIds.filter((id) => id !== reserved.id); // assumed secured, not pending
      excludeFromPoolId = reserved.id; // no longer "left in the pool" to reserve against
      whatIfNotes.push(
        `What-if: assuming ${reserveAmount} is reserved for "${reserved.name}" (1 slot) — ` +
          `remaining budget/slots for this calculation are ${effectiveBudgetRemaining}/${team.slotsTotal - effectiveSlotsFilled}.`
      );
    }
  }
  const whatIf = whatIfNotes.length > 0 ? `${whatIfNotes.join(" ")} Your real saved strategy and budget are unaffected.` : null;

  const targetsByCategory = await budgetTargetsByCategoryName(state.id, strategy.budgetTargets);

  const queue = state.players.filter(
    (p) => p.status === "AVAILABLE" || p.status === "IN_PRE_AUCTION_POOL" || p.status === "IN_BIDDING" || p.status === "UNSOLD"
  );
  const remainingPoolBasePrices = queue
    .filter((p) => p.id !== target.id && p.id !== excludeFromPoolId)
    .map((p) => Number(p.basePrice));
  const legalMaxBid = computeMaxBid(remainingPoolBasePrices, effectiveBudgetRemaining, team.slotsTotal - effectiveSlotsFilled);

  const otherMustHavesRemainingInCategory = state.players.filter(
    (p) => p.id !== target.id && p.categoryName === target.categoryName && p.status !== "SOLD" && effectiveMustHaveIds.includes(p.id)
  ).length;

  const isTargetMustHave = effectiveMustHaveIds.includes(target.id);
  const guidance = computeBidGuidance({
    basePrice: Number(target.basePrice),
    isMustHave: isTargetMustHave,
    isAvoid: strategy.avoidIds.includes(target.id),
    // Split across every must-have (including this one) sharing the
    // category, not the full undivided target — see
    // splitBudgetAcrossPendingMustHaves's own doc comment for the real bug
    // this fixes (two must-haves in one category were each shown the full
    // target as if the other didn't exist).
    categoryTargetAvgPrice: splitBudgetAcrossPendingMustHaves(
      targetsByCategory[target.categoryName] ?? null,
      isTargetMustHave,
      otherMustHavesRemainingInCategory
    ),
    liveCategoryAvgPrice: computeLiveCategoryAvgPrice(state.players, target.categoryName),
    legalMaxBid,
    otherMustHavesRemainingInCategory,
    predictedRival: null,
  });

  return {
    player: target.name,
    category: target.categoryName,
    basePrice: Number(target.basePrice),
    status: target.status,
    ...guidance,
    ...(whatIf ? { whatIf } : {}),
  };
}

async function buildCurrentLot(entryId: string) {
  const state = await loadState(entryId);
  const onClock = state.players.find((p) => p.status === "IN_BIDDING");
  if (!onClock) return { onClock: false, message: "No player is currently on the clock." };
  return {
    onClock: true,
    player: onClock.name,
    category: onClock.categoryName,
    basePrice: Number(onClock.basePrice),
    currentBid: onClock.currentBid != null ? Number(onClock.currentBid) : null,
    currentBidderTeamName: onClock.currentBidderTeamName,
  };
}

// Real per-bid records (Bid: auctionPlayerId, teamAuctionEntryId, amount,
// createdAt) — public by nature (every bid in a live auction is visible to
// everyone watching), so this covers any team, not just the caller's own.
async function buildBidHistory(entryId: string, playerName: string, teamName?: string) {
  const state = await loadState(entryId);
  const target = state.players.find((p) => p.name.toLowerCase() === playerName.toLowerCase());
  if (!target) return { error: `No player named "${playerName}" found in this auction.` };

  let teamEntryId: string | undefined;
  if (teamName) {
    const team = state.teams.find((t) => t.teamName.toLowerCase() === teamName.toLowerCase());
    if (!team) return { error: `No team named "${teamName}" found in this auction.` };
    teamEntryId = team.id;
  }

  const bids = await prisma.bid.findMany({
    where: { auctionPlayerId: target.id, ...(teamEntryId ? { teamAuctionEntryId: teamEntryId } : {}) },
    orderBy: { createdAt: "asc" },
  });

  if (teamEntryId) {
    return {
      player: target.name,
      teamName: state.teams.find((t) => t.id === teamEntryId)!.teamName,
      bidCount: bids.length,
      amounts: bids.map((b) => Number(b.amount)),
    };
  }

  const teamNameByEntryId = new Map(state.teams.map((t) => [t.id, t.teamName]));
  const byTeam = new Map<string, { teamName: string; bidCount: number; amounts: number[] }>();
  for (const b of bids) {
    const tName = teamNameByEntryId.get(b.teamAuctionEntryId) ?? "unknown";
    if (!byTeam.has(tName)) byTeam.set(tName, { teamName: tName, bidCount: 0, amounts: [] });
    const entry = byTeam.get(tName)!;
    entry.bidCount += 1;
    entry.amounts.push(Number(b.amount));
  }

  return { player: target.name, totalBidCount: bids.length, byTeam: Array.from(byTeam.values()) };
}

export async function executeTool(name: string, entryId: string, args: Record<string, unknown>): Promise<unknown> {
  switch (name) {
    case "getTeamSnapshot":
      return await gatherChatContext(entryId);
    case "getBidGuidance":
      return await buildBidGuidance(
        entryId,
        String(args.playerName ?? ""),
        args.ignoreMustHaveName != null ? String(args.ignoreMustHaveName) : undefined,
        args.reserveForPlayerName != null ? String(args.reserveForPlayerName) : undefined,
        args.reserveAmount != null ? Number(args.reserveAmount) : undefined
      );
    case "getCurrentLot":
      return await buildCurrentLot(entryId);
    case "getBidHistory":
      return await buildBidHistory(
        entryId,
        String(args.playerName ?? ""),
        args.teamName != null ? String(args.teamName) : undefined
      );
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

// Every record here is already filtered to a real live-bid sale (see
// buildSoldHistory) — no soldVia field, it would always be "LIVE_BID".
export type SoldPlayerRecord = {
  name: string;
  category: string;
  basePrice: number;
  price: number;
  teamName: string;
  /** "" when unknown (shouldn't happen for a real sale) — sorted last, not
   * first, same convention AllRostersTable's "Sold #" column already uses. */
  soldAt: string;
};

/** The full LIVE-BID sale history so far, in chronological order —
 * deliberately excludes the ~183 retained/pre-assigned players (same
 * "sold" means live-bid-won distinction already applied to the sold
 * counts above). Including them blew the request past Groq's free-tier
 * tokens-per-minute limit for no real benefit: they're static, already
 * known, and not what "auction history" means here. Built fresh per
 * question — never cached/stale within a conversation. */
async function buildSoldHistory(entryId: string): Promise<SoldPlayerRecord[]> {
  const state = await loadState(entryId);
  return state.players
    .filter((p) => p.status === "SOLD" && p.soldVia === "LIVE_BID")
    .map((p) => ({
      name: p.name,
      category: p.categoryName,
      basePrice: Number(p.basePrice),
      price: p.soldPrice != null ? Number(p.soldPrice) : 0,
      teamName: p.soldToTeamName ?? "unknown",
      soldAt: p.soldAt ?? "",
    }))
    .sort((a, b) => {
      if (a.soldAt === "" && b.soldAt === "") return 0;
      if (a.soldAt === "") return 1;
      if (b.soldAt === "") return -1;
      return a.soldAt.localeCompare(b.soldAt);
    });
}

/** Players currently sitting at status UNSOLD — came up for bidding and got
 * no winning bid (or had a sale reverted via a correction), and are back in
 * the open pool to be offered again. Built the same way buildSoldHistory is,
 * for the same reason: without a real list/count here the assistant has
 * nothing to answer "how many went unsold" from and will wrongly guess zero. */
async function buildUnsoldList(entryId: string): Promise<{ name: string; category: string; basePrice: number }[]> {
  const state = await loadState(entryId);
  return state.players
    .filter((p) => p.status === "UNSOLD")
    .map((p) => ({ name: p.name, category: p.categoryName, basePrice: Number(p.basePrice) }));
}

/** Per-category sale-price stats, split into the two kinds that must never
 * be confused with each other (a real, reported bug: the chat assistant had
 * no data for "average cost of RETAINED Marquee players" at all, so a
 * question specifically about retained/traded cost had nothing to answer
 * from — distinct from the already-fixed wishlist-feasibility estimate,
 * which correctly uses ONLY the live-bid average for "what will a player
 * still in the pool cost"):
 *   - retainedOrTraded: real historical acquisition cost (soldVia
 *     ADMIN_ASSIGNED/ADMIN_REPLACED/PRE_AUCTION_DRAFT/null) — what a team
 *     actually paid/was assigned before this live auction, often a
 *     retained superstar's premium. NOT a market estimate for anyone else.
 *   - liveBid: real current market rate (soldVia LIVE_BID) — what this
 *     category is actually fetching in today's live bidding, the same
 *     number the wishlist-feasibility estimate and computeBidGuidance's
 *     live-average fallback both use.
 * Both are real; neither substitutes for the other. */
async function buildCategoryPriceStats(entryId: string) {
  const state = await loadState(entryId);
  const byCategory = new Map<string, { retainedOrTraded: number[]; liveBid: number[] }>();
  for (const p of state.players) {
    if (p.status !== "SOLD" || p.soldPrice == null) continue;
    const bucket = byCategory.get(p.categoryName) ?? { retainedOrTraded: [], liveBid: [] };
    const price = Number(p.soldPrice);
    (p.soldVia === "LIVE_BID" ? bucket.liveBid : bucket.retainedOrTraded).push(price);
    byCategory.set(p.categoryName, bucket);
  }

  const avg = (prices: number[]) => (prices.length > 0 ? prices.reduce((sum, n) => sum + n, 0) / prices.length : null);
  return Array.from(byCategory.entries()).map(([category, b]) => ({
    category,
    retainedOrTradedCount: b.retainedOrTraded.length,
    retainedOrTradedAvgPrice: avg(b.retainedOrTraded),
    liveBidCount: b.liveBid.length,
    liveBidAvgPrice: avg(b.liveBid),
  }));
}

/** The manager's own real wishlist-feasibility status (COMFORTABLE/TIGHT/
 * SHORT) — the EXACT same computeWishlistFeasibility the "Wishlist status"
 * badge/panel on Live Analytics uses (lib/auction-analytics/
 * wishlistFeasibility.ts), not a re-derived or guessed version. A real,
 * reported bug: without this, "why does my wishlist say short" had nothing
 * to answer from and invented a plausible-sounding but wrong reason (it
 * guessed "not in the open pool", when the real computation is purely
 * budget-vs-estimated-cost and has no concept of pool membership at all).
 * Null when there's no self team/snapshot (shouldn't happen for a real
 * entryId, but the underlying loader can return null). */
async function buildWishlistStatus(entryId: string) {
  const entry = await prisma.teamAuctionEntry.findUniqueOrThrow({ where: { id: entryId } });
  const snapshot = await loadAuctionAnalyticsSnapshot(entry.auctionId, entryId);
  const selfTeam = snapshot?.teams.find((t) => t.id === snapshot.selfTeamId);
  if (!snapshot || !selfTeam) return null;

  const valueScores = computePlayerValueScores(snapshot.players);
  const feasibility = computeWishlistFeasibility(selfTeam, snapshot.players, snapshot.sales, snapshot.wishlist, valueScores);
  const playerNameById = new Map(snapshot.players.map((p) => [p.id, p.name]));

  return {
    status: feasibility.status,
    budgetRemaining: feasibility.budgetRemaining,
    // Combined estimated cost of every still-AVAILABLE must-have, each
    // priced at this category's live average sold price so far (falling
    // back to base price if nothing in it has sold yet) — never the
    // manager's own budget TARGET, which this calculation doesn't use at
    // all (that's a separate, self-set planning number, not a market
    // estimate).
    totalEstimatedRemainingCost: feasibility.totalEstimatedRemainingCost,
    items: feasibility.items.map((i) => ({
      player: playerNameById.get(i.playerId) ?? i.playerId,
      status: i.status, // "WON" | "LOST" | "AVAILABLE"
      estimatedPrice: i.estimatedPrice,
    })),
  };
}

/** The fixed instructions plus the full, real sale history as of right
 * now — rebuilt for every question, not cached, so "who was sold last" /
 * "what did X go for" / "list every Elite sale" all answer directly from
 * real data already in hand, no tool call needed. */
async function buildSystemPrompt(entryId: string): Promise<string> {
  const soldHistory = await buildSoldHistory(entryId);
  const unsoldPlayers = await buildUnsoldList(entryId);
  const wishlistStatus = await buildWishlistStatus(entryId);
  const categoryPriceStats = await buildCategoryPriceStats(entryId);
  return (
    `${CHAT_SYSTEM_PROMPT}\n\nFull live-bid sale history so far, chronological (excludes retained/` +
    `pre-assigned players, already covered by the sold counts above): ` +
    `${JSON.stringify(soldHistory)}\n\nPlayers currently UNSOLD — came up for bidding and got no winning ` +
    `bid, still in the open pool to be offered again (${unsoldPlayers.length} total): ` +
    `${JSON.stringify(unsoldPlayers)}\n\nYour real wishlist-feasibility status (the same calculation behind ` +
    `the "Wishlist status" badge/panel — COMFORTABLE/TIGHT/SHORT is purely budget-vs-estimated-cost, nothing ` +
    `to do with whether a player is in the open pool): ${JSON.stringify(wishlistStatus)}\n\nPer-category sale-` +
    `price stats, split into retainedOrTraded (real historical acquisition cost — retentions/trades, NOT a ` +
    `market estimate) and liveBid (real current market rate from actual live bidding): ` +
    JSON.stringify(categoryPriceStats)
  );
}

export const CHAT_SYSTEM_PROMPT =
  "You are a concise auction assistant helping a fantasy-cricket-auction team manager. " +
  "Your context message already gives you real data directly — the manager's own budget/slots/must-haves/" +
  "avoids/budget targets, an allTeams list with every team's budget/slots (PUBLIC data, already visible " +
  "to everyone on the live auction view), the full live-bid sale history, and the full list of players " +
  "currently UNSOLD (came up for bidding, got no winning bid, back in the open pool), and your real " +
  "wishlist-feasibility status (COMFORTABLE/TIGHT/SHORT). For 'how many players went unsold' / 'which " +
  "players are unsold', read the count/list directly from that UNSOLD data — do NOT say none went unsold " +
  "just because the sale history or getTeamSnapshot's sold counts don't mention them; sold and unsold are " +
  "two separate, both-real lists. For 'why does my wishlist say short/tight/comfortable', explain it using " +
  "the wishlistStatus data's own numbers (budgetRemaining, totalEstimatedRemainingCost, and each item's " +
  "estimatedPrice) — that status is PURELY budget-vs-estimated-cost; it has NOTHING to do with whether a " +
  "player is in the open pool, sold, or secured, so never say it is. Each AVAILABLE item's estimatedPrice is " +
  "the category's live average sold price so far (or base price if nothing in that category has sold yet) " +
  "— NOT the manager's own budget target, a different, self-set planning number this status doesn't use. " +
  "You also have categoryPriceStats, per category, with TWO distinct, both-real numbers you must never " +
  "confuse: retainedOrTradedAvgPrice (what teams actually paid/were assigned for ALREADY-RETAINED players " +
  "in that category — a real historical cost, often inflated by a retained superstar's premium) and " +
  "liveBidAvgPrice (what that category is actually fetching in today's live bidding — the SAME number " +
  "behind the wishlist-feasibility estimate above and a must-have's live-average fallback). A question about " +
  "'retained'/'already on rosters' players wants retainedOrTradedAvgPrice; a question about what a player " +
  "still in the pool will likely cost wants liveBidAvgPrice (or the category's base price if that's null, " +
  "i.e. nothing has sold via live bidding yet) — NEVER answer one when asked the other. " +
  "Read numbers straight out of that context and state " +
  "them directly — you do NOT need a tool call for anything already given to you there, including another " +
  "team's budget or slots from allTeams. Only call a tool for something NOT already in context: bid " +
  "guidance for a named player, resolving who's on the clock, or a what-if calculation. " +
  "The one thing you do NOT have, for any team other than the manager's own, is their must-haves, avoids, " +
  "or budget targets — that's private and simply isn't given to you. If asked about a rival's strategy, say " +
  "plainly that you only have their public budget/slots, not their private plans — never invent one. " +
  "Never COMPUTE or invent a budget/price/bid number yourself (e.g. subtracting two numbers) — only ever " +
  "state one that's either already in the given context or came directly from a tool result. " +
  "Never guess or assume a specific player's name — " +
  "if the manager says \"the current player\"/\"whoever's on the clock\" without naming them, call " +
  "getCurrentLot first to find out who that actually is before calling any other tool about them. " +
  "If getCurrentLot says nobody is on the clock, say so plainly instead of guessing. " +
  "The tools always reflect the manager's REAL saved strategy (must-haves/avoids/budget targets) by default. " +
  "For a what-if about a must-have ('assume I don't want X'), use ignoreMustHaveName. For a sequential " +
  "budget-planning question ('if I set aside/reserve N for X, what's realistic for Y'), use " +
  "reserveForPlayerName + reserveAmount instead — NEVER do that subtraction yourself in prose, always call " +
  "the tool so the number is real. Always state clearly that a whatIf result is hypothetical, not the " +
  "manager's real saved strategy (the tool result's own whatIf field tells you what to say). " +
  "For any OTHER kind of hypothetical the tools can't actually simulate (e.g. a different budget target or " +
  "avoid list), say so explicitly and tell them to update their real saved strategy first — never silently " +
  "answer as if an unsupported hypothetical had been applied, and never compute a budget/price number " +
  "yourself even from numbers you already have. Keep answers short and direct.";

export type ChatLoopResult = {
  text: string;
  totalInputTokens: number;
  totalOutputTokens: number;
  toolCallsMade: string[];
};

/** Provider-agnostic orchestration loop — only talks to ChatModelProvider,
 * never a specific SDK. Swapping Gemini for another provider never touches
 * this function. Bounded at maxRounds so a non-converging model can't spiral
 * into an unbounded, expensive request chain. */
export async function runChatLoop(
  provider: ChatModelProvider,
  entryId: string,
  history: ChatTurn[],
  maxRounds = 4
): Promise<ChatLoopResult> {
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  const toolCallsMade: string[] = [];

  // Built once per question (not re-fetched every round within the same
  // loop) — the auction can't meaningfully change between round 1 and
  // round 2 of answering a single question.
  const systemPrompt = await buildSystemPrompt(entryId);

  for (let round = 0; round < maxRounds; round++) {
    const response = await provider.send({ systemPrompt, tools: CHAT_TOOLS, history });
    totalInputTokens += response.usage.inputTokens;
    totalOutputTokens += response.usage.outputTokens;

    if (response.kind === "text") {
      return { text: response.text, totalInputTokens, totalOutputTokens, toolCallsMade };
    }

    // All calls from this one turn — and all their results — travel as a
    // single ChatTurn each, never split one-per-call: splitting them (or
    // dropping the turn's own providerData) is exactly what broke Gemini's
    // thoughtSignature continuity during this POC's own testing.
    history.push({ role: "assistant", toolCalls: response.calls, providerData: response.providerData });
    const results = await Promise.all(
      response.calls.map(async (call) => {
        toolCallsMade.push(`${call.name}(${JSON.stringify(call.args)})`);
        const result = await executeTool(call.name, entryId, call.args);
        return { id: call.id, name: call.name, result };
      })
    );
    history.push({ role: "tool", toolResults: results });
  }
  throw new Error("Chat assistant did not converge to an answer within the round limit");
}
