// One-off analysis of the real Dec 16, 2026 IPL 2027 auction results
// (backfilled via apply-real-ipl2027-auction-results.ts) — not part of the
// idempotent foundation/mini-auction/strategy chain. See
// docs/IPL2027_STRATEGY_VS_REAL_RESULTS.md for the companion strategy-vs-
// reality analysis; this script covers category/role price inflation.
import "dotenv/config";
import { REAL_SOLD_RESULTS } from "./apply-real-ipl2027-auction-results";
import { OPEN_POOL_PLAYERS, MINI_AUCTION_CATEGORIES } from "./mock-ipl2027-data";

const basePriceByCategory = new Map(MINI_AUCTION_CATEGORIES.map((c) => [c.name, c.basePrice]));
const poolByName = new Map(OPEN_POOL_PLAYERS.map((p) => [p.name, p]));

type Row = {
  name: string;
  team: string;
  priceLakh: number;
  category: string;
  position: string;
  nationality: string;
  basePrice: number;
  premiumMultiple: number;
};

const rows: Row[] = [];
for (const r of REAL_SOLD_RESULTS) {
  const pool = poolByName.get(r.name);
  if (!pool) {
    console.warn(`No OPEN_POOL_PLAYERS entry for "${r.name}" — skipping from analysis`);
    continue;
  }
  const basePrice = basePriceByCategory.get(pool.category);
  if (basePrice == null) {
    console.warn(`No base price for category "${pool.category}" (${r.name}) — skipping`);
    continue;
  }
  rows.push({
    name: r.name,
    team: r.team,
    priceLakh: r.priceLakh,
    category: pool.category,
    position: pool.position,
    nationality: pool.nationality,
    basePrice,
    premiumMultiple: r.priceLakh / basePrice,
  });
}

function summarize<K extends string>(label: string, keyFn: (r: Row) => K) {
  const groups = new Map<K, Row[]>();
  for (const r of rows) {
    const k = keyFn(r);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  console.log(`\n=== ${label} ===`);
  for (const [key, group] of groups) {
    const totalSpend = group.reduce((s, r) => s + r.priceLakh, 0);
    const avgPrice = totalSpend / group.length;
    const avgPremium = group.reduce((s, r) => s + r.premiumMultiple, 0) / group.length;
    console.log(
      `  ${key}: n=${group.length} totalSpend=${totalSpend}L avgPrice=${avgPrice.toFixed(1)}L avgPremiumOverBase=${avgPremium.toFixed(2)}x`
    );
  }
}

console.log(`Total sold (with category data): ${rows.length} of ${REAL_SOLD_RESULTS.length}`);
console.log(`Total real spend: ${rows.reduce((s, r) => s + r.priceLakh, 0)}L`);

summarize("By category (tier)", (r) => r.category as any);
summarize("By role", (r) => r.position as any);
summarize("Overseas vs domestic", (r) => (r.nationality === "India" ? "India" : "Overseas") as any);
summarize("By buying team", (r) => r.team as any);

console.log("\n=== Biggest premiums over base price (top 10) ===");
const topPremiums = [...rows].sort((a, b) => b.premiumMultiple - a.premiumMultiple).slice(0, 10);
for (const r of topPremiums) {
  console.log(`  ${r.name} (${r.category}, base ${r.basePrice}L) -> ${r.team} @ ${r.priceLakh}L = ${r.premiumMultiple.toFixed(1)}x`);
}

console.log("\n=== Smallest premiums (sold near/at base price, bottom 10) ===");
const bottomPremiums = [...rows].sort((a, b) => a.premiumMultiple - b.premiumMultiple).slice(0, 10);
for (const r of bottomPremiums) {
  console.log(`  ${r.name} (${r.category}, base ${r.basePrice}L) -> ${r.team} @ ${r.priceLakh}L = ${r.premiumMultiple.toFixed(1)}x`);
}
