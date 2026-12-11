export type GuidanceSignal = "BID" | "CONSIDER" | "PASS" | "SPOILER";

export type BidGuidance = {
  signal: GuidanceSignal;
  suggestedMaxBid: number | null;
  reason: string;
};

/** A team's saved strategy inputs, shaped for both the guidance lookup
 * (by category name, matching AuctionStatePlayer.categoryName) and
 * StrategyForm's pre-fill (by category id). Shared by the live page (which
 * only needs it for the guidance signal) and the analytics popup page
 * (which also renders the editable form). */
export type InitialStrategy = {
  mustHaveIds: string[];
  avoidIds: string[];
  budgetTargetsByCategoryName: Record<string, number>;
  budgetTargets: { categoryId: string; targetAvgPrice: string }[];
};

/** The actual average sold price for a category so far in this auction — a
 * live, objective read of what this category is going for, distinct from
 * (and a fallback for) the manager's own pre-set budget target. */
export function computeLiveCategoryAvgPrice(
  players: { categoryName: string; status: string; soldPrice: string | null }[],
  categoryName: string
): number | null {
  const sold = players.filter(
    (p) => p.categoryName === categoryName && p.status === "SOLD" && p.soldPrice != null
  );
  if (sold.length === 0) return null;
  const total = sold.reduce((sum, p) => sum + Number(p.soldPrice), 0);
  return total / sold.length;
}

/**
 * The manager's category budget target, divided evenly across every
 * must-have (including this one) still pending in that category — so two
 * must-haves sharing one target each get a sized-down, actionable number
 * instead of each independently being shown the FULL target (which, taken
 * literally, is only actually available to whichever one gets bid on
 * first — a real, reported bug: the chat assistant and live bid-guidance
 * panels were suggesting the full, undivided target for EVERY pending
 * must-have in the category, not a safe per-player split).
 *
 * Deliberately NOT used by the simulation engine (lib/auction-analytics/
 * simulateLot.ts's resolveContestedLot) — that engine already tracks real
 * running spend per category across a run (selfCategorySpentSoFar) and
 * explicitly wants a "depleting pool," not an upfront even split (see its
 * own doc comments); call sites advising a manager on ONE live decision
 * right now (the chat assistant, the live auction view, the analytics
 * popup's guidance panel, the v2 live bid guidance panel) should use this.
 */
export function splitBudgetAcrossPendingMustHaves(
  categoryTargetAvgPrice: number | null,
  isMustHave: boolean,
  otherMustHavesRemainingInCategory: number
): number | null {
  if (categoryTargetAvgPrice == null || !isMustHave || otherMustHavesRemainingInCategory === 0) {
    return categoryTargetAvgPrice;
  }
  return categoryTargetAvgPrice / (otherMustHavesRemainingInCategory + 1);
}

/**
 * The manager's personalized bid/pass signal for the player currently on the
 * clock. `legalMaxBid` (from computeMaxBid, lib/auction/maxBid.ts) is always
 * the hard ceiling — this never suggests more than that, even for a
 * must-have, so the suggestion can never exceed what placeBid would actually
 * accept.
 */
export function computeBidGuidance(input: {
  basePrice: number;
  isMustHave: boolean;
  isAvoid: boolean;
  /** The manager's own target average spend for this player's category, if set. */
  categoryTargetAvgPrice: number | null;
  /** Actual average sold price for this category so far in this auction, if
   * anything in it has sold yet — used as a live fallback wherever a target
   * price is needed and the manager hasn't set one explicitly. */
  liveCategoryAvgPrice: number | null;
  legalMaxBid: number | null;
  /** Count of the manager's OTHER must-have players — not this one — still
   * in play (not sold) in this same category. Used to caution against
   * spending aggressively on a non-priority pick when a priority pick in
   * the same category is still to come. Irrelevant, and ignored, when this
   * player is itself a must-have. */
  otherMustHavesRemainingInCategory: number;
  /** Your own prediction for who wins THIS player, if you made one — only
   * acted on when isAvoid is true, as a spoiler-bid candidate: someone
   * you've predicted a rival wants, that you could bid up to make them pay
   * more, without intending to actually win it yourself. */
  predictedRival: { teamName: string; amount: number | null } | null;
}): BidGuidance {
  const {
    basePrice,
    isMustHave,
    isAvoid,
    categoryTargetAvgPrice,
    liveCategoryAvgPrice,
    legalMaxBid,
    otherMustHavesRemainingInCategory,
    predictedRival,
  } = input;

  if (isAvoid) {
    const canLegallyBid = legalMaxBid != null && legalMaxBid >= basePrice;

    if (canLegallyBid && predictedRival) {
      if (predictedRival.amount != null) {
        // Bid up toward — but deliberately short of — your own predicted
        // price for the rival, so their spend goes up without you actually
        // needing to beat your own estimate of their ceiling.
        const spoilerCeiling = Math.min(
          legalMaxBid,
          Math.max(basePrice, Math.floor(predictedRival.amount * 0.9))
        );
        return {
          signal: "SPOILER",
          suggestedMaxBid: spoilerCeiling,
          reason: `You predicted ${predictedRival.teamName} would pay around ${predictedRival.amount} for this avoid pick — bidding up to ${spoilerCeiling} pushes their spend up. Risky: if nobody else bids, you could end up winning it at that price.`,
        };
      }
      return {
        signal: "SPOILER",
        suggestedMaxBid: null,
        reason: `You predicted ${predictedRival.teamName} would win this avoid pick, but haven't estimated an amount — add one in the Predictions tab for a specific ceiling. Only bid here if you're willing to risk winning it.`,
      };
    }

    return { signal: "PASS", suggestedMaxBid: null, reason: "You marked this player as one to avoid" };
  }

  if (legalMaxBid == null || legalMaxBid < basePrice) {
    return {
      signal: "PASS",
      suggestedMaxBid: legalMaxBid,
      reason: "Bidding would leave your team unable to fill its remaining slots",
    };
  }

  if (isMustHave) {
    // Budgets take priority over the wish list: a must-have no longer
    // blows straight past the category's own budget target to the legal
    // max — it's capped there, same as an ordinary CONSIDER pick below,
    // just with a basePrice floor so a must-have is never suggested a bid
    // it can't actually win with (legalMaxBid >= basePrice is already
    // guaranteed above). No target set at all means nothing to cap against,
    // so it still goes all the way to the legal max as before.
    const budgetCap = categoryTargetAvgPrice != null ? Math.min(legalMaxBid, categoryTargetAvgPrice) : legalMaxBid;
    const suggestedMaxBid = Math.max(budgetCap, basePrice);
    return {
      signal: "BID",
      suggestedMaxBid,
      reason:
        categoryTargetAvgPrice != null
          ? `Must-have pick — capped at your budget target for this category (${Math.round(categoryTargetAvgPrice)})`
          : "Must-have pick — go up to your legal max",
    };
  }

  if (otherMustHavesRemainingInCategory > 0) {
    // Hold back from every non-must-have pick in this category entirely
    // while a must-have is still unresolved in it — not a cautious, partial
    // bid sized around a reserve estimate. Focus the category's budget on
    // winning the priority pick first; only once it's resolved (won or
    // lost) does this category open back up to ordinary bidding. (The
    // simulate engine's own desperation fallback can still override this
    // hold, same as it already overrides an exhausted budget cap, so a
    // genuine risk of finishing short doesn't get locked out by it.)
    const pick = otherMustHavesRemainingInCategory === 1 ? "pick" : "picks";
    return {
      signal: "PASS",
      suggestedMaxBid: null,
      reason: `You still have ${otherMustHavesRemainingInCategory} must-have ${pick} to come in this category — holding back until ${otherMustHavesRemainingInCategory === 1 ? "it's" : "they're"} resolved, won or lost`,
    };
  }

  const effectiveTarget = categoryTargetAvgPrice ?? liveCategoryAvgPrice;
  if (effectiveTarget != null) {
    const suggestedMaxBid = Math.min(legalMaxBid, effectiveTarget);
    const source = categoryTargetAvgPrice != null ? "your budget target" : "the live category average";
    const displayTarget = Math.round(effectiveTarget);
    return suggestedMaxBid >= basePrice
      ? {
          signal: "CONSIDER",
          suggestedMaxBid,
          reason: `Within ${source} for this category (${displayTarget})`,
        }
      : {
          signal: "PASS",
          suggestedMaxBid,
          reason: `Base price already exceeds ${source} for this category (${displayTarget})`,
        };
  }

  return {
    signal: "CONSIDER",
    suggestedMaxBid: legalMaxBid,
    reason: "No budget target or category sales yet — showing your legal max",
  };
}
