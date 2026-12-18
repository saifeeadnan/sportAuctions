// Data for the "IPL 2027 Mock Season" — grounded in the REAL Dec 16, 2026
// mini auction (BCCI/IPL brand it "IPL 2027" for the season it stocks, same
// convention as the real "IPL 2026 auction" having happened Dec 2025 — see
// the plan file for the full research trail/sources). Built in real passes,
// all zero-invented-data:
// 1. ROSTER_PLAYERS (183 players — 184 real retentions/trades, minus Marco
//    Jansen's Nov 30, 2026 IPL retirement, see the Punjab Kings section
//    below): every team's COMPLETE real current roster
//    — confirmed via the official iplt20.com retention announcement
//    (https://www.iplt20.com/news/article/tata-ipl-2027-player-retentions-announced),
//    cross-checked against mykhel.com's independent consolidated list. Name
//    counts match the real per-team totals exactly. Includes the 14 real
//    Dec 2026 trades (tagged `source: "trade"`) and a handful of players
//    whose team changed via an earlier, already-settled trade before this
//    cycle (e.g. Sanju Samson to CSK, Ravindra Jadeja to RR, Ravi Bishnoi to
//    RR — all confirmed via a follow-up search, not assumed).
// 2. OPEN_POOL_PLAYERS (281 players — 282 originally published, minus Jake
//    Fraser-McGurk's Dec 2026 PSL-driven withdrawal, see below): the REAL,
//    FINAL IPL 2027 auction
//    register — superseding this module's earlier 76-player draft (which was
//    only the top 5 published base-price tiers of the original 1,220-player
//    registration list). The official list released Dec 3, 2026; sourced via
//    khelnow.com's full 282-row table (name, set, country, role, base price),
//    cross-checked against cricketdream.in's independent breakdown — both
//    agree on every named tier (all 25 Marquee names, all 7 Elite, both
//    Premium, the 12 capped Indians, etc.). Real base-price tiers: 200/150/
//    125/100/75/50/40/30 lakh (25/7/2/16/26/6/4/196 players) — matches this
//    module's existing MINI_AUCTION_CATEGORIES ladder exactly once the
//    (never-real) 20-lakh "Uncapped" tier is dropped, see below. A handful of
//    players present in the OLD 76-name draft are NOT in the real final
//    register (opted out/not registered this cycle) — e.g. David Warner,
//    Jonny Bairstow, Rahmanullah Gurbaz, Jhye Richardson, Kyle Mayers — see
//    TEAM_STRATEGIES below for how each affected team's mustHave/avoid was
//    updated once its real target disappeared.
//
// Reuses TEAMS (slugs/names/logos unchanged) from the 2025-cycle module.
// This cycle's own category ladder (MINI_AUCTION_CATEGORIES, below) is used
// for everything auction-related instead of the 2025 CATEGORIES module.
import { TEAMS } from "./mock-ipl-data";

export { TEAMS };

export const TOURNAMENT_NAME = "IPL 2027 Mock Season";
export const ROSTER_NAME = "IPL 2027 Mock Player Pool";
// Not calling this an "auction" in the UI-facing name — mechanically it must
// be one Auction row (this app has no "roster without an auction" concept),
// but no bidding happens on anything here: every player is admin-assigned at
// start, and there are deliberately zero AVAILABLE lots (the real open-
// auction pool isn't published yet — see the plan file's "Open design
// question" and the mega/mini scripts for what adding the real pool later
// should look like).
/** ONE unified auction — a team's existing roster (retentions + trades) and
 * the live mini-auction pool are the SAME squad, not two separate things
 * (caught by the user: splitting them into two Auction rows meant a team's
 * slotsFilled/budgetRemaining in the live auction didn't account for players
 * they already had). ROSTER_PLAYERS below are admin-assigned (SOLD) at this
 * auction's start; OPEN_POOL_PLAYERS are left AVAILABLE — one auction, one
 * consistent squad view. */
export const MINI_AUCTION_NAME = "IPL 2027 Mini Auction";

export const SQUAD_SIZE = 25; // real reported max squad size this cycle — confirmed: every
// team's (current roster + open slots) in the official iplt20.com snapshot sums to exactly 25.

// This app's Auction.teamBudget is ONE uniform number shared by every team
// at creation (confirmed directly against lib/services/auction.service.ts —
// createAuction takes a single teamBudget, and the only post-creation
// adjustment path, updateAuctionTeamSettings, applies one uniform delta to
// every team, by design: "there's no per-team spend history to preserve").
// So a team's REAL reported remaining purse (see REAL_REMAINING_PURSE_LAKH
// below) can't be set as each team's literal starting budget — the real
// figure also only covers the *open-auction* portion of each team's season,
// not what they've already spent on the retained/traded players below, so
// using it directly would double-count anyway. Instead every team starts
// from the same normalized TEAM_BUDGET, sized comfortably above the
// costliest team's known real spend (Mumbai Indians: 7500L across 5
// players) PLUS enough headroom left over for real live bidding against the
// open pool below — reusing the 2025 mega auction's own scale (12000L) for
// that reason. The resulting budgetRemaining per team will NOT equal their
// real reported remaining purse — that real figure is kept separately below
// purely for reference/display, not as live budget state.
export const TEAM_BUDGET = 12000;

/** Merged real base-price ladder for this cycle: the 5 tiers confirmed by
 * cricketaddictor.com (sourced from the official BCCI auction register) —
 * https://cricketaddictor.com/cricket-news/ipl-2027-full-list-of-registered-players-ben-stokes-and-shai-hope-among-big-names-466419/
 * — merged with the 2025-cycle ladder's remaining lower tiers (C-Tier down
 * to Uncapped), reused here only because ROSTER_PLAYERS' categories below
 * were assigned from that ladder before this cycle's own tiers were found,
 * and every tier name they share (Marquee/Elite/A-Tier/B-Tier) has the
 * IDENTICAL basePrice in both ladders — no conflict, nothing invented twice.
 * "Premium" (₹1.25cr) is the one real tier this cycle has that the 2025
 * ladder didn't, sitting between Elite (150L) and A-Tier (100L). The lower
 * tiers (C-Tier and below) have no real players in them this cycle — only
 * carried forward so mock-ipl-data.ts's E-Tier/Uncapped category names used
 * on a couple of ROSTER_PLAYERS entries (traded-in squad players, not pool
 * players) keep resolving to a valid category. */
export const MINI_AUCTION_CATEGORIES = [
  { name: "Marquee", basePrice: 200, bidIncrement: 50 },
  { name: "Elite", basePrice: 150, bidIncrement: 25 },
  { name: "Premium", basePrice: 125, bidIncrement: 25 },
  { name: "A-Tier", basePrice: 100, bidIncrement: 25 },
  { name: "B-Tier", basePrice: 75, bidIncrement: 10 },
  { name: "C-Tier", basePrice: 50, bidIncrement: 10 },
  { name: "D-Tier", basePrice: 40, bidIncrement: 10 },
  { name: "E-Tier", basePrice: 30, bidIncrement: 5 },
];

/** Each team's REAL reported remaining purse for the open-auction portion of
 * this cycle (crore converted to lakh), for reference/display only — NOT
 * used as the mock auction's actual budget (see TEAM_BUDGET above for why).
 * SOURCE (authoritative, supersedes earlier estimates from secondary
 * sources): the official iplt20.com article "1,220 players feature on
 * Auction Register for TATA IPL 2027 Player Auction" —
 * https://www.iplt20.com/news/article/1-220-players-feature-on-auction-register-for-tata-ipl-2027-player-auction
 * This also confirmed PBKS's figure (18.60cr) exactly matches what had been
 * DERIVED here as an estimate before this article was found, and resolved
 * the earlier SRH conflict (40.15cr, not 35.15cr) in favor of what was
 * already chosen. MI's figure changed from an earlier secondary-source
 * estimate (32.60cr) to this article's 30.25cr.
 */
export const REAL_REMAINING_PURSE_LAKH: Record<string, number> = {
  lsg: 4745,
  kkr: 4165,
  dc: 3950,
  srh: 4015,
  // +600L (Cricbuzz: "6 additional crores") for Liam Livingstone's Dec 2026
  // retirement, same treatment as the other real post-publication changes.
  csk: 3405,
  rr: 2705,
  mi: 3025,
  rcb: 1415,
  gt: 905,
  pbks: 1860,
};

/** Official per-team snapshot from the same iplt20.com article as above —
 * each team's REAL current roster size and overseas-player count (not just
 * the handful we have individual names for), and confirms every team's
 * (players + openSlots) sums to exactly 25 — i.e. SQUAD_SIZE=25 above is the
 * real, confirmed target for every team, not an approximation. spentCr is
 * each team's real total spend so far on their current roster (aggregate
 * only, not broken out per player). The article states the final Auction
 * List / player sets (the actual pool that goes under the hammer) releases
 * Friday, Dec 4, 2026 — re-check this source then for the real pool. */
export const OFFICIAL_TEAM_SNAPSHOT: Record<
  string,
  { players: number; overseas: number; spentCr: number; openSlots: number; overseasSlots: number }
> = {
  // players/overseas/openSlots/overseasSlots updated for Liam Livingstone's
  // Dec 2026 retirement (see the "Chennai Super Kings (18 — see note)"
  // comment above ROSTER_PLAYERS) — his vacated slot was an overseas one.
  csk: { players: 18, overseas: 5, spentCr: 101.95, openSlots: 7, overseasSlots: 3 },
  dc: { players: 16, overseas: 4, spentCr: 90.5, openSlots: 9, overseasSlots: 4 },
  gt: { players: 22, overseas: 6, spentCr: 121.25, openSlots: 3, overseasSlots: 2 },
  kkr: { players: 17, overseas: 5, spentCr: 88.35, openSlots: 8, overseasSlots: 3 },
  // players/overseas/openSlots/overseasSlots updated for Mitchell Marsh's
  // Dec 2026 IPL retirement (see the "Lucknow Super Giants (17 — see note)"
  // comment above ROSTER_PLAYERS) — same treatment as PBKS's Jansen
  // retirement. spentCr is left as-is (sourced from the official snapshot
  // independently of our own roster cost fields, same reasoning as PBKS).
  lsg: { players: 17, overseas: 4, spentCr: 82.55, openSlots: 8, overseasSlots: 4 },
  mi: { players: 16, overseas: 6, spentCr: 99.75, openSlots: 9, overseasSlots: 2 },
  // players/overseas/openSlots/overseasSlots updated for Marco Jansen's Nov
  // 30, 2026 retirement (see the "Punjab Kings (18 — see note)" comment
  // above ROSTER_PLAYERS) — his vacated slot was an overseas one, and
  // ESPNcricinfo's own Dec 2026 preview independently hedges the same way
  // ("likely to be three overseas slots" pending confirmation). spentCr is
  // left as-is — the real ₹7cr already spent on Jansen, not yet confirmed
  // refunded (see REAL_REMAINING_PURSE_LAKH's pbks comment).
  pbks: { players: 18, overseas: 5, spentCr: 111.4, openSlots: 7, overseasSlots: 3 },
  rcb: { players: 20, overseas: 7, spentCr: 115.85, openSlots: 5, overseasSlots: 1 },
  rr: { players: 19, overseas: 5, spentCr: 102.95, openSlots: 6, overseasSlots: 3 },
  srh: { players: 18, overseas: 5, spentCr: 89.85, openSlots: 7, overseasSlots: 3 },
};

export type RosterPlayerSource =
  | "2025-retention-cost" // same player, same real cost, repeated from the 2025 mega auction's documented retention (team may have changed since via an earlier, already-settled trade — e.g. Samson/CSK, Jadeja/RR, Bishnoi/RR)
  | "2025-auction-price" // same player, same real cost, but their 2025 figure was a live AUCTION purchase price, not a retention (e.g. Shreyas Iyer's real ₹26.75cr PBKS buy)
  | "trade" // real, reported trade valuation for this specific Dec 2026 move
  | "nominal"; // no real cost on record anywhere — set to the category's own base price, not a guess at a real figure

export type RosterPlayer = {
  teamSlug: string; // the team this player is on AFTER all Dec 2026 trades
  name: string;
  position: "Batsman" | "Bowler" | "All-rounder" | "Wicketkeeper";
  category: string; // one of MINI_AUCTION_CATEGORIES[].name
  costLakh: number;
  source: RosterPlayerSource;
  /** Only set when a trade moved this player here — the real team they left,
   * for documentation/traceability. */
  tradedFrom?: string;
  /** Sourced from iplt20.com's own team-assets API (confirmed working
   * pattern — see the plan file), visually verified one by one. Null for the
   * 3 players (Nathan Ellis, Jack Edwards, Sam Curran) whose URL resolved to
   * iplt20.com's generic fallback silhouette (confirmed via identical MD5
   * hash across all three) rather than a real photo — no real photo exists
   * for them on iplt20.com as of this research, so left unset rather than
   * storing a placeholder as if it were real. */
  photoUrl?: string;
};

/** All 184 real retained players league-wide (per-team counts confirmed
 * against the official iplt20.com snapshot — CSK 19, DC 16, GT 22, KKR 17,
 * LSG 18, MI 16, PBKS 19, RCB 20, RR 19, SRH 18). Costs: 2025-retention-cost/
 * 2025-auction-price values are copied verbatim from mock-ipl-data.ts's
 * RETAINED_PLAYERS or this session's own research (same real players, same
 * real documented number — occasionally now on a different team, via an
 * earlier already-settled trade, e.g. Sanju Samson to CSK, Ravindra Jadeja
 * and Ravi Bishnoi to RR); trade values are the real reported Dec 2026 trade
 * amounts; nominal values equal the assigned category's own base price
 * (MINI_AUCTION_CATEGORIES below) — for the ~155 players with no real cost
 * on record anywhere (this cycle's retentions weren't published with
 * per-player costs, only team aggregates), category is a reasonable
 * real-world-knowledge judgment call, not itself sourced. */
const IPLT20_ASSET = (path: string) => `https://www.iplt20.com/api/team-assets?pathname=${path}&brand=ipl`;
/** Below: real per-player photos sourced directly from each franchise's own
 * official website (confirmed server-rendered, not JS-injected, one page
 * fetch per team) — a better source than iplt20.com's own API for players it
 * doesn't cover. Not available for CSK (site 403s automated fetches), RCB or
 * LSG (both JS-render their roster; no photo URL is present in server HTML). */
const MI_ASSET = (id: number) => `https://www.mumbaiindians.com/static-assets/images/players/large/action-shots/${id}.png?v=4.16&w=400`;
const PBKS_ASSET = (id: number) => `https://www.punjabkingsipl.in/static-assets/images/players/${id}.png?v=6.72`;
const KKR_ASSET = (id: number) => `https://www.kkr.in/static-assets/images/players/${id}.png?v=112.14`;
const DC_ASSET = (id: number) => `https://www.delhicapitals.in/static-assets/images/players/ipl/${id}.png?v=2.74`;
const GT_ASSET = (id: number) => `https://www.gujarattitansipl.com/static-assets/images/players/${id}.png?v=6.83`;
const RR_ASSET = (id: number) => `https://www.rajasthanroyals.com/static-assets/images/players/${id}.png?v=7.96`;
const SRH_ASSET = (hash: string) => `https://d1zakxcsliwds.cloudfront.net/image-pool/${hash}.png`;

export const ROSTER_PLAYERS: RosterPlayer[] = [
  // ===== Royal Challengers Bengaluru (20) =====
  { teamSlug: "rcb", name: "Virat Kohli", position: "Batsman", category: "Marquee", costLakh: 2100, source: "2025-retention-cost", photoUrl: IPLT20_ASSET("player/8903/2138/13144.png") },
  { teamSlug: "rcb", name: "Rajat Patidar", position: "Batsman", category: "A-Tier", costLakh: 1000, source: "2025-retention-cost", photoUrl: IPLT20_ASSET("player/8903/2138/29333.png") },
  { teamSlug: "rcb", name: "Phil Salt", position: "Wicketkeeper", category: "A-Tier", costLakh: 100, source: "nominal", photoUrl: IPLT20_ASSET("player/8903/2138/28502.png") },
  { teamSlug: "rcb", name: "Tim David", position: "Batsman", category: "A-Tier", costLakh: 100, source: "nominal", photoUrl: IPLT20_ASSET("player/8903/2138/67369.png") },
  { teamSlug: "rcb", name: "Yash Dayal", position: "Bowler", category: "B-Tier", costLakh: 600, source: "2025-retention-cost" },
  { teamSlug: "rcb", name: "Josh Hazlewood", position: "Bowler", category: "Elite", costLakh: 150, source: "nominal" },
  { teamSlug: "rcb", name: "Bhuvneshwar Kumar", position: "Bowler", category: "A-Tier", costLakh: 100, source: "nominal" },
  { teamSlug: "rcb", name: "Venkatesh Iyer", position: "All-rounder", category: "A-Tier", costLakh: 100, source: "nominal" },
  { teamSlug: "rcb", name: "Krunal Pandya", position: "All-rounder", category: "B-Tier", costLakh: 75, source: "nominal" },
  { teamSlug: "rcb", name: "Jitesh Sharma", position: "Wicketkeeper", category: "B-Tier", costLakh: 75, source: "nominal" },
  { teamSlug: "rcb", name: "Romario Shepherd", position: "All-rounder", category: "B-Tier", costLakh: 75, source: "nominal" },
  { teamSlug: "rcb", name: "Devdutt Padikkal", position: "Batsman", category: "B-Tier", costLakh: 75, source: "nominal" },
  { teamSlug: "rcb", name: "Nuwan Thushara", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal" },
  { teamSlug: "rcb", name: "Suyash Sharma", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal" },
  { teamSlug: "rcb", name: "Jacob Duffy", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal" },
  { teamSlug: "rcb", name: "Jordan Cox", position: "Wicketkeeper", category: "C-Tier", costLakh: 50, source: "nominal" },
  { teamSlug: "rcb", name: "Rasikh Dar", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal" },
  { teamSlug: "rcb", name: "Kanishk Chouhan", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal" },
  { teamSlug: "rcb", name: "Vicky Ostwal", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal" },
  { teamSlug: "rcb", name: "Abhinandan Singh", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal" },

  // ===== Mumbai Indians (16) =====
  { teamSlug: "mi", name: "Rohit Sharma", position: "Batsman", category: "Elite", costLakh: 1630, source: "2025-retention-cost", photoUrl: IPLT20_ASSET("player/8903/1854/11326.png") },
  { teamSlug: "mi", name: "Suryakumar Yadav", position: "Batsman", category: "Elite", costLakh: 1630, source: "2025-retention-cost", photoUrl: IPLT20_ASSET("player/8903/1854/20861.png") },
  { teamSlug: "mi", name: "Jasprit Bumrah", position: "Bowler", category: "Elite", costLakh: 1800, source: "2025-retention-cost", photoUrl: IPLT20_ASSET("player/8903/1854/16096.png") },
  { teamSlug: "mi", name: "Tilak Varma", position: "Batsman", category: "B-Tier", costLakh: 640, source: "2025-retention-cost", photoUrl: IPLT20_ASSET("player/8903/1854/69845.png") },
  { teamSlug: "mi", name: "Arshdeep Singh", position: "Bowler", category: "A-Tier", costLakh: 1800, source: "trade", tradedFrom: "pbks", photoUrl: IPLT20_ASSET("player/8903/2040/67190.png") },
  { teamSlug: "mi", name: "Quinton de Kock", position: "Wicketkeeper", category: "Elite", costLakh: 150, source: "nominal", photoUrl: MI_ASSET(28035) },
  { teamSlug: "mi", name: "Mitchell Santner", position: "All-rounder", category: "A-Tier", costLakh: 100, source: "nominal", photoUrl: MI_ASSET(57903) },
  { teamSlug: "mi", name: "Shardul Thakur", position: "All-rounder", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: MI_ASSET(63345) },
  { teamSlug: "mi", name: "Will Jacks", position: "All-rounder", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: MI_ASSET(66927) },
  { teamSlug: "mi", name: "Ryan Rickelton", position: "Wicketkeeper", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: MI_ASSET(64941) },
  { teamSlug: "mi", name: "Corbin Bosch", position: "All-rounder", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: MI_ASSET(63605) },
  { teamSlug: "mi", name: "Sherfane Rutherford", position: "All-rounder", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: MI_ASSET(67285) },
  { teamSlug: "mi", name: "Naman Dhir", position: "All-rounder", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: MI_ASSET(100353) },
  { teamSlug: "mi", name: "Ashwani Kumar", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: MI_ASSET(74296) },
  { teamSlug: "mi", name: "Raj Angad Bawa", position: "All-rounder", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: MI_ASSET(89168) },
  { teamSlug: "mi", name: "Raghu Sharma", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: MI_ASSET(67726) },

  // ===== Kolkata Knight Riders (17) =====
  { teamSlug: "kkr", name: "Cameron Green", position: "All-rounder", category: "A-Tier", costLakh: 100, source: "nominal", photoUrl: IPLT20_ASSET("player/8903/1873/65397.png") },
  { teamSlug: "kkr", name: "Sunil Narine", position: "All-rounder", category: "Elite", costLakh: 1400, source: "2025-retention-cost", photoUrl: KKR_ASSET(11229) },
  { teamSlug: "kkr", name: "Varun Chakaravarthy", position: "Bowler", category: "A-Tier", costLakh: 1200, source: "2025-retention-cost", photoUrl: KKR_ASSET(67469) },
  { teamSlug: "kkr", name: "Rinku Singh", position: "Batsman", category: "A-Tier", costLakh: 1000, source: "2025-retention-cost", photoUrl: KKR_ASSET(64727) },
  { teamSlug: "kkr", name: "Harshit Rana", position: "Bowler", category: "B-Tier", costLakh: 800, source: "2025-retention-cost", photoUrl: KKR_ASSET(93526) },
  { teamSlug: "kkr", name: "Ramandeep Singh", position: "All-rounder", category: "C-Tier", costLakh: 700, source: "2025-retention-cost", photoUrl: KKR_ASSET(66953) },
  { teamSlug: "kkr", name: "Rovman Powell", position: "All-rounder", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: KKR_ASSET(65291) },
  { teamSlug: "kkr", name: "Finn Allen", position: "Batsman", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: KKR_ASSET(66046) },
  { teamSlug: "kkr", name: "Tim Seifert", position: "Wicketkeeper", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: KKR_ASSET(63867) },
  { teamSlug: "kkr", name: "Manish Pandey", position: "Batsman", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: KKR_ASSET(4276) },
  { teamSlug: "kkr", name: "Vaibhav Arora", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: KKR_ASSET(74298) },
  { teamSlug: "kkr", name: "Angkrish Raghuvanshi", position: "Batsman", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: KKR_ASSET(88352) },
  { teamSlug: "kkr", name: "Anukul Roy", position: "All-rounder", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: KKR_ASSET(66983) },
  { teamSlug: "kkr", name: "Kartik Tyagi", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: KKR_ASSET(67735) },
  { teamSlug: "kkr", name: "Prashant Solanki", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: KKR_ASSET(72042) },
  { teamSlug: "kkr", name: "Sarthak Ranjan", position: "Batsman", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: KKR_ASSET(65945) },
  { teamSlug: "kkr", name: "Saurabh Dubey", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: KKR_ASSET(74123) },

  // ===== Sunrisers Hyderabad (18) =====
  { teamSlug: "srh", name: "Pat Cummins", position: "All-rounder", category: "Marquee", costLakh: 1800, source: "2025-retention-cost", photoUrl: IPLT20_ASSET("player/8903/1153/14153.png") },
  { teamSlug: "srh", name: "Khaleel Ahmed", position: "Bowler", category: "B-Tier", costLakh: 480, source: "trade", tradedFrom: "csk", photoUrl: IPLT20_ASSET("player/8903/1622/43272.png") },
  // Nathan Ellis: no real photoUrl — iplt20.com served its generic fallback
  // silhouette for him (confirmed by MD5-identical response), not a real photo.
  { teamSlug: "srh", name: "Nathan Ellis", position: "Bowler", category: "C-Tier", costLakh: 200, source: "trade", tradedFrom: "csk" },
  { teamSlug: "srh", name: "T Natarajan", position: "Bowler", category: "B-Tier", costLakh: 500, source: "trade", tradedFrom: "dc", photoUrl: IPLT20_ASSET("player/8903/1396/37001.png") },
  { teamSlug: "srh", name: "Heinrich Klaasen", position: "Wicketkeeper", category: "Marquee", costLakh: 2300, source: "2025-retention-cost", photoUrl: SRH_ASSET("c87cd11c723e4ed7a86f147389a29dce") },
  { teamSlug: "srh", name: "Abhishek Sharma", position: "Batsman", category: "Elite", costLakh: 1400, source: "2025-retention-cost", photoUrl: SRH_ASSET("6f132a786c2d40b9aaf406a39bf64c9d") },
  { teamSlug: "srh", name: "Nitish Kumar Reddy", position: "All-rounder", category: "B-Tier", costLakh: 800, source: "2025-retention-cost", photoUrl: SRH_ASSET("b14052c12a5a4a74b79a506d061fc2f5") },
  { teamSlug: "srh", name: "Ishan Kishan", position: "Wicketkeeper", category: "A-Tier", costLakh: 100, source: "nominal", photoUrl: SRH_ASSET("e2dedcec226e44f5a099d3cf887000a9") },
  { teamSlug: "srh", name: "Brydon Carse", position: "Bowler", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: SRH_ASSET("d59bec96e00d44dfb2d4037129e34978") },
  { teamSlug: "srh", name: "Harsh Dubey", position: "All-rounder", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: SRH_ASSET("f26f24b29ba542ef9bc74235946297a2") },
  { teamSlug: "srh", name: "Aniket Verma", position: "Batsman", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: SRH_ASSET("614a2c5b812547e3a729834dac2fb7d1") },
  { teamSlug: "srh", name: "Eshan Malinga", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: SRH_ASSET("218e58a9085740fcb3ddcefa17f2b55b") },
  { teamSlug: "srh", name: "Praful Hinge", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: SRH_ASSET("fba122d046d245c7ad0f92ee0a4b2c7f") },
  { teamSlug: "srh", name: "Sakib Hussain", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: SRH_ASSET("573be17b60bc42bb8e10f56b0071b6a6") },
  { teamSlug: "srh", name: "Salil Arora", position: "Batsman", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: SRH_ASSET("ca9e68b28e124e6fbabeea7c327a4175") },
  { teamSlug: "srh", name: "Shivang Kumar", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: SRH_ASSET("f7f6e62eacc642c4948017ed50c24a36") },
  { teamSlug: "srh", name: "Smaran Ravichandran", position: "Batsman", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: SRH_ASSET("cdef284303e142d68091f0aba35d637d") },
  { teamSlug: "srh", name: "Krains Fuletra", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: SRH_ASSET("9fecac6eed314bb292f0ba807e53243b") },

  // ===== Delhi Capitals (16) =====
  { teamSlug: "dc", name: "KL Rahul", position: "Wicketkeeper", category: "Elite", costLakh: 150, source: "nominal", photoUrl: IPLT20_ASSET("player/8903/1396/20451.png") },
  { teamSlug: "dc", name: "Axar Patel", position: "All-rounder", category: "A-Tier", costLakh: 1650, source: "2025-retention-cost", photoUrl: IPLT20_ASSET("player/8903/1396/17616.png") },
  { teamSlug: "dc", name: "Rishabh Pant", position: "Wicketkeeper", category: "Marquee", costLakh: 1500, source: "trade", tradedFrom: "lsg", photoUrl: IPLT20_ASSET("player/8903/2880/17617.png") },
  { teamSlug: "dc", name: "Zeeshan Ansari", position: "Bowler", category: "D-Tier", costLakh: 40, source: "trade", tradedFrom: "srh", photoUrl: IPLT20_ASSET("player/8903/1153/20236.png") },
  { teamSlug: "dc", name: "Tristan Stubbs", position: "Batsman", category: "A-Tier", costLakh: 1000, source: "2025-retention-cost", photoUrl: DC_ASSET(74761) },
  { teamSlug: "dc", name: "David Miller", position: "Batsman", category: "A-Tier", costLakh: 100, source: "nominal", photoUrl: DC_ASSET(5313) },
  { teamSlug: "dc", name: "Kyle Jamieson", position: "Bowler", category: "A-Tier", costLakh: 100, source: "nominal", photoUrl: DC_ASSET(63865) },
  { teamSlug: "dc", name: "Mukesh Kumar", position: "Bowler", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: DC_ASSET(65723) },
  // Site spells this "Lungi Ngidi" (same real player as our "Lungisani Ngidi").
  { teamSlug: "dc", name: "Lungisani Ngidi", position: "Bowler", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: DC_ASSET(64225) },
  { teamSlug: "dc", name: "Prithvi Shaw", position: "Batsman", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: DC_ASSET(66812) },
  { teamSlug: "dc", name: "Vipraj Nigam", position: "All-rounder", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: DC_ASSET(88677) },
  { teamSlug: "dc", name: "Ashutosh Sharma", position: "All-rounder", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: DC_ASSET(68176) },
  // Was "Auqib Dar" — corrected to "Auqib Nabi", the name both
  // delhicapitals.in's own squad page AND ESPNcricinfo's Dec 2026 auction
  // preview independently use; nothing confirms "Dar" as correct.
  { teamSlug: "dc", name: "Auqib Nabi", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: DC_ASSET(70172) },
  { teamSlug: "dc", name: "Sameer Rizvi", position: "Batsman", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: DC_ASSET(71376) },
  { teamSlug: "dc", name: "Madhav Tiwari", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: DC_ASSET(124649) },
  { teamSlug: "dc", name: "Tripurana Vijay", position: "Batsman", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: DC_ASSET(90635) },

  // ===== Lucknow Super Giants (17 — see note) =====
  // Mitchell Marsh (originally listed here, Elite, nominal cost — his real
  // contract was actually INR 3.4cr/~$365k per ESPNcricinfo, discovered only
  // once this news broke) RETIRED from the IPL this week after signing a
  // record $8.4m deal with PSL's Hyderabad Kingsmen (ESPNcricinfo, Dec 2026).
  // Same treatment as Marco Jansen's PBKS retirement above: removed rather
  // than kept as a ghost roster slot, his vacated slot (an overseas one —
  // Marsh is Australian) left genuinely vacant.
  { teamSlug: "lsg", name: "Kuldeep Yadav", position: "Bowler", category: "Elite", costLakh: 1350, source: "trade", tradedFrom: "dc", photoUrl: IPLT20_ASSET("player/8903/1396/20030.png") },
  // Sam Curran: no real photoUrl — same fallback-silhouette case as Ellis above.
  { teamSlug: "lsg", name: "Sam Curran", position: "All-rounder", category: "B-Tier", costLakh: 240, source: "trade", tradedFrom: "rr" },
  { teamSlug: "lsg", name: "Nicholas Pooran", position: "Wicketkeeper", category: "Marquee", costLakh: 2100, source: "2025-retention-cost" },
  { teamSlug: "lsg", name: "Mayank Yadav", position: "Bowler", category: "A-Tier", costLakh: 1100, source: "2025-retention-cost" },
  { teamSlug: "lsg", name: "Ayush Badoni", position: "Batsman", category: "C-Tier", costLakh: 400, source: "2025-retention-cost" },
  { teamSlug: "lsg", name: "Mohsin Khan", position: "Bowler", category: "C-Tier", costLakh: 400, source: "2025-retention-cost" },
  { teamSlug: "lsg", name: "Aiden Markram", position: "Batsman", category: "A-Tier", costLakh: 100, source: "nominal" },
  { teamSlug: "lsg", name: "Josh Inglis", position: "Wicketkeeper", category: "A-Tier", costLakh: 100, source: "nominal" },
  { teamSlug: "lsg", name: "Abdul Samad", position: "All-rounder", category: "C-Tier", costLakh: 50, source: "nominal" },
  { teamSlug: "lsg", name: "Digvesh Rathi", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal" },
  { teamSlug: "lsg", name: "Shahbaz Ahmed", position: "All-rounder", category: "C-Tier", costLakh: 50, source: "nominal" },
  { teamSlug: "lsg", name: "Arjun Tendulkar", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal" },
  { teamSlug: "lsg", name: "Akash Singh", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal" },
  { teamSlug: "lsg", name: "Akshat Raghuwanshi", position: "Batsman", category: "D-Tier", costLakh: 40, source: "nominal" },
  { teamSlug: "lsg", name: "Arshin Kulkarni", position: "All-rounder", category: "D-Tier", costLakh: 40, source: "nominal" },
  { teamSlug: "lsg", name: "Mukul Choudhary", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal" },
  { teamSlug: "lsg", name: "Prince Yadav", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal" },

  // ===== Chennai Super Kings (18 — see note) =====
  // Jamie Overton confirmed via outlookindia.com's Nov 17, 2026 CSK
  // retention article (the 19th name — this file previously listed only 18
  // and undercounted). That same article also names Spencer Johnson as a
  // CSK retention, which conflicts with the later, more authoritative Dec 3
  // official auction register (he's a free agent there, Set 12/₹2cr) and
  // with MI's independently-sourced auction target coverage naming him — so
  // he's kept as a free agent in OPEN_POOL_PLAYERS, not added here. That same
  // article also omits Rahul Chahar (below) from both its retained and
  // released lists — an unresolved loose end, not acted on without
  // stronger evidence either way.
  { teamSlug: "csk", name: "Jamie Overton", position: "All-rounder", category: "B-Tier", costLakh: 75, source: "nominal" },
  // Liam Livingstone (originally listed here, A-Tier, traded from SRH)
  // RETIRED from the IPL just before the Dec 16, 2026 auction — the same
  // BCCI lifetime-ban story as Jansen (PBKS) and Marsh (LSG). Cricbuzz's
  // live auction-day coverage gives CSK's exact real compensation: "+6
  // additional crores and another overseas slot" — see
  // REAL_REMAINING_PURSE_LAKH and OFFICIAL_TEAM_SNAPSHOT below, both
  // updated to match. Removed rather than kept as a ghost roster slot.
  // Jack Edwards: no real photoUrl — same fallback-silhouette case as Ellis above.
  { teamSlug: "csk", name: "Jack Edwards", position: "All-rounder", category: "C-Tier", costLakh: 300, source: "trade", tradedFrom: "srh" },
  { teamSlug: "csk", name: "Ruturaj Gaikwad", position: "Batsman", category: "Elite", costLakh: 1800, source: "2025-retention-cost" },
  // Sanju Samson moved CSK's way via an earlier, already-settled 2026 trade
  // (swapped with Ravindra Jadeja + Sam Curran going to RR) — confirmed by a
  // follow-up search after this real cost's team looked surprising at first.
  { teamSlug: "csk", name: "Sanju Samson", position: "Wicketkeeper", category: "Elite", costLakh: 1800, source: "2025-retention-cost" },
  { teamSlug: "csk", name: "Shivam Dube", position: "All-rounder", category: "A-Tier", costLakh: 1200, source: "2025-retention-cost" },
  { teamSlug: "csk", name: "Noor Ahmad", position: "Bowler", category: "B-Tier", costLakh: 75, source: "nominal" },
  { teamSlug: "csk", name: "Rahul Chahar", position: "Bowler", category: "B-Tier", costLakh: 75, source: "nominal" },
  { teamSlug: "csk", name: "Dewald Brevis", position: "Batsman", category: "B-Tier", costLakh: 75, source: "nominal" },
  { teamSlug: "csk", name: "Sarfaraz Khan", position: "Batsman", category: "A-Tier", costLakh: 100, source: "nominal" },
  { teamSlug: "csk", name: "Mukesh Choudhary", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal" },
  { teamSlug: "csk", name: "Akeal Hosein", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal" },
  { teamSlug: "csk", name: "Shreyas Gopal", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal" },
  { teamSlug: "csk", name: "Urvil Patel", position: "Wicketkeeper", category: "C-Tier", costLakh: 50, source: "nominal" },
  { teamSlug: "csk", name: "Anshul Kamboj", position: "Bowler", category: "B-Tier", costLakh: 75, source: "nominal" },
  { teamSlug: "csk", name: "Ayush Mhatre", position: "Batsman", category: "C-Tier", costLakh: 50, source: "nominal" },
  { teamSlug: "csk", name: "Gurjapneet Singh", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal" },
  { teamSlug: "csk", name: "Kartik Sharma", position: "Batsman", category: "D-Tier", costLakh: 40, source: "nominal" },
  { teamSlug: "csk", name: "Ramakrishna Ghosh", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal" },

  // ===== Punjab Kings (18 — see note) =====
  // Marco Jansen (originally listed here at a nominal A-Tier cost) announced
  // his full retirement from the IPL on Nov 30, 2026, just over two weeks
  // after PBKS retained him for a real ₹7cr — confirmed by multiple
  // independent sources (crictracker.com, khelnow.com, mykhel.com,
  // outlookindia.com). No replacement had been named as of this research, so
  // this slot is left genuinely vacant rather than guessing at a signing.
  { teamSlug: "pbks", name: "Hardik Pandya", position: "All-rounder", category: "Elite", costLakh: 1800, source: "trade", tradedFrom: "mi", photoUrl: IPLT20_ASSET("player/8903/1854/16093.png") },
  // Shreyas Iyer's real cost is his 2025 AUCTION price (not a retention) —
  // PBKS's captain, confirmed retained for this cycle too.
  { teamSlug: "pbks", name: "Shreyas Iyer", position: "Batsman", category: "Marquee", costLakh: 2675, source: "2025-auction-price", photoUrl: PBKS_ASSET(63961) },
  { teamSlug: "pbks", name: "Shashank Singh", position: "All-rounder", category: "C-Tier", costLakh: 550, source: "2025-retention-cost", photoUrl: PBKS_ASSET(63520) },
  { teamSlug: "pbks", name: "Prabhsimran Singh", position: "Wicketkeeper", category: "C-Tier", costLakh: 400, source: "2025-retention-cost", photoUrl: PBKS_ASSET(70222) },
  { teamSlug: "pbks", name: "Marcus Stoinis", position: "All-rounder", category: "A-Tier", costLakh: 100, source: "nominal", photoUrl: PBKS_ASSET(4311) },
  { teamSlug: "pbks", name: "Yuzvendra Chahal", position: "Bowler", category: "A-Tier", costLakh: 100, source: "nominal", photoUrl: PBKS_ASSET(9844) },
  { teamSlug: "pbks", name: "Azmatullah Omarzai", position: "All-rounder", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: PBKS_ASSET(67516) },
  { teamSlug: "pbks", name: "Harpreet Brar", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: PBKS_ASSET(70500) },
  { teamSlug: "pbks", name: "Priyansh Arya", position: "Batsman", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: PBKS_ASSET(71366) },
  { teamSlug: "pbks", name: "Ben Dwarshuis", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: PBKS_ASSET(64473) },
  { teamSlug: "pbks", name: "Cooper Connolly", position: "All-rounder", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: PBKS_ASSET(74410) },
  { teamSlug: "pbks", name: "Xavier Bartlett", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: PBKS_ASSET(66516) },
  { teamSlug: "pbks", name: "Yash Thakur", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: PBKS_ASSET(66819) },
  // Site spells this "Harnoor Singh" (same real player as our "Harnoor Pannu").
  { teamSlug: "pbks", name: "Harnoor Pannu", position: "Batsman", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: PBKS_ASSET(89196) },
  { teamSlug: "pbks", name: "Musheer Khan", position: "Batsman", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: PBKS_ASSET(94786) },
  // Received from GT in exchange for Suryansh Shedge — see the GT section
  // above (our earlier data had this swap backwards). photoUrl is still his
  // real photo (just hosted on gujarattitansipl.com, where it was originally
  // sourced — team-hosting isn't what makes it valid).
  { teamSlug: "pbks", name: "Gurnoor Brar", position: "Bowler", category: "D-Tier", costLakh: 40, source: "trade", tradedFrom: "gt", photoUrl: GT_ASSET(90572) },
  { teamSlug: "pbks", name: "Vishnu Vinod", position: "Wicketkeeper", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: PBKS_ASSET(64783) },
  { teamSlug: "pbks", name: "Vyshak Vijaykumar", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: PBKS_ASSET(67628) },

  // ===== Gujarat Titans (22) =====
  { teamSlug: "gt", name: "Harshal Patel", position: "All-rounder", category: "A-Tier", costLakh: 400, source: "trade", tradedFrom: "srh", photoUrl: IPLT20_ASSET("player/8903/1153/18000.png") },
  { teamSlug: "gt", name: "Rashid Khan", position: "Bowler", category: "Marquee", costLakh: 1800, source: "2025-retention-cost" },
  { teamSlug: "gt", name: "Shubman Gill", position: "Batsman", category: "Elite", costLakh: 1650, source: "2025-retention-cost", photoUrl: GT_ASSET(66818) },
  { teamSlug: "gt", name: "Sai Sudharsan", position: "Batsman", category: "A-Tier", costLakh: 1000, source: "2025-retention-cost", photoUrl: GT_ASSET(69500) },
  { teamSlug: "gt", name: "Rahul Tewatia", position: "All-rounder", category: "B-Tier", costLakh: 800, source: "2025-retention-cost", photoUrl: GT_ASSET(64440) },
  { teamSlug: "gt", name: "Jos Buttler", position: "Wicketkeeper", category: "Elite", costLakh: 150, source: "nominal", photoUrl: GT_ASSET(9782) },
  { teamSlug: "gt", name: "Kagiso Rabada", position: "Bowler", category: "Elite", costLakh: 150, source: "nominal" },
  { teamSlug: "gt", name: "Mohammad Siraj", position: "Bowler", category: "A-Tier", costLakh: 100, source: "nominal" },
  { teamSlug: "gt", name: "Washington Sundar", position: "All-rounder", category: "A-Tier", costLakh: 100, source: "nominal", photoUrl: GT_ASSET(65859) },
  { teamSlug: "gt", name: "Glenn Phillips", position: "All-rounder", category: "A-Tier", costLakh: 100, source: "nominal", photoUrl: GT_ASSET(65295) },
  { teamSlug: "gt", name: "Jason Holder", position: "All-rounder", category: "A-Tier", costLakh: 100, source: "nominal", photoUrl: GT_ASSET(10232) },
  { teamSlug: "gt", name: "Prasidh Krishna", position: "Bowler", category: "B-Tier", costLakh: 75, source: "nominal" },
  { teamSlug: "gt", name: "Tom Banton", position: "Wicketkeeper", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: GT_ASSET(66923) },
  { teamSlug: "gt", name: "Jayant Yadav", position: "All-rounder", category: "C-Tier", costLakh: 50, source: "nominal" },
  { teamSlug: "gt", name: "R. Sai Kishore", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: GT_ASSET(66438) },
  { teamSlug: "gt", name: "Nishant Sindhu", position: "All-rounder", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: GT_ASSET(88873) },
  { teamSlug: "gt", name: "Anuj Rawat", position: "Wicketkeeper", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: GT_ASSET(67752) },
  { teamSlug: "gt", name: "Ashok Sharma", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: GT_ASSET(91316) },
  // Traded to PBKS for Suryansh Shedge (confirmed by ESPNcricinfo's Dec 2026
  // team-by-team auction preview) — our earlier data had this swap backwards.
  // photoUrl is still his real photo (just hosted on punjabkingsipl.in, where
  // it was originally sourced — team-hosting isn't what makes it valid).
  { teamSlug: "gt", name: "Suryansh Shedge", position: "All-rounder", category: "D-Tier", costLakh: 40, source: "trade", tradedFrom: "pbks", photoUrl: PBKS_ASSET(71951) },
  { teamSlug: "gt", name: "Kumar Kushagra", position: "Wicketkeeper", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: GT_ASSET(74097) },
  { teamSlug: "gt", name: "Manav Suthar", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal" },
  { teamSlug: "gt", name: "Mohd. Arshad Khan", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: GT_ASSET(82839) },

  // ===== Rajasthan Royals (19) =====
  { teamSlug: "rr", name: "Mohammed Shami", position: "Bowler", category: "A-Tier", costLakh: 800, source: "trade", tradedFrom: "lsg", photoUrl: IPLT20_ASSET("player/8903/2880/11458.png") },
  { teamSlug: "rr", name: "Manimaran Siddharth", position: "Bowler", category: "E-Tier", costLakh: 75, source: "trade", tradedFrom: "lsg", photoUrl: IPLT20_ASSET("player/8903/2880/69572.png") },
  // Ravindra Jadeja and Ravi Bishnoi both moved RR's way via the same
  // already-settled earlier trade/transfer activity as Samson above
  // (confirmed via follow-up search) — real 2025 costs reused as-is.
  { teamSlug: "rr", name: "Ravindra Jadeja", position: "All-rounder", category: "Elite", costLakh: 1800, source: "2025-retention-cost", photoUrl: RR_ASSET(3850) },
  { teamSlug: "rr", name: "Ravi Bishnoi", position: "Bowler", category: "A-Tier", costLakh: 1100, source: "2025-retention-cost", photoUrl: RR_ASSET(71288) },
  { teamSlug: "rr", name: "Yashasvi Jaiswal", position: "Batsman", category: "Marquee", costLakh: 1800, source: "2025-retention-cost", photoUrl: RR_ASSET(69238) },
  { teamSlug: "rr", name: "Riyan Parag", position: "All-rounder", category: "A-Tier", costLakh: 1400, source: "2025-retention-cost", photoUrl: RR_ASSET(66939) },
  { teamSlug: "rr", name: "Dhruv Jurel", position: "Wicketkeeper", category: "A-Tier", costLakh: 1400, source: "2025-retention-cost", photoUrl: RR_ASSET(71370) },
  { teamSlug: "rr", name: "Sandeep Sharma", position: "Bowler", category: "C-Tier", costLakh: 400, source: "2025-retention-cost", photoUrl: RR_ASSET(10116) },
  { teamSlug: "rr", name: "Jofra Archer", position: "Bowler", category: "A-Tier", costLakh: 100, source: "nominal", photoUrl: RR_ASSET(64254) },
  { teamSlug: "rr", name: "Vaibhav Sooryavanshi", position: "Batsman", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: RR_ASSET(114349) },
  { teamSlug: "rr", name: "Dasun Shanaka", position: "All-rounder", category: "B-Tier", costLakh: 75, source: "nominal", photoUrl: RR_ASSET(59067) },
  { teamSlug: "rr", name: "Lhuan-dre Pretorius", position: "Batsman", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: RR_ASSET(109249) },
  { teamSlug: "rr", name: "Donovan Ferreira", position: "Wicketkeeper", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: RR_ASSET(23487) },
  { teamSlug: "rr", name: "Nandre Burger", position: "Bowler", category: "C-Tier", costLakh: 50, source: "nominal", photoUrl: RR_ASSET(66195) },
  { teamSlug: "rr", name: "Aman Rao Perala", position: "Batsman", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: RR_ASSET(88692) },
  { teamSlug: "rr", name: "Brijesh Sharma", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: RR_ASSET(133689) },
  { teamSlug: "rr", name: "Shubham Dubey", position: "Batsman", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: RR_ASSET(83453) },
  { teamSlug: "rr", name: "Sushant Mishra", position: "Bowler", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: RR_ASSET(71380) },
  { teamSlug: "rr", name: "Yash Raj Punja", position: "All-rounder", category: "D-Tier", costLakh: 40, source: "nominal", photoUrl: RR_ASSET(100840) },
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
function jitter(spread: number): number {
  return (Math.random() * 2 - 1) * spread;
}

/** Same formula as mock-ipl-data.ts's ratingsForPlayer, but keyed off
 * MINI_AUCTION_CATEGORIES instead of the 2025 cycle's own CATEGORIES module
 * — that function's tierIndex lookup would silently return -1 (not found)
 * for this cycle's new "Premium" tier, inflating its rating above Marquee's.
 * A local copy (not a shared-function change, since the 2025 scripts still
 * need their own ladder unchanged), used for BOTH ROSTER_PLAYERS and
 * OPEN_POOL_PLAYERS now that they're in one unified auction/category set. */
export function ratingsForMiniAuctionTier(
  category: string,
  position: OpenPoolPlayer["position"]
): { rating: number; battingRating: number; bowlingRating: number; fieldingRating: number } {
  const tierIndex = MINI_AUCTION_CATEGORIES.findIndex((c) => c.name === category);
  const base10 = clamp(9.3 - tierIndex * 0.8 + jitter(0.4), 2, 10);
  const overall100 = clamp(94 - tierIndex * 8 + jitter(4), 20, 99);

  let battingRating = base10 * 0.4;
  let bowlingRating = base10 * 0.4;
  let fieldingRating = clamp(base10 * 0.6 + jitter(0.3), 1, 10);

  if (position === "Batsman") {
    battingRating = base10;
  } else if (position === "Bowler") {
    bowlingRating = base10;
  } else if (position === "Wicketkeeper") {
    battingRating = base10 * 0.85;
    fieldingRating = clamp(base10, 1, 10);
  } else {
    battingRating = base10 * 0.8;
    bowlingRating = base10 * 0.8;
  }

  const round1 = (n: number) => Math.round(n * 10) / 10;
  return {
    rating: round1(overall100),
    battingRating: round1(battingRating),
    bowlingRating: round1(bowlingRating),
    fieldingRating: round1(fieldingRating),
  };
}

export type OpenPoolPlayer = {
  name: string;
  position: "Batsman" | "Bowler" | "All-rounder" | "Wicketkeeper";
  category: string; // one of MINI_AUCTION_CATEGORIES[].name
  /** Real nationality, for documentation only — this app has no nationality
   * field on Player. */
  nationality: string;
};

/** The real, FINAL, named IPL 2027 auction register — see the module header
 * for sourcing (khelnow.com's 282-row table, cross-checked against
 * cricketdream.in). None of these 282 overlap with ROSTER_PLAYERS above
 * (those are already-rostered via retention/trade; these are free agents
 * actually going under the hammer on Dec 16, 2026) — confirmed by a direct
 * name-collision check against ROSTER_PLAYERS, none found. Position and
 * nationality are exactly as published (role is given per "set" in the
 * source, nationality per player; unstated nationality within an
 * all-domestic set defaults to India, as the source states explicitly). */
export const OPEN_POOL_PLAYERS: OpenPoolPlayer[] = [
  // ₹2 crore tier (Marquee) — 24 (25 originally published; Jake Fraser-McGurk
  // signed a one-year Multan Sultans PSL deal and explicitly pulled out of
  // the IPL auction — ESPNcricinfo, Dec 2026 — removed rather than left as
  // a ghost pool entry)
  { name: "Adam Milne", position: "Bowler", category: "Marquee", nationality: "New Zealand" },
  { name: "Anrich Nortje", position: "Bowler", category: "Marquee", nationality: "South Africa" },
  { name: "Avesh Khan", position: "Bowler", category: "Marquee", nationality: "India" },
  { name: "Ben Stokes", position: "All-rounder", category: "Marquee", nationality: "England" },
  { name: "Bevon Jacobs", position: "Batsman", category: "Marquee", nationality: "New Zealand" },
  { name: "Dan Lawrence", position: "All-rounder", category: "Marquee", nationality: "England" },
  { name: "Daryl Mitchell", position: "Batsman", category: "Marquee", nationality: "New Zealand" },
  { name: "Deepak Chahar", position: "Bowler", category: "Marquee", nationality: "India" },
  { name: "Fazalhaq Farooqi", position: "Bowler", category: "Marquee", nationality: "Afghanistan" },
  { name: "Gerald Coetzee", position: "Bowler", category: "Marquee", nationality: "South Africa" },
  { name: "Mahli Beardman", position: "Bowler", category: "Marquee", nationality: "Australia" },
  { name: "Matheesha Pathirana", position: "Bowler", category: "Marquee", nationality: "Sri Lanka" },
  { name: "Michael Bracewell", position: "All-rounder", category: "Marquee", nationality: "New Zealand" },
  { name: "Mujeeb Ur Rahman", position: "Bowler", category: "Marquee", nationality: "Afghanistan" },
  { name: "Rachin Ravindra", position: "All-rounder", category: "Marquee", nationality: "New Zealand" },
  { name: "Shai Hope", position: "Wicketkeeper", category: "Marquee", nationality: "West Indies" },
  { name: "Shimron Hetmyer", position: "Batsman", category: "Marquee", nationality: "West Indies" },
  { name: "Sonny Baker", position: "Bowler", category: "Marquee", nationality: "England" },
  { name: "Spencer Johnson", position: "Bowler", category: "Marquee", nationality: "Australia" },
  { name: "Tom Curran", position: "All-rounder", category: "Marquee", nationality: "England" },
  { name: "Trent Boult", position: "Bowler", category: "Marquee", nationality: "New Zealand" },
  { name: "Wanindu Hasaranga", position: "All-rounder", category: "Marquee", nationality: "Sri Lanka" },
  { name: "Wiaan Mulder", position: "All-rounder", category: "Marquee", nationality: "South Africa" },
  { name: "Will O'Rourke", position: "Bowler", category: "Marquee", nationality: "New Zealand" },

  // ₹1.50 crore tier (Elite) — 7
  { name: "Allah Mohammad Ghazanfar", position: "Bowler", category: "Elite", nationality: "Afghanistan" },
  { name: "Daniel Sams", position: "All-rounder", category: "Elite", nationality: "Australia" },
  { name: "David Wiese", position: "All-rounder", category: "Elite", nationality: "South Africa" },
  { name: "Jayden Seales", position: "Bowler", category: "Elite", nationality: "West Indies" },
  { name: "Keemo Paul", position: "All-rounder", category: "Elite", nationality: "West Indies" },
  { name: "Richard Gleeson", position: "Bowler", category: "Elite", nationality: "England" },
  { name: "Riley Meredith", position: "Bowler", category: "Elite", nationality: "Australia" },

  // ₹1.25 crore tier (Premium) — 2 (the whole real tier)
  { name: "Billy Stanlake", position: "Bowler", category: "Premium", nationality: "Australia" },
  { name: "Matthew Forde", position: "Bowler", category: "Premium", nationality: "West Indies" },

  // ₹1 crore tier (A-Tier) — 16
  { name: "Akash Deep", position: "Bowler", category: "A-Tier", nationality: "India" },
  { name: "Blair Tickner", position: "Bowler", category: "A-Tier", nationality: "New Zealand" },
  { name: "Duan Jansen", position: "All-rounder", category: "A-Tier", nationality: "South Africa" },
  { name: "Dunith Wellalage", position: "All-rounder", category: "A-Tier", nationality: "Sri Lanka" },
  { name: "Dushmantha Chameera", position: "Bowler", category: "A-Tier", nationality: "Sri Lanka" },
  { name: "Jaydev Unadkat", position: "Bowler", category: "A-Tier", nationality: "India" },
  { name: "Kusal Mendis", position: "Wicketkeeper", category: "A-Tier", nationality: "Sri Lanka" },
  { name: "Maheesh Theekshana", position: "Bowler", category: "A-Tier", nationality: "Sri Lanka" },
  { name: "Matthew Fisher", position: "Bowler", category: "A-Tier", nationality: "New Zealand" },
  { name: "Mohammad Nabi", position: "All-rounder", category: "A-Tier", nationality: "Afghanistan" },
  { name: "Nathan Smith", position: "All-rounder", category: "A-Tier", nationality: "New Zealand" },
  { name: "Nikhil Chaudhary", position: "All-rounder", category: "A-Tier", nationality: "Australia" },
  { name: "Ottneil Baartman", position: "Bowler", category: "A-Tier", nationality: "South Africa" },
  { name: "Tushar Deshpande", position: "Bowler", category: "A-Tier", nationality: "India" },
  { name: "Umesh Yadav", position: "Bowler", category: "A-Tier", nationality: "India" },
  { name: "Zak Foulkes", position: "All-rounder", category: "A-Tier", nationality: "New Zealand" },

  // ₹75 lakh tier (B-Tier) — 26
  { name: "Arab Gul", position: "Bowler", category: "B-Tier", nationality: "Afghanistan" },
  { name: "Blessing Muzarabani", position: "Bowler", category: "B-Tier", nationality: "Zimbabwe" },
  { name: "Chris Green", position: "All-rounder", category: "B-Tier", nationality: "Australia" },
  { name: "Connor Esterhuizen", position: "Wicketkeeper", category: "B-Tier", nationality: "South Africa" },
  { name: "Deepak Hooda", position: "All-rounder", category: "B-Tier", nationality: "India" },
  { name: "Dian Forrester", position: "All-rounder", category: "B-Tier", nationality: "South Africa" },
  { name: "Dilshan Madushanka", position: "Bowler", category: "B-Tier", nationality: "Sri Lanka" },
  { name: "Eathan Bosch", position: "All-rounder", category: "B-Tier", nationality: "South Africa" },
  { name: "James Coles", position: "All-rounder", category: "B-Tier", nationality: "England" },
  { name: "Jason Smith", position: "All-rounder", category: "B-Tier", nationality: "South Africa" },
  { name: "Karun Nair", position: "Batsman", category: "B-Tier", nationality: "India" },
  { name: "Kuldeep Sen", position: "Bowler", category: "B-Tier", nationality: "India" },
  { name: "Kwena Maphaka", position: "Bowler", category: "B-Tier", nationality: "South Africa" },
  { name: "Lizaad Williams", position: "Bowler", category: "B-Tier", nationality: "South Africa" },
  { name: "Matthew Potts", position: "Bowler", category: "B-Tier", nationality: "England" },
  { name: "Nqobani Mokoena", position: "All-rounder", category: "B-Tier", nationality: "South Africa" },
  { name: "Pathum Nissanka", position: "Batsman", category: "B-Tier", nationality: "Sri Lanka" },
  { name: "Rahul Tripathi", position: "Wicketkeeper", category: "B-Tier", nationality: "India" },
  { name: "Reece Topley", position: "Bowler", category: "B-Tier", nationality: "England" },
  { name: "Roston Chase", position: "All-rounder", category: "B-Tier", nationality: "West Indies" },
  { name: "Shamar Joseph", position: "Bowler", category: "B-Tier", nationality: "West Indies" },
  { name: "Shamar Springer", position: "All-rounder", category: "B-Tier", nationality: "West Indies" },
  { name: "Shivam Mavi", position: "Bowler", category: "B-Tier", nationality: "India" },
  { name: "Sineth Jayawardena", position: "Batsman", category: "B-Tier", nationality: "Sri Lanka" },
  { name: "Umran Malik", position: "Bowler", category: "B-Tier", nationality: "India" },
  { name: "Will Sutherland", position: "All-rounder", category: "B-Tier", nationality: "Australia" },

  // ₹50 lakh tier (C-Tier) — 6
  { name: "Andries Gous", position: "Wicketkeeper", category: "C-Tier", nationality: "USA" },
  { name: "Divansh Rawat", position: "Bowler", category: "C-Tier", nationality: "India" },
  { name: "Ishant Sharma", position: "Bowler", category: "C-Tier", nationality: "India" },
  { name: "Jordan Thompson", position: "All-rounder", category: "C-Tier", nationality: "England" },
  { name: "Nitish Rana", position: "Batsman", category: "C-Tier", nationality: "India" },
  { name: "Paul Walter", position: "Batsman", category: "C-Tier", nationality: "England" },

  // ₹40 lakh tier (D-Tier) — 4
  { name: "Abishek Porel", position: "Wicketkeeper", category: "D-Tier", nationality: "India" },
  { name: "Amshi de Silva", position: "All-rounder", category: "D-Tier", nationality: "USA" },
  { name: "Jakeem Pollard", position: "Bowler", category: "D-Tier", nationality: "West Indies" },
  { name: "Mahipal Lomror", position: "Batsman", category: "D-Tier", nationality: "India" },

  // ₹30 lakh tier (E-Tier) — 196, the uncapped domestic floor (nationality
  // India unless noted; a handful of Associate/overseas uncapped names)
  { name: "Aarya Desai", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Aaryavir Sehwhag", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Abhilash Shetty", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Abhinav Manohar", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Abhishek Pathak", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Adarsh Singh", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Aditya Raval", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Ajay Mandal", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Ajay Yadav", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Aman Bhadoria", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Aman Khan", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Aman Mokhade", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Amit Kumar", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Aniket Rahal", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Anirudh Singh", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Ankit Dabas", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Ankit Kumar", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Anmol Sharma", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Anmolpreet Singh", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Anshuman Hooda", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Arbind Rai", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Arjun Azad", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Arjun Rajput", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Aryaman Singh", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Aryan Juyal", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Aryan Pandey", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Ashish Siwach", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Ashwanth Valthapa", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Ashwin Hebbar", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Atharva Ankolekar", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Atharva Taide", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Atif Mushtaq", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Atish SR", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Atit Sheth", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Ayush Vartak", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Badal Rawat", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Balasubramaniam Sachin", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Balipaudi Yeswanth", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Bipin Saurabh", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Chetan Sakariya", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Chiragvir Dhindsa", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Daksh Kamra", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Danish Malewar", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Deepesh Devendran", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Dev Lakra", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Dheeraj Kumar", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Dinesh Bana", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Divyansh Joshi", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Eden Apple Tom", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Emanjot Singh Chahal", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Ganesh Suthar", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Gideon Peters", position: "Bowler", category: "E-Tier", nationality: "South Africa" },
  { name: "Gurdeep Singh Sodhi", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Hardik Tamore", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Harsh Raj", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Harsh Tanna", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Harsh Tyagi", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Harvansh Pangalia", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Harvik Desai", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Himmat Singh", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Hrithik Shokeen", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Irfan Umair", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Irfan ul-Haq", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Ishant Bhardwaj", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Jassinder Singh", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Jay Jain", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Jhathavedh Subramanyan", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Jikku Bright", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Jishan Adil", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "JJ Basson", position: "Bowler", category: "E-Tier", nationality: "South Africa" },
  { name: "Jitender Pal", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Jitender Rana", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Jonty Sidhu", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Karan Lal", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Kartik Chadha", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Kartik Siddhu", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Kartik Yadav", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Karthik B Nair", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Khairullah Nikmal", position: "Bowler", category: "E-Tier", nationality: "Afghanistan" },
  { name: "Khilan Patel", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "KM Asif", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Kodimela Himateja", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Krish Bhagat", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Kuldip Yadav", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Kumar Kartikeya", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Kunal Chandela", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Kunal Singh Rathore", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Lalit Yadav", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Luckyraj Vaghela", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "M Hemanth Reddy", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "M Nidheesh", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Madhav Singh Pathania", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Manan Vohra", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Mangesh Yadav", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Manit Jasrotia", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Manvanth Kumar", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Matthew de Villiers", position: "Batsman", category: "E-Tier", nationality: "South Africa" },
  { name: "Maxwell Swaminathan", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Mayank Markande", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Mayank Rawat", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Mayur Patel", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Md Kounain Quraishi", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Mohammed Azharuddeen", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Mohammed Izhar", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Mohit Rathee", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Mohit Ulva", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Money Grewal", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Mopada Ravikiran", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Musaif Ajaz", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Nachiket Bhute", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Naman Tiwari", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Navpreet Singh", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Nehal Wadhera", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Onkar Tarmale", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Parth Choudhary", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Parush Mandal", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Pavan Shankar", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Pranav Ragavendra", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Prashant Veer", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Pratyush Kumar", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Praveen Dubey", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Pugazhendi Akash", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Pukhraj Mann", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "R Rajkumar", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "R S Ambrish", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Rahul Bhutra", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Rahul Kumar", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Rahul Raj Namala", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Raj Limbani", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Rajandeep Singh", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Rakshan Readdi", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Ramesh Kumar", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Ravi Singh", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Rishabh Rajput", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Ritik Tada", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Rituraj Sharma", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Robin Minz", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Rohan Bhutra", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Rohan Kunnumal", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Rohan Rana", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Rohit Kumar", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Ruchit Ahir", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "S Sooraj Varma", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Sachin Yadav", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Safyan Patel", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Sahil Bhaskar", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Sahil Parakh", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Sairaj Patil", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Salman Nizar", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Samant Jakhar", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Sammar Gajjar", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Sanvir Singh", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Satvik Deswal", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Satyanarayana Raju", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Sayan Ghosh", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Sayed Irfan Aftab", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "SDNV Prasad", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Shahrukh Khan", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Shikhar Mohan", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Shivam Shukla", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Shubham Khajuria", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Shubhang Hegde", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Siddharth Joon", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Siddhant Bansal", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Simarjeet Singh", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Sukhdeep Singh Bajwa", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Sumeir Zaveri", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Sumit Sharma", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Sunil Kumar", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Sunny Sandhu", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Swapnil Singh", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Tanush Kotian", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Tejasvi Dahiya", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Tejpreet Singh", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Tom Balkin", position: "Bowler", category: "E-Tier", nationality: "Australia" },
  { name: "Tripuresh Singh", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Tushar Raheja", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Uday Saharan", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Vanshaj Sharma", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Varun Bisht", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Vidwath Kaverappa", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Vignesh Puthur", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Vihaan Malhotra", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Vijay Kumar", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Vikalp Tiwari", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Vishal Nishad", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Vivek Shelar", position: "Bowler", category: "E-Tier", nationality: "India" },
  { name: "Yajas Sharma", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Yash Bhatia", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Yash Dabas", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Yash Dalal", position: "Wicketkeeper", category: "E-Tier", nationality: "India" },
  { name: "Yash Dhull", position: "Batsman", category: "E-Tier", nationality: "India" },
  { name: "Yash Kadam", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Yash Rathod", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Yudhvir Singh", position: "All-rounder", category: "E-Tier", nationality: "India" },
  { name: "Yuvraj Chaudhary", position: "All-rounder", category: "E-Tier", nationality: "India" },

  // Late additions, after this register's Dec 3, 2026 snapshot — confirmed
  // by ESPNcricinfo's and Cricbuzz's Dec 16, 2026 real auction-day live
  // blogs (Bangladesh players were added late amid the PSL/IPL overlap
  // situation; a couple of recently-released Indians were also late adds).
  { name: "Nahid Rana", position: "Bowler", category: "Marquee", nationality: "Bangladesh" },
  { name: "Devon Conway", position: "Batsman", category: "Marquee", nationality: "New Zealand" },
  { name: "Mayank Agarwal", position: "Batsman", category: "B-Tier", nationality: "India" },
];

/**
 * 3. TEAM_STRATEGIES: NOT real data like the two lists above — this is
 * grounded analysis, not fact. SUPERSEDED Dec 2026: every team's
 * mustHaveNames/avoidNames below were rewritten from ESPNcricinfo's
 * team-by-team "how the teams stack up right now and what they need for
 * IPL 2027" preview (published ahead of the real Dec 16, 2026 auction) —
 * each team's own "Gaps in the squad" + "Potential targets" lines, picked
 * only from OPEN_POOL_PLAYERS above, cross-checked against each team's real
 * remaining overseas-slot count (OFFICIAL_TEAM_SNAPSHOT) so no team's two
 * must-haves both need an overseas slot it doesn't have (RCB, with only 1
 * overseas slot left, got Shimron Hetmyer — its real overseas-slot-shaped
 * need — plus a domestic backup target instead of a second overseas name).
 * The earlier picks (sourced from older/vaguer general coverage before this
 * more specific, dated preview existed) barely overlapped with it — only
 * Spencer Johnson (MI) and Jake Fraser-McGurk (SRH) survived unchanged.
 * Where the named target isn't in our 282-player register, it's dropped
 * (PBKS's real target B Yeshwanth; DC's PV Satyanarayana Raju) rather than
 * invented. Overlaps across teams are left deliberately intact where the
 * preview itself names the SAME player for multiple teams (Shimron Hetmyer
 * for DC/RCB/GT; Sonny Baker for CSK/MI/LSG/RR) — real contention among
 * real franchises, not a bug. avoidNames are only ever a player the team
 * itself just released (KKR/Umran Malik, RR/Shimron Hetmyer) or the
 * headline name that doesn't fix their specific stated need (CSK/Ben
 * Stokes, LSG/Rachin Ravindra) — both drawn directly from the preview's own
 * text, never invented.
 */
export type TeamStrategySeed = {
  teamSlug: string;
  mustHaveNames: string[];
  avoidNames: string[];
  budgetTargetsByCategory: Record<string, number>;
};

export const TEAM_STRATEGIES: TeamStrategySeed[] = [
  {
    // Real gap: "go shopping for at least one overseas seamer" after losing
    // Ellis/Johnson/Henry/Khaleel. Both named targets are overseas Marquee
    // pacers — CSK has exactly 2 overseas slots left, so both fit.
    teamSlug: "csk",
    mustHaveNames: ["Mahli Beardman", "Sonny Baker"],
    avoidNames: ["Ben Stokes"], // the article's biggest headline name, not the seam-bowling fix CSK actually needs
    budgetTargetsByCategory: { Marquee: 450 },
  },
  {
    // Real gap: seam-bowling reinforcement after losing Boult/Chahar/
    // Bhagat/Pandya — both named targets are overseas Marquee pacers, and
    // MI has exactly 2 overseas slots left, so both fit.
    teamSlug: "mi",
    mustHaveNames: ["Sonny Baker", "Mahli Beardman"],
    avoidNames: [],
    budgetTargetsByCategory: { Marquee: 500 },
  },
  {
    // Only 1 overseas slot left (fewest in the league) — Hetmyer (the
    // article's own top-named target, an "allrounder or a batter" for that
    // one slot) fills it; Saharan is the article's domestic backup name,
    // matching the stated need for cover behind the injured Venkatesh Iyer.
    teamSlug: "rcb",
    mustHaveNames: ["Shimron Hetmyer", "Uday Saharan"],
    avoidNames: [],
    budgetTargetsByCategory: { Marquee: 220, "E-Tier": 40 },
  },
  {
    // Real gap: a top-order partner for Finn Allen (Hope) plus fast-bowling
    // depth after losing Pathirana/Mustafizur/Muzarabani/Umran Malik
    // (Stokes). Both are the article's own top 2 named KKR targets.
    teamSlug: "kkr",
    mustHaveNames: ["Shai Hope", "Ben Stokes"],
    avoidNames: ["Umran Malik"], // a player KKR itself just released
    budgetTargetsByCategory: { Marquee: 480 },
  },
  {
    // Real gap: the "Travis Head-sized hole" at the top of the order (Hope)
    // — the article's own top SRH target. Jake Fraser-McGurk (originally
    // the second pick here) signed with Multan Sultans and explicitly
    // pulled out of the IPL auction (ESPNcricinfo, Dec 2026) — Manvanth
    // Kumar (also named for SRH in the same article) fills in instead, a
    // cheap domestic depth pick rather than a second top-order name.
    teamSlug: "srh",
    mustHaveNames: ["Shai Hope", "Manvanth Kumar"],
    avoidNames: [],
    budgetTargetsByCategory: { Marquee: 520, "E-Tier": 40 },
  },
  {
    // Real gap: "an opening batter of pedigree to partner KL Rahul" (Hope)
    // and seam depth behind Ngidi/Nabi/Mukesh Kumar (Boult) — both DC's own
    // named targets. Jake Fraser-McGurk (originally the second pick here)
    // pulled out of the IPL auction entirely (see SRH above) — Boult, DC's
    // other real named target and a direct fit for its actual stated need,
    // fills in instead (DC now shares this pursuit with PBKS below — real
    // contention, not a bug, same convention as Hetmyer across three teams).
    teamSlug: "dc",
    mustHaveNames: ["Shai Hope", "Trent Boult"],
    avoidNames: [],
    budgetTargetsByCategory: { Marquee: 460 },
  },
  {
    // Real gap: replacing Arshdeep Singh (traded to MI) and Marco Jansen
    // (retired) — Boult is PBKS's own top-named target; Beardman (also
    // named for PBKS) is the second overseas option. Purse/slots are TBC
    // pending the Jansen situation, so this leans more modest than LSG/MI's
    // same-tier targets.
    teamSlug: "pbks",
    mustHaveNames: ["Trent Boult", "Mahli Beardman"],
    avoidNames: [],
    budgetTargetsByCategory: { Marquee: 420 },
  },
  {
    // Real gap: a death bowler to ease Archer/Shami's load (Baker) and more
    // Indian pace options (Avesh Khan) — both RR's own named targets.
    teamSlug: "rr",
    mustHaveNames: ["Sonny Baker", "Avesh Khan"],
    avoidNames: ["Shimron Hetmyer"], // a player RR itself just released
    budgetTargetsByCategory: { Marquee: 470 },
  },
  {
    // Real gap: a middle-order overseas batter for one of GT's 2 remaining
    // overseas slots (Hetmyer, GT's own top-named target) plus domestic
    // depth (Chaudhary) — GT has the smallest remaining purse in the
    // league, so this is a focused, not wild, spend.
    teamSlug: "gt",
    mustHaveNames: ["Shimron Hetmyer", "Nikhil Chaudhary"],
    avoidNames: [],
    budgetTargetsByCategory: { Marquee: 250, "A-Tier": 130 },
  },
  {
    // Largest remaining purse in the league, and it shows: LSG's own top 2
    // named targets, both overseas Marquee all-rounders/pace (Baker for the
    // "biggest purse, could bid big" overseas seamer gap; Stokes as the
    // headline all-rounder option if Inglis' availability stays uncertain).
    teamSlug: "lsg",
    mustHaveNames: ["Sonny Baker", "Ben Stokes"],
    avoidNames: ["Rachin Ravindra"], // an opener-profile bat, not the anchor role LSG needs
    budgetTargetsByCategory: { Marquee: 550 },
  },
];
