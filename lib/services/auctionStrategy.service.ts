import { prisma } from "@/lib/prisma";
import { ValidationError, InvalidStateTransitionError } from "@/lib/errors";
import { writeAuditLog } from "@/lib/services/auditLog.service";

export type StrategyBudgetTargetInput = { categoryId: string; targetAvgPrice: number };

export type Strategy = {
  mustHaveIds: string[];
  avoidIds: string[];
  budgetTargets: { categoryId: string; targetAvgPrice: string }[];
};

export async function getStrategyForEntry(teamAuctionEntryId: string): Promise<Strategy> {
  const [preferences, budgetTargets] = await Promise.all([
    prisma.auctionPlayerPreference.findMany({ where: { teamAuctionEntryId } }),
    prisma.auctionCategoryBudgetTarget.findMany({ where: { teamAuctionEntryId } }),
  ]);

  return {
    mustHaveIds: preferences.filter((p) => p.type === "MUST_HAVE").map((p) => p.auctionPlayerId),
    avoidIds: preferences.filter((p) => p.type === "AVOID").map((p) => p.auctionPlayerId),
    budgetTargets: budgetTargets.map((t) => ({
      categoryId: t.categoryId,
      targetAvgPrice: String(t.targetAvgPrice),
    })),
  };
}

/**
 * Wipe-and-replace, same pattern as preAuctionDraft.service.ts's submitDraft —
 * editable any time before the auction concludes, including live during
 * BIDDING, so a manager can adjust must-haves/avoids/budget targets as the
 * room evolves (a rival's roster becomes clearer, a target already sold,
 * etc.) rather than being locked into a pre-auction snapshot.
 */
export async function saveStrategy(
  teamAuctionEntryId: string,
  mustHaveIds: string[],
  avoidIds: string[],
  budgetTargets: StrategyBudgetTargetInput[],
  actorUserId: string
) {
  const entry = await prisma.teamAuctionEntry.findUnique({
    where: { id: teamAuctionEntryId },
    include: { auction: true },
  });
  if (!entry) throw new ValidationError("Team auction entry not found");

  if (entry.auction.status === "COMPLETED") {
    throw new InvalidStateTransitionError("Cannot change strategy once the auction has concluded");
  }

  const mustHaveSet = new Set(mustHaveIds);
  const avoidSet = new Set(avoidIds);
  if (mustHaveIds.some((id) => avoidSet.has(id))) {
    throw new ValidationError("A player cannot be both a must-have and an avoid");
  }

  const playerIds = Array.from(new Set([...mustHaveSet, ...avoidSet]));
  if (playerIds.length > 0) {
    const validPlayers = await prisma.auctionPlayer.findMany({
      where: { id: { in: playerIds }, auctionId: entry.auctionId },
      select: { id: true },
    });
    if (validPlayers.length !== playerIds.length) {
      throw new ValidationError("One or more selected players do not belong to this auction");
    }
  }

  const categoryIds = Array.from(new Set(budgetTargets.map((t) => t.categoryId)));
  if (categoryIds.length > 0) {
    const validCategories = await prisma.auctionCategory.findMany({
      where: { id: { in: categoryIds }, auctionId: entry.auctionId },
      select: { id: true },
    });
    if (validCategories.length !== categoryIds.length) {
      throw new ValidationError("One or more categories do not belong to this auction");
    }
  }
  if (categoryIds.length !== budgetTargets.length) {
    throw new ValidationError("A category can only have one budget target");
  }
  for (const target of budgetTargets) {
    // 0 is allowed and meaningful — computeBidGuidance treats it as "don't
    // pay above base price" for a must-have and "pass on this category
    // entirely" for anything else, a real "spend nothing more here"
    // strategy, not a nonsensical value. Only negative is rejected.
    if (target.targetAvgPrice < 0) {
      throw new ValidationError("Budget target cannot be negative");
    }
  }

  await prisma.$transaction(async (tx) => {
    const existingPreferences = await tx.auctionPlayerPreference.findMany({ where: { teamAuctionEntryId } });
    const existingBudgetTargets = await tx.auctionCategoryBudgetTarget.findMany({ where: { teamAuctionEntryId } });

    await tx.auctionPlayerPreference.deleteMany({ where: { teamAuctionEntryId } });
    const preferenceRows = [
      ...mustHaveIds.map((auctionPlayerId) => ({
        teamAuctionEntryId,
        auctionPlayerId,
        type: "MUST_HAVE" as const,
      })),
      ...avoidIds.map((auctionPlayerId) => ({
        teamAuctionEntryId,
        auctionPlayerId,
        type: "AVOID" as const,
      })),
    ];
    if (preferenceRows.length > 0) {
      await tx.auctionPlayerPreference.createMany({ data: preferenceRows });
    }

    await tx.auctionCategoryBudgetTarget.deleteMany({ where: { teamAuctionEntryId } });
    if (budgetTargets.length > 0) {
      await tx.auctionCategoryBudgetTarget.createMany({
        data: budgetTargets.map((t) => ({
          teamAuctionEntryId,
          categoryId: t.categoryId,
          targetAvgPrice: t.targetAvgPrice,
        })),
      });
    }

    await writeAuditLog(tx, {
      entityType: "TeamAuctionEntry",
      entityId: teamAuctionEntryId,
      auctionId: entry.auctionId,
      action: "STRATEGY_SAVED",
      actorUserId,
      before: {
        mustHaveCount: existingPreferences.filter((p) => p.type === "MUST_HAVE").length,
        avoidCount: existingPreferences.filter((p) => p.type === "AVOID").length,
        budgetTargetCount: existingBudgetTargets.length,
      },
      after: {
        mustHaveCount: mustHaveIds.length,
        avoidCount: avoidIds.length,
        budgetTargetCount: budgetTargets.length,
      },
    });
  });
}

/**
 * Set (or clear, when `type` is null) this manager's MUST_HAVE/AVOID tag on
 * one player — a single upsert/delete, same shape as
 * upsertCategoryBudgetTarget below, so the Wish list picker can autosave
 * one player at a time (matching Predictions' autosave pattern) instead of
 * batching every toggle behind saveStrategy's whole-form wipe-and-replace.
 * A player's type is one field on one unique [entry, player] row, so
 * must-have and avoid are mutually exclusive by construction — no separate
 * cross-check needed the way saveStrategy's bulk arrays require.
 */
export async function upsertPlayerPreference(
  teamAuctionEntryId: string,
  auctionPlayerId: string,
  type: "MUST_HAVE" | "AVOID" | null,
  actorUserId: string
) {
  const entry = await prisma.teamAuctionEntry.findUnique({
    where: { id: teamAuctionEntryId },
    include: { auction: true },
  });
  if (!entry) throw new ValidationError("Team auction entry not found");

  if (entry.auction.status === "COMPLETED") {
    throw new InvalidStateTransitionError("Cannot change strategy once the auction has concluded");
  }

  const player = await prisma.auctionPlayer.findFirst({
    where: { id: auctionPlayerId, auctionId: entry.auctionId },
    include: { player: true },
  });
  if (!player) throw new ValidationError("Player does not belong to this auction");

  const existing = await prisma.auctionPlayerPreference.findUnique({
    where: { teamAuctionEntryId_auctionPlayerId: { teamAuctionEntryId, auctionPlayerId } },
  });

  if (type == null) {
    if (!existing) return;
    await prisma.$transaction(async (tx) => {
      await tx.auctionPlayerPreference.deleteMany({ where: { teamAuctionEntryId, auctionPlayerId } });
      await writeAuditLog(tx, {
        entityType: "TeamAuctionEntry",
        entityId: teamAuctionEntryId,
        auctionId: entry.auctionId,
        action: "PLAYER_PREFERENCE_REMOVED",
        actorUserId,
        before: { player: player.player.name, type: existing.type },
      });
    });
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.auctionPlayerPreference.upsert({
      where: { teamAuctionEntryId_auctionPlayerId: { teamAuctionEntryId, auctionPlayerId } },
      create: { teamAuctionEntryId, auctionPlayerId, type },
      update: { type },
    });
    await writeAuditLog(tx, {
      entityType: "TeamAuctionEntry",
      entityId: teamAuctionEntryId,
      auctionId: entry.auctionId,
      action: "PLAYER_PREFERENCE_SET",
      actorUserId,
      before: existing ? { player: player.player.name, type: existing.type } : null,
      after: { player: player.player.name, type },
    });
  });
}

/**
 * Set (or clear, when `targetAvgPrice` is null) this manager's budget
 * target for one category — a single upsert/delete, same shape as
 * rivalCategoryEstimate.service.ts's upsertRivalCategoryEstimate, so the
 * "My estimates" grid can edit one cell at a time (including the manager's
 * own row) without wiping every other category's target the way
 * saveStrategy's whole-form wipe-and-replace would.
 */
export async function upsertCategoryBudgetTarget(
  teamAuctionEntryId: string,
  categoryId: string,
  targetAvgPrice: number | null,
  actorUserId: string
) {
  const entry = await prisma.teamAuctionEntry.findUnique({
    where: { id: teamAuctionEntryId },
    include: { auction: true },
  });
  if (!entry) throw new ValidationError("Team auction entry not found");

  if (entry.auction.status === "COMPLETED") {
    throw new InvalidStateTransitionError("Cannot change strategy once the auction has concluded");
  }

  const category = await prisma.auctionCategory.findFirst({
    where: { id: categoryId, auctionId: entry.auctionId },
  });
  if (!category) throw new ValidationError("Category does not belong to this auction");

  const existing = await prisma.auctionCategoryBudgetTarget.findUnique({
    where: { teamAuctionEntryId_categoryId: { teamAuctionEntryId, categoryId } },
  });

  if (targetAvgPrice == null) {
    if (!existing) return;
    await prisma.$transaction(async (tx) => {
      await tx.auctionCategoryBudgetTarget.deleteMany({ where: { teamAuctionEntryId, categoryId } });
      await writeAuditLog(tx, {
        entityType: "TeamAuctionEntry",
        entityId: teamAuctionEntryId,
        auctionId: entry.auctionId,
        action: "BUDGET_TARGET_REMOVED",
        actorUserId,
        before: { category: category.name, targetAvgPrice: existing.targetAvgPrice.toString() },
      });
    });
    return;
  }

  // 0 is allowed and meaningful — see saveStrategy's identical check for why.
  if (targetAvgPrice < 0) throw new ValidationError("Budget target cannot be negative");

  await prisma.$transaction(async (tx) => {
    await tx.auctionCategoryBudgetTarget.upsert({
      where: { teamAuctionEntryId_categoryId: { teamAuctionEntryId, categoryId } },
      create: { teamAuctionEntryId, categoryId, targetAvgPrice },
      update: { targetAvgPrice },
    });
    await writeAuditLog(tx, {
      entityType: "TeamAuctionEntry",
      entityId: teamAuctionEntryId,
      auctionId: entry.auctionId,
      action: "BUDGET_TARGET_SAVED",
      actorUserId,
      before: existing ? { category: category.name, targetAvgPrice: existing.targetAvgPrice.toString() } : null,
      after: { category: category.name, targetAvgPrice: targetAvgPrice.toString() },
    });
  });
}
