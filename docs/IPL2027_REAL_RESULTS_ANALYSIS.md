# IPL 2027 mock auction — real-results analysis

**Status:** one-off analysis, written 2026-12-18 after backfilling the real Dec 16, 2026 IPL 2027
auction results into the mock auction. Not a living doc — three snapshots built from the same
backfilled data: (1) each team's pre-auction strategy (must-haves/avoids/budget targets) vs. what
actually happened, (2) category/role price inflation, (3) a backtest of the Wishlist and Set
Budgets features' price estimates. The pre-auction strategy data itself was deliberately left
unchanged as a historical record of the pre-auction forecast.

## Part 1 — Hit rate: 3 of 10 teams landed one of their two named must-haves; none landed both

| Team | Must-haves | Real outcome | Verdict |
|---|---|---|---|
| CSK | Mahli Beardman, Sonny Baker | Both → DC (Baker @2400L, Beardman @440L) | **0/2.** Ended up with unpredicted Avesh Khan (@320L) instead |
| MI | Sonny Baker, Mahli Beardman | Both → DC | **0/2.** MI is down to 15L budget / 1 open slot anyway — moot now |
| RCB | Shimron Hetmyer, Uday Saharan | Hetmyer→SRH, Saharan→LSG | **0/2.** Got unpredicted Manvanth Kumar (@30L) instead |
| KKR | Shai Hope, **Ben Stokes** | Hope→SRH, **Stokes→KKR @1400L** | **1/2 ✓** — but at ~3x the 480L Marquee budget target |
| SRH | **Shai Hope**, Manvanth Kumar | **Hope→SRH @380L**, Kumar→RCB | **1/2 ✓** — and actually *under* the 520L budget target |
| DC | Shai Hope, Trent Boult | Hope→SRH, Boult→PBKS | **0/2.** Instead landed the auction's second-biggest buy, Sonny Baker (@2400L), plus Beardman — neither predicted for DC |
| PBKS | **Trent Boult**, Mahli Beardman | **Boult→PBKS @520L**, Beardman→DC | **1/2 ✓** — ~24% over the 420L budget target |
| RR | Sonny Baker, Avesh Khan | Baker→DC, Khan→CSK | **0/2.** Avoid (Hetmyer) was moot — he went elsewhere anyway |
| GT | Shimron Hetmyer, Nikhil Chaudhary | Hetmyer→SRH, Chaudhary→PBKS | **0/2.** |
| LSG | Sonny Baker, Ben Stokes | Both → elsewhere | **0/2.** Despite the league's largest purse, landed unpredicted Uday Saharan (@640L) instead |

### Patterns

- The 4-way contested player (Sonny Baker — named by CSK/MI/LSG/RR) went to **none** of them — DC,
  who wasn't predicted to want him at all, won him at the auction's second-highest price (behind
  only Matheesha Pathirana's 2800L to MI).
- Same for the 3-way contested Hetmyer (wanted by RCB/GT, avoided by RR) — went to SRH, uninvolved
  in any of those three teams' plans.
- Where a must-have *did* land with the right team, price was usually well off the budget target:
  Stokes landed 3x over KKR's target, Boult 24% over PBKS's. Only SRH/Hope came in under target.
- The "avoid" list held up fine across the board (Ben Stokes correctly avoided by CSK/LSG, Hetmyer
  by RR, Umran Malik by KKR — none of the avoided players ended up at the team avoiding them
  anyway), though this mostly wasn't very consequential since none were close calls either.
- Several teams' real moves (DC/Baker, RCB/Kumar, PBKS/Chaudhary, LSG/Saharan) went toward players
  that weren't predicted for them at all in the pre-auction preview.

### Did the team actually bid, or never engage?

Full bid-by-bid trails only exist for the 10 most expensive real buys, so real bid participation
can only be checked for the must-have misses that happen to involve one of those 10 players. For
every other must-have miss (Beardman, Hetmyer, Hope, Boult, Kumar, Chaudhary, Avesh Khan), only the
final sold/unsold result is known — not whether the team bid and lost or never engaged at all.

| Must-have miss | Did the team actually bid? |
|---|---|
| CSK → Sonny Baker (went to DC @2400L) | **Never bid** — not in the trail at all |
| MI → Sonny Baker | **Never bid** — not in the trail at all |
| LSG → Sonny Baker | **Bid 40 times**, up to 1975L — outbid by DC's 2400L |
| RR → Sonny Baker | **Bid 8 times**, up to 2375L — narrowly outbid by DC's 2400L (closest anyone came) |
| LSG → Ben Stokes (went to KKR @1400L) | **Never bid** — only KKR and RCB bid at all |
| RCB → Uday Saharan (went to LSG @640L) | **Never bid** — only GT, PBKS, and LSG bid |

Of the 4 checkable misses, RR came closest to actually landing its must-have — a real bidding war
on Sonny Baker, lost by just 25L at the top. LSG also fought for Baker (up to 1975L) before
dropping out, well short of the final 2400L. CSK, MI, LSG (on Stokes), and RCB (on Saharan) never
placed a single bid on their own named must-have — these read less like "lost the auction" and
more like the target was priced out of range from the start, or priorities shifted once bidding
actually opened.

## Part 2 — Price inflation by category and role

Joins the 68 real sold results against each player's category, role, and nationality, and each
category's base price, computing each sale's real price as a multiple of its base price. Total
real spend across the 68 sales: 22,325L.

| By tier | n | Total spend | Avg price | Avg premium over base |
|---|---|---|---|---|
| Marquee (base 200L) | 15 | 12,180L | 812.0L | 4.06x |
| Elite (base 150L) | 1 | 150L | 150.0L | 1.00x |
| Premium (base 125L) | 0 | — | — | — |
| A-Tier (base 100L) | 6 | 1,140L | 190.0L | 1.90x |
| B-Tier (base 75L) | 3 | 870L | 290.0L | 3.87x |
| C-Tier (base 50L) | 2 | 570L | 285.0L | 5.70x |
| D-Tier (base 40L) | 1 | 300L | 300.0L | 7.50x |
| E-Tier (base 30L) | 40 | 7,115L | 177.9L | **5.93x** |

**The wildest bidding wasn't for the marquee overseas stars — it was for cheap, uncapped domestic
talent.** E-Tier (the cheapest bucket, 30L base) had the highest average premium of any tier, and
supplied 8 of the 10 biggest premiums league-wide:

| Player | Category | Base | Sold to | Price | Premium |
|---|---|---|---|---|---|
| Siddharth Joon | E-Tier | 30L | LSG | 1975L | **65.8x** |
| Balipaudi Yeswanth | E-Tier | 30L | SRH | 1525L | 50.8x |
| Uday Saharan | E-Tier | 30L | LSG | 640L | 21.3x |
| Nehal Wadhera | E-Tier | 30L | KKR | 600L | 20.0x |
| Samant Jakhar | E-Tier | 30L | CSK | 520L | 17.3x |
| Matheesha Pathirana | Marquee | 200L | MI | 2800L | 14.0x |
| Sonny Baker | Marquee | 200L | DC | 2400L | 12.0x |
| Ravi Singh | E-Tier | 30L | SRH | 320L | 10.7x |
| Paul Walter | C-Tier | 50L | DC | 520L | 10.4x |
| James Coles | B-Tier | 75L | RR | 720L | 9.6x |

At the other end, 10 of the 68 sold exactly at base price (1.0x) — mostly Marquee/Elite/A-Tier
names nobody contested: Tom Curran, Shimron Hetmyer, Spencer Johnson, Rachin Ravindra (all Marquee
@200L), Richard Gleeson (Elite @150L), Dushmantha Chameera/Nikhil Chaudhary/Jaydev Unadkat
(A-Tier @100L), Shamar Joseph/Rahul Tripathi (B-Tier @75L).

**By role:** Wicketkeepers had the highest average premium (12.94x, n=7 — a small, noisy sample),
ahead of Bowlers (4.50x, n=26), Batsmen (4.41x, n=10), and All-rounders (3.58x, n=25).

**Overseas vs. domestic:** overseas players cost more in absolute terms (avg 636.0L vs. 190.9L,
n=21 vs. n=47) but domestic players were bid up *harder relative to their own base price*
(5.46x vs. 4.01x) — consistent with the E-Tier finding above, since almost all E-Tier players are
domestic.

**By buying team:** LSG (11.77x) and SRH (10.56x) paid the steepest average premiums, driven by
single outlier buys (Siddharth Joon for LSG, Balipaudi Yeswanth for SRH) rather than a
consistently aggressive approach across their whole shopping list. GT (1.20x) and RCB (1.87x) paid
closest to base price on average.

## Part 3 — Backtesting the Wishlist, Set Budgets, and Chat Assistant price estimates

The Wishlist panel's feasibility estimate, the Set Budgets page's rival-affordability estimate,
and the Chat Assistant's own price-grounding data all lean on the same idea: a category's live
average sold price so far this auction (real competitive sales only — never a retained/traded
player's historical cost) is the best available estimate for what a still-unsold player in that
category will go for, falling back to base price before anything in the category has sold. Two
honest questions about that design, now that we know the real final averages:

**1. How bad is the "nothing's sold yet" fallback?** Exactly as bad as Part 2's base-price premium
numbers — before any live bidding happens, the estimator's only answer is "base price," and real
Marquee/E-Tier sales landed at 4–6x that on average. This isn't a new finding; it's the same gap
Part 2 already quantified, from the estimator's point of view.

**2. Once *some* sales are in, how fast does the live average converge on the true category
average?** This can't be tested against the real chronological sale order — we only know true
order for the 10 Top Buys, and the full real sold list is only known sorted by price (richest
first), not by when each sale happened. Instead, this runs a Monte Carlo check (2,000 random
subsets per checkpoint, fixed seed 42, matching this project's existing simulation convention):
for a category with real final prices P, how far off is a random subset's average from the true
mean of all of P, at various fractions observed?

| Category (n, true avg) | 1 sale seen | 25% seen | 50% seen | 75% seen |
|---|---|---|---|---|
| Marquee (15, 812.0L) | 80.5% error | 35.9% error | 19.9% error | 13.1% error |
| E-Tier (40, 177.9L) | 129.1% error | 52.3% error | 28.8% error | 17.2% error |
| A-Tier (6, 190.0L) | 47.5% error | 27.8% error | 18.8% error | 9.4% error |

The live-average estimate stays **wrong by 20–50%+** until roughly half a category has actually
sold, and even at 75% observed it's still off by 10–17% for the two highest-variance categories
(Marquee and E-Tier — exactly the two categories with the wild outlier premiums from Part 2, like
Siddharth Joon's 65.8x). A-Tier, with less price variance, converges noticeably faster. This is a
real, quantified version of something these features already warn about qualitatively: early-
auction category estimates should be treated as very rough, and a manager should expect material
error even mid-way through a category, particularly a high-variance one.

## Part 4 — Sonny Baker's bid-by-bid timeline

The full 97-bid real trail for the auction's second-most-expensive buy (behind only Matheesha
Pathirana's 2800L to MI) turns out to be two clean back-to-back standoffs.

### Phase 1: DC vs. LSG (bids 1–81) — a 40-round ding-dong, 200L → 2000L

DC opened at the 200L base price, and from there every single bid alternated DC/LSG — 81 straight
bids with no one else involved:

| Stretch | Bids | Price range | Increment |
|---|---|---|---|
| Opening | #1–41 (DC vs LSG, alternating) | 200L → 1000L | 20L a bid (matches the real auction's ₹2–10Cr tier) |
| Escalation | #42–81 (DC vs LSG, alternating) | 1000L → 2000L | 25L a bid (matches the real ₹10Cr+ tier) |

LSG's last bid was #80 at 1975L. DC answered with #81 at 2000L, and LSG didn't come back — out
after 40 bids, having dragged the price up 1800L from the opening ask.

### Phase 2: DC vs. RR (bids 82–97) — a fresh 8-round standoff, 2025L → 2400L

RR stepped in immediately where LSG left off, matching DC bid-for-bid in the same 25L increments:

| Bid # | Team | Price |
|---|---|---|
| 82 | RR | 2025L |
| 84 | RR | 2075L |
| ... | (alternating DC/RR every bid) | ... |
| 96 | RR | 2375L |
| **97** | **DC** | **2400L — final, unanswered** |

### Close

Sonny Baker sold to Delhi Capitals for ₹24 Cr (2400L) — the second most expensive buy of the
entire auction, behind only Matheesha Pathirana's ₹28 Cr (2800L) to MI. Two teams (LSG, then RR)
each fought DC to a standstill before dropping out at the
very top — LSG conceded 425L below the final price, RR just 25L below it (literally one more bid
away). None of the four teams who'd named Sonny Baker a pre-auction must-have (CSK, MI, LSG, RR)
actually won him — and CSK/MI never even entered the bidding at all (see Part 1).

## Part 5 — Possible gamesmanship: moves that may have pushed a player's price up

Looking for teams bidding to drive up a price without real intent to win, across all 9 other
Top-10 real bid trails (Pathirana, Balipaudi Yeswanth, Siddharth Joon, Nahid Rana, Nehal Wadhera,
Uday Saharan, Ben Stokes, James Coles, Dan Lawrence). Bid data alone can't prove intent, and the
honest headline is: **none of the 9 trails show a classic "bluff bid"** — a single drive-by raise
with no follow-through. Every team that entered any trail bid repeatedly and kept escalating
before dropping out, which reads as genuine (if ultimately losing) interest rather than
price-padding theater.

Two sequences stand out as genuinely distinctive patterns, short of proof of intent:

**1. Matheesha Pathirana — DC's late, hard surge.** CSK bid 12 times early then dropped at 640L
(20% through the 113-bid trail). PBKS and MI then fought it out through the middle, PBKS exiting
at 2225L (80% through). DC hadn't placed a single bid for the first 91 of 113 bids — then suddenly
entered at 99% through and fired off 11 rapid bids, pushing MI all the way to 2775L before
stopping just 25L short of MI's winning 2800L. Waiting that long to enter, then pushing that hard
right at the death, is the one sequence here that reads as strategic rather than straightforwardly
genuine-from-the-start — either a late change of heart, or a deliberate squeeze to make MI pay as
much as possible once the price had already been established by others.

**2. Uday Saharan — LSG's late snipe.** GT (22 bids) and PBKS (23 bids) did all the real work,
trading blows up to 91–98% through the 47-bid trail. LSG placed only 2 bids total — both in the
final 2 slots — and won outright for just 20–40L over where GT/PBKS had left it. Not a bluff
(they won), but a clear "let the others fight, then snipe at the death" tactic rather than
sustained genuine competition from the start.

Everything else (Nahid Rana, Yeswanth, Nehal Wadhera, Ben Stokes, James Coles, Dan Lawrence) was
either a clean two-team back-and-forth to the final bid, or early entrants (GT on Nahid Rana,
PBKS/RCB on Yeswanth, CSK on Pathirana) that bid consistently for a sustained stretch before
genuinely dropping out — nothing that looks like a one-off price push with no real intent.
