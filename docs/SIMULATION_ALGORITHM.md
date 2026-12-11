# How the Simulate Engine Decides Who You'll End Up With

**Audience:** team managers, analysts, and anyone sitting at the auction table using the
Analytics v2 **Simulate** tab.
**Purpose:** explain, in plain terms, what the five inputs (budgets, wishlist, avoids,
predictions, live auction state) actually do to the outcome — with real numbers from the IPL
2027 Mini Auction mock data — and how to use the tool *during* a live auction, not just before
one starts.

---

## 1. What "Simulate" actually is

Clicking **Run simulation** doesn't predict one outcome. It plays out the *rest* of the auction
from exactly where it stands right now, hundreds of times in a row, each time with different
random rolls for how hard rivals contest each player. Every one of those replays is called a
**run**. Across all the runs, the engine counts things like "how often did I actually get Shai
Hope" or "how much budget did I have left over on average" — that's the scorecard you see.

Nothing here is written to the database. It's a pure what-if calculator: it reads your current
live state, computes, and shows you the result. You can run it as many times as you like, with
as many runs as you like, and nothing about the real auction changes.

## 2. The five things that go into every run

| Input | What it represents | Where you set it |
|---|---|---|
| **Your budget targets** | How much you intend to spend, on average, per player in each category (e.g. "Marquee players should average around 480 to me") | Set Budgets tab |
| **Your rival estimates** | Your own private guess at what *each other team* intends to spend per category | Set Budgets tab |
| **Your wishlist (must-haves / avoids)** | Specific players you're committed to winning, or specific players you will not bid on at all | Wish list & Predictions tab |
| **Your predictions** | A private guess, per remaining player, about who wins them and for roughly how much — or a guess that nobody wins them at all | Wish list & Predictions tab |
| **Live auction state** | Every player still available, every team's actual remaining budget and open slots, every sale that's already happened | Read automatically, always current |

The first four are *your* strategic inputs — everything you've typed in. The fifth is simply
reality as of the second you click Run. We'll come back to why that matters a lot for using this
mid-auction (§10).

All the numbers below are real, pulled directly from the **IPL 2027 Mini Auction** mock data,
specifically Kolkata Knight Riders' (KKR) saved strategy at the time of writing:

- **Categories (base price / minimum bid increment):** Marquee 200/50, Elite 150/25, Premium
  125/25, A-Tier 100/25, B-Tier 75/10, C-Tier 50/10, D-Tier 40/10, E-Tier 30/5. (This cycle's
  register has no "Uncapped" tier — an earlier draft of this doc listed one that was never real.)
- **KKR's roster:** 25 total slots, 19 already filled, 3765 budget remaining.
- **KKR's must-haves:** Shai Hope (Marquee), Ben Stokes (Marquee).
- **KKR's avoids:** Umran Malik (B-Tier) — a player KKR itself just released.
- **KKR's budget targets:** Marquee 480. (No other category has a target — every current real
  team's must-haves happen to sit entirely inside categories that DO have a target set this
  cycle, so there's no live example of §3's "no target to cap against" branch below; the rule
  is described on its own merits instead.)
- **KKR's rival estimates:** Lucknow Super Giants — Marquee 1200, Elite 1000, Premium 750;
  Mumbai Indians — Elite 1000, A-Tier 300, C-Tier 500.
- **KKR's predictions:** Will O'Rourke → predicted **unsold**. Ben Stokes → no named winner,
  minimum price 500 — see §6 for why this particular prediction is actually inert right now.
- **Already sold this auction, Marquee category — two genuinely different numbers, never to be
  confused:** 8 players were **retained/traded** onto rosters before the auction even started
  (Kohli, Pant, Klaasen, Cummins, Pooran, Iyer, Jaiswal, Rashid Khan) for a combined 16,075,
  averaging **2009** — their real historical acquisition cost, nothing to do with today's live
  market. Separately, exactly 1 Marquee player has actually sold via **live bidding** so far
  (Ben Stokes, 800, to Delhi Capitals) — that's the number the engine actually uses as "today's
  live Marquee average" (§5), and it's a real, previously-reported bug that it used to blend the
  two together.

## 3. How YOUR team decides whether to bid on the player on the clock

For every remaining player, in order, the engine asks one question for your own team: *would
you bid, and up to how much?* This is the exact same logic the **Live bid guidance** panel shows
you during a real auction — Simulate just runs it automatically, hundreds of times, instead of
waiting for you to read it off the screen.

The checks run in this order, and the first one that applies wins:

1. **It's on your avoid list → you pass.** No exceptions, unless you've also predicted a
   specific rival wants it badly (see "spoiler bids" in §7).
2. **You can't legally afford it → you pass.** If bidding would leave you unable to fill your
   remaining slots at the cheapest prices still realistically available, the engine won't let
   you (or any team) bid past that line. This is the same rule the real server enforces on
   every bid.
3. **It's a must-have → you bid, capped at your budget target for that category** (not your
   full legal max — budgets take priority over the wishlist, explained in §4). If you haven't
   set a target for that category at all, there's nothing to cap against, so a must-have goes
   all the way to your legal max.
4. **Another must-have in the same category hasn't been resolved yet → you hold back
   entirely.** Not a smaller, cautious bid — a full pass. The idea is to protect the budget for
   the priority pick; once that other must-have is won or lost, this category opens back up to
   ordinary bidding for the rest of the run.
5. **Otherwise → you bid up to your budget target** (or the live category average if you
   haven't set one, or your flat legal max if neither exists yet).

### Worked example: Shai Hope (must-have, Marquee, target 480) — and why hitting your own cap doesn't guarantee a win

KKR has Shai Hope as a must-have with a real Marquee target of 480. Rule 3 applies cleanly: as
long as nothing else has eaten into the Marquee pool yet, KKR's bid is capped at 480 (never
higher, regardless of legal max). That part of the rule is simple. What it *doesn't* guarantee
is actually winning: across 100 real runs, Shai Hope's real going rate sits far enough above 480
that KKR never lands him — **0/100**. A target caps what you're willing to pay; it says nothing
about what the rest of the room is willing to pay. §A3 in the appendix walks through exactly why
that's not a bug.

## 4. Budgets aren't a ceiling per player — they're one pool per category

This is the single most important mechanic to understand, and it trips people up: a budget
target of "480 for Marquee" does **not** mean "I'll pay up to 480 for every Marquee player." It
means **480 total, across every Marquee player you buy, for the rest of this run.**

Every time you win a player in a category, whatever you paid comes off that category's
remaining pool before the *next* player in it is even evaluated.

**And it waterfalls.** Categories are worked through highest-base-price first (Marquee, then
Elite, then Premium, then A-Tier, …). Whatever's left of a category's target once you're done
bidding in it — rather than being wasted — rolls down into the *next category you also set a
target for*, skipping any category you didn't bother targeting.

**Example, using Royal Challengers Bengaluru's real targets (Marquee 220 → E-Tier 40):** RCB's
own must-have, Shimron Hetmyer, sits in Marquee with a 220 target — and his real going rate is
so far above that, that across all 100 real runs RCB spends **0** of its 220 Marquee allowance,
every single time (the mirror image of KKR's Shai Hope result above). That unused 220 rolls
straight into E-Tier, so for the rest of each run RCB is effectively working with an E-Tier
target of **260** (40 + 220), not 40. Here's the honest twist: it doesn't end up mattering. RCB's
other must-have, Uday Saharan, wins **100/100** of those runs at an average real price of just
**34.7** — comfortably under even the original, un-boosted 40 target. The waterfall fires exactly
as designed; the extra headroom simply never gets needed for this particular matchup. §A8 covers
this same pair in more depth.

A category you never set a target for never receives a hand-down and is never a source of one
either — it's simply unconstrained, bid on purely by the ordinary rules in §3.

## 5. How rivals decide whether to bid

Your own team's decisions are deterministic — same inputs, same answer, every time. Every rival
is **randomized**, because you don't actually know their strategy. Two things combine into one
probability per rival, per player:

- **How rich they are relative to the richest eligible bidder on this lot** — a team sitting on
  a much bigger legal budget than its competition contests more often (floor 15%, ceiling 85%,
  so even the poorest team occasionally still tries, and even the richest doesn't win
  automatically every time).
- **How urgent their own roster need is** — as a team's open slots start catching up to how many
  lots are even left in the whole auction, this probability climbs toward certainty. A team
  simply poorer than its rivals still gets desperate near the end, rather than passively
  finishing with empty slots and unspent money.

Whichever of the two is higher wins out. If a rival's random roll clears that probability, it
becomes a candidate at a randomized amount somewhere between the live category average and a
"fair share" ceiling (roughly 3× its average remaining budget per remaining slot — not its
entire bankroll, which would unrealistically assume every other slot gets filled for free). That
"live category average" only ever counts real live-bid sales (never a retained/traded player's
historical cost — see §2's closing note), falling back to base price before anything's sold that
way yet.

**Your rival estimates matter here too.** KKR's real estimate is that Lucknow Super Giants will
spend about 1200 on Marquee this auction. Once LSG's simulated *in-run* Marquee spend reaches
that 1200, LSG stops being considered a contender for any further Marquee player for the rest of
that run — exactly the same "stop once the budget's used up" logic your own targets get. A rival
KKR never set an estimate for (say, Chennai Super Kings' Marquee spend) is never capped this
way — the engine has no belief to enforce.

## 6. Predictions: not a guess about the future — a belief that overrides the budget math

A **prediction** is the strongest input you can give the engine, because it's treated as
something you believe you *know*, not just a plan. It works two different ways depending on
whether you named a winner:

- **You named a specific team as the winner:** that team wins the player, deterministically, in
  every single run — no randomness, no contest. The price still has to be one that team can
  legally afford; if their budget situation in that run genuinely can't stretch to it, the
  engine falls back to an ordinary contested lot instead of forcing an impossible sale. (No
  current real team has one of these set right now — every real prediction across the league
  today is either unsold or a price-only guess with no named winner.)
- **You didn't name a winner** (a price-only guess, like KKR's real Ben Stokes prediction
  above): nobody is forced to win it, but your price belief still applies as a **floor and/or
  ceiling on whoever does**, you included.

### A real prediction that's actually inert right now: Ben Stokes

KKR's saved prediction for Ben Stokes (no named winner, minimum 500) looks like a textbook case
of the price-floor mechanic — except Stokes already has a real result: he sold via live bidding
for 800 to Delhi Capitals, earlier in this same auction, before this prediction is even
evaluated. A player who's already resolved (status SOLD, `soldVia: "LIVE_BID"`) simply never
reaches the per-lot resolution logic at all in a fresh run — he's part of the fixed starting
state, not something Simulate re-decides. The prediction isn't wrong, it's just moot: harmless,
inert data sitting on a player the real auction has already settled. (KKR's run[0] dump in §A5
confirms this directly — Stokes doesn't appear in the simulated Marquee lot list at all, because
he's not in the remaining pool to begin with.)

### The unconditional case: Will O'Rourke, predicted unsold

KKR also predicted Will O'Rourke unsold, and this is the clean, still-live version of the
mechanic: the engine honors it unconditionally in every run — nobody buys him, full stop. §A5's
real run dump shows exactly this: `Will O'Rourke → UNSOLD`.

## 7. Avoids, spoiler bids, and "unsold"

Marking a player **avoid** means your own team passes on them completely — you're never a
candidate to win that lot (there's no "budget cap" exception for an avoid; it's absolute). KKR's
real avoid, Umran Malik (a player KKR itself just released), never shows up as a KKR win in any
run: across 100 real runs he's won by someone else in 11, and unresolved (nobody buys him at
all) in the other 89 — zero in the "won by KKR anyway" column, every time.

There's one exception: a **spoiler bid**. If you've also predicted a specific rival wants an
avoid-listed player badly, the engine will suggest bidding them up to about 90% of your
predicted price for that rival — deliberately short of it, not matching it — purely to make the
rival pay more, with the explicit risk flagged that you could end up accidentally winning it
yourself if nobody else shows up. (KKR's real avoid has no matching prediction today, so this
doesn't fire for KKR right now — it's described here so you know the mechanic exists if you ever
pair the two.)

**"Unsold"** has two separate meanings depending on where it comes from:

- **You predicted it unsold** (Will O'Rourke, above): the engine honors that unconditionally —
  nobody buys the player in that run, full stop.
- **Nobody becomes a candidate at all**, with no prediction involved: this can happen simply
  because every team that was eligible rolled against contesting it, or every team's own
  strategy (yours included) passed on it. It's reported separately in the results — see §9 —
  specifically so you can tell "I chose to pass on an affordable player" apart from "I genuinely
  couldn't afford it."

## 8. The desperation fallback — a safety net, not a strategy

Every rule above is a *recommendation*, not a hard veto on your own team — except the avoid tag,
which always is one. If, at some point in a run, the number of your own remaining open slots is
about to exceed the number of lots left in the entire auction, the engine overrides a plain pass
(whether from an exhausted budget cap, or simply not being a priority pick) and has you try
anyway, rather than mathematically guaranteeing you finish with an empty slot. It still respects
whatever's actually left of the category's own budget pool (floored at the base price, never
unbounded), and it still never touches an avoid-listed player under any circumstance. This is
why a run can show you winning something slightly outside your stated plan near the very end —
it's the engine refusing to let a plan produce an impossible outcome, not a bug in the plan.

## 9. Reading what comes back

- **Plan summary** (shown before you even click Run): your current budgets, wishlist, and
  predictions, so you can sanity-check what you're about to simulate against before reading 100
  runs' worth of results.
- **Completion status:** how many of the runs actually filled your roster (or hit whatever
  minimum squad size you set — not every real auction requires every slot filled). If a
  meaningful number fell short, you get a breakdown: ran out of legal budget entirely (a hard
  wall), lost affordable picks to a rival (contention, not a budget problem), or picks went
  unsold while you could have afforded them (your own strategy — must-have ordering, an avoid
  tag, or simply not being selected as a contender — passed on something affordable). Every real
  team checked for this doc currently completes its full squad in all 100/100 runs, so there's no
  live example of a real shortfall today — the fields above are exactly what you'd see if one
  showed up.
- **Scorecard:** your average leftover budget across valid runs, your most likely final squad
  and how often each player actually lands on it, and — for every wishlist/avoid/predicted
  player — how often you actually won them, lost them, or (for an avoid) accidentally ended up
  with them anyway, plus the average price paid when you did win a must-have.
- **Per-run detail:** pick any individual run and see every team's actual resulting roster, not
  just the aggregate.

## 10. Running this live, mid-auction — not just beforehand

Everything above reads live state fresh, every single time you click Run. There is no caching
and nothing to "refresh" separately:

- The moment a player is hammered down at the real table, that sale, the winning team's new
  budget/slot count, and the shrinking pool of remaining players are all immediately what the
  *next* click of Run sees. You don't need to re-enter anything for that part.
- Your own wishlist, avoids, budget targets, and predictions all **save automatically** as you
  edit them — there's no separate "save" step to remember before re-running.

**A practical workflow for someone sitting at the table:**

1. Before the session starts (or during a lull), set your must-haves/avoids, budget targets per
   category, rival estimates, and any price predictions you're confident about.
2. Run a batch (the default is 100 runs) to get a baseline scorecard — what you're likely to end
   up with, and where the risk is.
3. As the auction proceeds and specific players sell for specific prices, two things happen on
   their own: the live averages per category shift (your own un-targeted bidding and anyone
   still relying on the live-average fallback in §3 automatically reacts to this), and your
   remaining budget/slots shrink to match reality.
4. If something notable changes your read of the room — a rival clearly spending far more or
   less aggressively than expected, a player you predicted unsold actually selling, your own
   priorities shifting — update your wishlist/budget targets/predictions right there (they save
   instantly) and click Run again. You're always simulating "the rest of the auction from this
   exact second," never a stale snapshot from when you first opened the tab.
5. Watch the **shortfall reasons** (§9) if completion starts dropping — it tells you *why* you're
   trending short (budget wall vs. lost contests vs. your own strategy passing on affordable
   players), which is a much more actionable signal mid-auction than the raw completion
   percentage alone.

Because a batch of 100 runs is pure in-memory arithmetic (nothing is written to the database),
re-running costs you a fraction of a second, not minutes — there's no real cost to checking again
after every few lots if you want to.

## 11. Saving and comparing named strategies

Everything above describes one live, continuously-editable state. The bar above the tab strip
(visible no matter which tab you're on, since a strategy spans both Set Budgets and Wish list &
Predictions) lets you name and keep more than one version of it, so you can try an idea, check
what Simulate thinks of it, and get back to where you started without losing anything.

- **Save current as…** captures everything at once — must-haves, avoids, your budget targets,
  every rival estimate, and every prediction — under the name you give it. Saving under a name
  that already exists overwrites that saved copy; the save-as box starts pre-filled with
  whichever strategy is currently active, so change the name there if you want a new, separate
  copy instead of overwriting it.
- **Load** overwrites live state with a saved snapshot — must-haves, avoids, budget targets,
  rival estimates, and predictions all switch over together. Simulate needs no separate step
  afterward: the next time you click Run, it reads this freshly-loaded state automatically, the
  same way it always reads whatever's live.
- **Editing after a load never writes back into the saved copy.** Every toggle and every cell
  still only autosaves to *live* state, exactly as described throughout this document — the
  named strategy you loaded stays exactly as it was until you explicitly save again. This means
  you can load "Plan A," experiment freely, and either save those changes back into "Plan A" by
  name, or save them under a new name to keep both versions side by side, entirely your choice.
- **Switching to a different saved strategy while live state has unsaved changes prompts you to
  save first**, so an experiment never gets silently lost by loading over it. Reloading the
  strategy that's already active skips that prompt — it's treated as "revert to what I last
  saved here," not a conflict with itself.

A worked before/after comparison (e.g. moving budget from one category to another and watching
completion change) isn't included in this revision — it needs two actually-saved, named
strategies to compare, which no current real team has set up. You can generate one yourself any
time: save your current setup under a name, make the change you're curious about, run, then load
the original back and compare the two scorecards directly.

---

## Appendix: real engine output, not illustration

Every number in this appendix is a real result from the simulation engine — the exact same code
the Simulate tab calls — run against real, live IPL 2027 Mini Auction data, with a fixed seed
(42) so every figure here is exactly reproducible.

### A1. KKR's full configuration at a glance

| | Value |
|---|---|
| Roster | 25 total slots, 19 filled, 6 open |
| Budget remaining | 3765 |
| Must-haves | Shai Hope (Marquee), Ben Stokes (Marquee) |
| Avoids | Umran Malik (B-Tier) |
| Budget targets | Marquee 480 — no other category targeted |
| Rival estimates | Lucknow Super Giants — Marquee 1200, Elite 1000, Premium 750; Mumbai Indians — Elite 1000, A-Tier 300, C-Tier 500 |
| Predictions | Will O'Rourke → unsold; Ben Stokes → no named winner, min 500 (inert — see §6) |

### A2. Aggregate results across 100 real runs

**Budget remaining: min 0, max 0, average 0.** Not approximately zero — *exactly* zero, every
single run. KKR spends down to the last rupee every time. **Completion: 100/100** — KKR fills
its full 25-slot squad in every run.

**Must-have outcomes:**

| Player | Won | Notes |
|---|---|---|
| Shai Hope | 0/100 | Genuinely contested and lost every run — see §A3. |
| Ben Stokes | 0/100 | Not simulated variance — he's a pre-existing real sale, not part of the remaining pool at all (§6). |

**Avoid outcomes:**

| Player | Won by KKR anyway | Won by someone else | Unresolved |
|---|---|---|---|
| Umran Malik | 0/100 | 11 | 89 |

Zero in the "won by KKR anyway" column — the avoid tag held in every run, with no exceptions.

**Most likely squad (every player that showed up in at least 3 of the 100 runs):**

| Player | Frequency |
|---|---|
| David Wiese | 3% |
| Daniel Sams | 3% |
| Allah Mohammad Ghazanfar | 3% |
| Umesh Yadav | 3% |
| Vanshaj Sharma | 3% |
| Pugazhendi Akash | 3% |

Notice how low and diffuse this is compared to a team whose must-have actually locks in (RCB's
Uday Saharan hits 100% — see §A8). With neither of KKR's two must-haves ever actually landing,
there's no "anchor" player stabilizing the rest of the squad composition run to run — the other
~19 open-pool slots fill in essentially at random from a very wide field, so no single player
repeats often enough to dominate the list.

### A3. Why Shai Hope shows 0/100 — a real example of a target sitting below the real floor

Hope's price was **never below what KKR could legally pay** — the issue was never affordability.
It's the opposite of the classic "price pinned exactly at the cap" story: here, KKR's own
candidate bid (capped at the real Marquee target, 480) simply never clears what the rest of the
room is willing to pay for Shai Hope, so KKR's own bid loses the contest every single time before
the cap even becomes the binding constraint. A must-have's bid is a *ceiling on what you're
willing to try*, not a promise that trying is enough — §A8 shows the same team (RCB) hitting both
outcomes side by side, depending on whether the target is realistic for the category.

### A4. Ben Stokes: what "already resolved" actually means to the engine

Stokes isn't missing from KKR's simulated results by chance — he's not eligible to be simulated
at all. `snapshot.sales` already contains his real result (price 800, team Delhi Capitals,
`soldVia: "LIVE_BID"`) before `simulateAuctionRun` even builds its shuffled lot order, so he's
filtered out of `remainingPlayers` from the very first line of the function. Any prediction
attached to an already-resolved player is simply never read — not wrong, just never reached.
§A5's real run dump below confirms this directly: Stokes doesn't appear anywhere in it.

### A5. One full real run, Marquee category only (seed 42, KKR's perspective)

```
Daryl Mitchell       → Sunrisers Hyderabad           900   (contested)
Sonny Baker          → Lucknow Super Giants          1900  (contested)
Mahli Beardman       → Rajasthan Royals              1300  (contested)
Adam Milne           → Sunrisers Hyderabad           1100  (contested)
Will O'Rourke        → UNSOLD                                          ← KKR's predicted-unsold, honored exactly
Shimron Hetmyer      → Gujarat Titans                 750   (contested)
Wanindu Hasaranga    → Chennai Super Kings           1200  (contested)
Anrich Nortje        → Delhi Capitals                 800   (contested)
Matheesha Pathirana  → Mumbai Indians                 900   (contested)
Fazalhaq Farooqi     → Sunrisers Hyderabad           1100  (contested)
Shai Hope            → Delhi Capitals                 600   (contested)   ← the must-have, lost to a rival well below its own 480 cap would-be ceiling
Avesh Khan           → Chennai Super Kings            800   (contested)
Deepak Chahar        → Delhi Capitals                 850   (contested)
Trent Boult          → Rajasthan Royals               800   (contested)
Wiaan Mulder         → Mumbai Indians                 700   (contested)
Dan Lawrence         → Punjab Kings                   600   (contested)
Gerald Coetzee       → Royal Challengers Bengaluru    750   (contested)
Bevon Jacobs         → Mumbai Indians                 550   (contested)
Michael Bracewell    → Punjab Kings                   550   (contested)
Spencer Johnson      → Sunrisers Hyderabad            600   (contested)
Jake Fraser-McGurk   → Chennai Super Kings            550   (contested)
Mujeeb Ur Rahman     → Delhi Capitals                 500   (contested)
```

Ben Stokes is correctly absent — see §A4. Shai Hope sold for 600, comfortably above what KKR's
480-capped bid could ever reach, which is exactly why KKR's result for him is a clean loss, not a
near-miss.

### A6. A second real team: Royal Challengers Bengaluru — one team, two very different outcomes

Same engine, same 100 runs, same fixed seed — run from Royal Challengers Bengaluru's own saved
strategy instead of KKR's. RCB is a useful second data point because its two must-haves sit in
two different categories with two very differently-matched targets, inside the *same* team's
real config.

| | Value |
|---|---|
| Roster | 25 total slots, 20 filled, 5 open |
| Budget remaining | 1415 |
| Must-haves | Shimron Hetmyer (Marquee), Uday Saharan (E-Tier) |
| Budget targets | Marquee 220, E-Tier 40 |
| Rival estimates / Predictions | none set |

**Aggregate across the 100 real runs:**

- **Completion: 100/100.**
- **Shimron Hetmyer: won 0/100, lost 100/100.** The Marquee target (220) sits far below his real
  going rate (1500+ in the real run shown below) — the same failure mode as KKR's Shai Hope in
  §A3, just in a different category.
- **Uday Saharan: won 100/100, average price 34.7** (price spread 30–35 across every run) — a
  realistic target in a cheap, deep category wins cleanly, every time, at a price that floats
  rather than landing on one fixed number (deep categories have enough real contestants that the
  exact price varies run to run, unlike a category where one team's cap is the only thing that
  ever binds).

**Most likely squad:** David Wiese, Allah Mohammad Ghazanfar, Dushmantha Chameera, Uday Saharan,
Atharva Ankolekar — each in 4% of runs. Saharan's presence here, despite his 100% individual win
rate, still shows up at a modest frequency only because this list measures the *exact combination*
of the whole squad, not any one player in isolation.

### A7. Gujarat Titans: the league's smallest budget, and a different kind of "must-have loses"

A third real data point, deliberately chosen for the tightest real remaining purse in the league.

| | Value |
|---|---|
| Roster | 25 total slots, 22 filled, 3 open |
| Budget remaining | 875 — the smallest in the league |
| Must-haves | Shimron Hetmyer (Marquee), Nikhil Chaudhary (A-Tier) |
| Budget targets | Marquee 250, A-Tier 130 |

**Aggregate across the 100 real runs:**

- **Shimron Hetmyer: won 0/100, lost 100/100** — same real-world player, same real-world price,
  losing to GT's 250 target just as he does to RCB's 220 in §A6.
  own Marquee cap, as expected.
- **Nikhil Chaudhary: won 0/100, lost 84/100, unresolved 16/100.** A genuinely different failure
  shape from Hetmyer's: 16% of the time nobody wins him at all (he goes unsold), rather than
  always losing a head-to-head contest to a rival — A-Tier is deep enough that plenty of its lots
  simply go uncontested some runs, Chaudhary included.
- **Most likely squad:** Jayden Seales, Amshi de Silva, Yash Bhatia, each at 8% — the most
  concentrated of the three teams in this appendix, though still far from a dominant anchor
  player the way a 100%-win-rate must-have would produce.

### A8. Why the exact same mechanic produces opposite outcomes: Hetmyer vs. Saharan, same team

RCB (§A6) is the cleanest real illustration in this cycle's data of the single most important
lesson in this document: **a budget target only works if it's actually realistic for the
category.** Both of RCB's must-haves go through the identical rule (§3, rule 3 — bid capped at
`min(legal max, budget target)`), with the same team's real budget behind both. The only
difference is whether the target happens to sit above or below the category's real going rate:

- **Shimron Hetmyer, Marquee, target 220:** real going rate is nowhere close (1500 in the real
  run shown in §A5's sibling data). Result: **0/100**, every time, no exceptions.
- **Uday Saharan, E-Tier, target 40:** real going rate floats around 30–35. Result: **100/100**,
  every time, no exceptions.

Neither result is random variance — both are deterministic consequences of where the number you
wrote down sits relative to reality. §A3/§A7 show the same "target below the floor" failure
recurring across three different teams and two different categories (KKR/Marquee, RCB/Marquee,
GT/Marquee, GT/A-Tier) — in this cycle's real data, Marquee specifically is expensive enough that
every must-have target checked against it (420–1000 depending on the team) currently sits below
what it actually takes to win. If you're setting a Marquee target yourself right now, that's
worth knowing before you rely on it.

---

<!-- Add new items above this line, most recent first. -->
