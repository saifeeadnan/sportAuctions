import { describe, it, expect, beforeEach } from "vitest";
import { resetDb } from "../helpers/resetDb";
import { createAuctionReadyFixture } from "../helpers/fixtures";
import { prisma } from "@/lib/prisma";
import { createAuction, openPreAuction, lockPreAuction, startBidding } from "@/lib/services/auction.service";
import { adminAssignPlayer, selectNextPlayer, placeBid, recordSale, concludeAuction } from "@/lib/services/bidding.service";
import { getOrCreateHighlightsToken } from "@/lib/services/auctionHighlights.service";
import { getAuctionReplay } from "@/lib/services/auctionReplay.service";

beforeEach(resetDb);

/**
 * A concluded, two-category auction: "Contested Player" (Gold, sold 500,
 * Team 1) goes through two real bids (selectNextPlayer + placeBid x2 +
 * recordSale) so it has a real bid race worth replaying; "Quiet Player"
 * (Gold, sold 100, Team 1) and "Base Player" (Silver, sold 50, Team 2) are
 * direct adminAssignPlayer sales with 0 real bids; "Unsold Player" (Silver)
 * is left unassigned so concludeAuction flips it to UNSOLD.
 */
async function buildReplayFixture() {
  const fx = await createAuctionReadyFixture({
    playerNames: ["Contested Player", "Quiet Player", "Base Player", "Unsold Player"],
    teamNames: ["Team 1", "Team 2"],
    squadSize: 3,
  });
  const byName = (name: string) => fx.players.find((p) => p.name === name)!;
  const contestedPlayer = byName("Contested Player");
  const quietPlayer = byName("Quiet Player");
  const basePlayer = byName("Base Player");

  const auction = await createAuction({
    tournamentId: fx.tournament.id,
    name: "Replay Auction",
    teamBudget: 2000,
    createdById: fx.admin.id,
    categories: [
      { name: "Gold", basePrice: 100 },
      { name: "Silver", basePrice: 50 },
    ],
    playerAssignments: [
      { playerId: contestedPlayer.id, categoryName: "Gold" },
      { playerId: quietPlayer.id, categoryName: "Gold" },
      { playerId: basePlayer.id, categoryName: "Silver" },
      { playerId: byName("Unsold Player").id, categoryName: "Silver" },
    ],
  });

  await openPreAuction(auction.id, fx.admin.id);
  await lockPreAuction(auction.id, true, fx.admin.id);
  await startBidding(auction.id, fx.admin.id);

  const team1Entry = await prisma.teamAuctionEntry.findFirstOrThrow({
    where: { auctionId: auction.id, team: { name: "Team 1" } },
  });
  const team2Entry = await prisma.teamAuctionEntry.findFirstOrThrow({
    where: { auctionId: auction.id, team: { name: "Team 2" } },
  });

  const contestedAP = await prisma.auctionPlayer.findFirstOrThrow({
    where: { auctionId: auction.id, playerId: contestedPlayer.id },
  });
  const quietAP = await prisma.auctionPlayer.findFirstOrThrow({
    where: { auctionId: auction.id, playerId: quietPlayer.id },
  });
  const baseAP = await prisma.auctionPlayer.findFirstOrThrow({
    where: { auctionId: auction.id, playerId: basePlayer.id },
  });

  await selectNextPlayer(auction.id, contestedAP.id);
  await placeBid(auction.id, contestedAP.id, team2Entry.id, 300);
  await prisma.auctionPlayer.update({ where: { id: contestedAP.id }, data: { bidCooldownUntil: null } });
  await placeBid(auction.id, contestedAP.id, team1Entry.id, 500);
  await recordSale(auction.id, contestedAP.id, team1Entry.id, 500, fx.admin.id);
  await adminAssignPlayer(auction.id, quietAP.id, team1Entry.id, 100, fx.admin.id);
  await adminAssignPlayer(auction.id, baseAP.id, team2Entry.id, 50, fx.admin.id);

  await concludeAuction(auction.id, fx.admin.id);

  return { auction, adminId: fx.admin.id };
}

describe("getAuctionReplay", () => {
  it("returns null for an unknown token", async () => {
    expect(await getAuctionReplay("does-not-exist")).toBeNull();
  });

  it("returns null for an auction that hasn't concluded", async () => {
    const fx = await createAuctionReadyFixture({
      playerNames: ["Player"],
      teamNames: ["Team 1"],
      squadSize: 1,
    });
    const auction = await createAuction({
      tournamentId: fx.tournament.id,
      name: "Auction",
      teamBudget: 1000,
      createdById: fx.admin.id,
      categories: [{ name: "Regular", basePrice: 100 }],
      playerAssignments: fx.players.map((p) => ({ playerId: p.id, categoryName: "Regular" })),
    });
    await openPreAuction(auction.id, fx.admin.id);
    await lockPreAuction(auction.id, true, fx.admin.id);
    await startBidding(auction.id, fx.admin.id);
    // A highlightsToken can't normally even exist pre-completion, but
    // getAuctionReplay's own COMPLETED check is what's under test here —
    // set one directly to isolate that check from token creation.
    await prisma.auction.update({ where: { id: auction.id }, data: { highlightsToken: "manual-token" } });

    expect(await getAuctionReplay("manual-token")).toBeNull();
  });

  it("splits sales into featuredSales (>1 real bid) and otherSales (0-1 bids), ordered by real sale sequence", async () => {
    const { auction } = await buildReplayFixture();
    const token = await getOrCreateHighlightsToken(auction.id);

    const replay = await getAuctionReplay(token);
    expect(replay).not.toBeNull();
    expect(replay!.soldCount).toBe(3);
    expect(replay!.unsoldCount).toBe(1);
    expect(replay!.unresolvedCount).toBe(0);

    expect(replay!.featuredSales).toEqual([
      {
        playerName: "Contested Player",
        photoUrl: null,
        categoryName: "Gold",
        teamName: "Team 1",
        price: "500",
        bids: [
          { teamName: "Team 2", amount: "300" },
          { teamName: "Team 1", amount: "500" },
        ],
        bidsByTeam: [
          { teamName: "Team 2", count: 1 },
          { teamName: "Team 1", count: 1 },
        ],
        // Team 2 hasn't sold anything yet at this point — its own true
        // pre-first-sale starting budget (2000 minus whatever its manager
        // slot cost, here 0) is shown, not Team 1's post-sale value, which
        // is lower precisely because it already spent 500 here (and has a
        // nonzero manager slot cost of its own, hence 1450 rather than the
        // naively-expected 1500 = 2000 - 500 - 100 remaining-to-spend).
        teamsBudgetAfter: [
          { teamName: "Team 2", remaining: "1950" },
          { teamName: "Team 1", remaining: "1450" },
        ],
      },
    ]);

    expect(replay!.otherSales).toEqual([
      {
        playerName: "Quiet Player",
        photoUrl: null,
        categoryName: "Gold",
        teamName: "Team 1",
        price: "100",
        bids: [],
        bidsByTeam: [],
        teamsBudgetAfter: [
          { teamName: "Team 2", remaining: "1950" },
          { teamName: "Team 1", remaining: "1350" },
        ],
      },
      {
        playerName: "Base Player",
        photoUrl: null,
        categoryName: "Silver",
        teamName: "Team 2",
        price: "50",
        bids: [],
        bidsByTeam: [],
        teamsBudgetAfter: [
          { teamName: "Team 2", remaining: "1900" },
          { teamName: "Team 1", remaining: "1350" },
        ],
      },
    ]);

    // Sale order here happens to match price descending too (Contested
    // Player, the highest price, was also sold first) — the next test
    // below uses a fixture where real order and price order disagree, to
    // actually distinguish the two.
    const soldOrder = [...replay!.featuredSales, ...replay!.otherSales].map((s) => s.playerName);
    expect(soldOrder).toEqual(["Contested Player", "Quiet Player", "Base Player"]);
  });

  it("orders sales by the real sale sequence (soldAt), not by price, when the two disagree", async () => {
    const fx = await createAuctionReadyFixture({
      playerNames: ["Cheap First", "Pricey Second"],
      teamNames: ["Team 1"],
      squadSize: 5,
    });
    const auction = await createAuction({
      tournamentId: fx.tournament.id,
      name: "Order Auction",
      teamBudget: 2000,
      createdById: fx.admin.id,
      categories: [{ name: "Regular", basePrice: 50 }],
      playerAssignments: fx.players.map((p) => ({ playerId: p.id, categoryName: "Regular" })),
    });
    await openPreAuction(auction.id, fx.admin.id);
    await lockPreAuction(auction.id, true, fx.admin.id);
    await startBidding(auction.id, fx.admin.id);

    const team1Entry = await prisma.teamAuctionEntry.findFirstOrThrow({
      where: { auctionId: auction.id, team: { name: "Team 1" } },
    });
    const cheapAP = await prisma.auctionPlayer.findFirstOrThrow({
      where: { auctionId: auction.id, player: { name: "Cheap First" } },
    });
    const priceyAP = await prisma.auctionPlayer.findFirstOrThrow({
      where: { auctionId: auction.id, player: { name: "Pricey Second" } },
    });

    // Sell the cheap player first, the pricey one second — real order is
    // the reverse of price-descending order.
    await adminAssignPlayer(auction.id, cheapAP.id, team1Entry.id, 50, fx.admin.id);
    await adminAssignPlayer(auction.id, priceyAP.id, team1Entry.id, 500, fx.admin.id);
    await concludeAuction(auction.id, fx.admin.id);
    const token = await getOrCreateHighlightsToken(auction.id);

    const replay = await getAuctionReplay(token);
    expect(replay!.otherSales.map((s) => s.playerName)).toEqual(["Cheap First", "Pricey Second"]);
  });

  it("lists every team's budget largest-remaining-first, using the flat teamBudget for a team that never wins a single player", async () => {
    const fx = await createAuctionReadyFixture({
      playerNames: ["Only Sale"],
      teamNames: ["Big Spender", "Idle Team"],
      squadSize: 3,
    });
    const auction = await createAuction({
      tournamentId: fx.tournament.id,
      name: "Three Team Auction",
      teamBudget: 1000,
      createdById: fx.admin.id,
      categories: [{ name: "Regular", basePrice: 50 }],
      playerAssignments: fx.players.map((p) => ({ playerId: p.id, categoryName: "Regular" })),
    });
    await openPreAuction(auction.id, fx.admin.id);
    await lockPreAuction(auction.id, true, fx.admin.id);
    await startBidding(auction.id, fx.admin.id);

    const bigSpenderEntry = await prisma.teamAuctionEntry.findFirstOrThrow({
      where: { auctionId: auction.id, team: { name: "Big Spender" } },
    });
    const onlySaleAP = await prisma.auctionPlayer.findFirstOrThrow({
      where: { auctionId: auction.id, player: { name: "Only Sale" } },
    });
    await adminAssignPlayer(auction.id, onlySaleAP.id, bigSpenderEntry.id, 600, fx.admin.id);
    await concludeAuction(auction.id, fx.admin.id);
    const token = await getOrCreateHighlightsToken(auction.id);

    const replay = await getAuctionReplay(token);
    const sale = replay!.otherSales[0];
    expect(sale.teamsBudgetAfter.map((t) => t.teamName)).toEqual(["Idle Team", "Big Spender"]);
    expect(Number(sale.teamsBudgetAfter[0].remaining)).toBeGreaterThan(Number(sale.teamsBudgetAfter[1].remaining));
    // "Idle Team" never won a player — its own true starting budget can't be
    // reconstructed from a sale, so it shows the auction's flat teamBudget.
    expect(sale.teamsBudgetAfter[0]).toEqual({ teamName: "Idle Team", remaining: "1000" });
  });

  it("reports unresolvedCount for players left AVAILABLE when COMPLETED status is set directly (bypassing concludeAuction)", async () => {
    const fx = await createAuctionReadyFixture({
      playerNames: ["Sold Player", "Untouched Player"],
      teamNames: ["Team 1"],
      squadSize: 2,
    });
    const auction = await createAuction({
      tournamentId: fx.tournament.id,
      name: "Partial Auction",
      teamBudget: 1000,
      createdById: fx.admin.id,
      categories: [{ name: "Regular", basePrice: 100 }],
      playerAssignments: fx.players.map((p) => ({ playerId: p.id, categoryName: "Regular" })),
    });
    await openPreAuction(auction.id, fx.admin.id);
    await lockPreAuction(auction.id, true, fx.admin.id);
    await startBidding(auction.id, fx.admin.id);

    const team1Entry = await prisma.teamAuctionEntry.findFirstOrThrow({
      where: { auctionId: auction.id, team: { name: "Team 1" } },
    });
    const soldAP = await prisma.auctionPlayer.findFirstOrThrow({
      where: { auctionId: auction.id, player: { name: "Sold Player" } },
    });
    await adminAssignPlayer(auction.id, soldAP.id, team1Entry.id, 100, fx.admin.id);

    // Bypass concludeAuction (which would UNSOLD "Untouched Player") —
    // exactly the pattern used for a backfilled historical auction.
    await prisma.auction.update({
      where: { id: auction.id },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    const token = await getOrCreateHighlightsToken(auction.id);

    const replay = await getAuctionReplay(token);
    expect(replay!.soldCount).toBe(1);
    expect(replay!.unsoldCount).toBe(0);
    expect(replay!.unresolvedCount).toBe(1);
  });
});
