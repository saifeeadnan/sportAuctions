"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { submitDraftAction } from "@/lib/actions/auction.actions";
import type { RatedPlayer } from "@/lib/teamStrength";
import { TeamStrengthSummary } from "@/components/manager/TeamStrengthSummary";
import { isAtOrOverCap } from "@/lib/auction/categoryCaps";
import { card, buttonPrimary, tabsTrack, tabItem } from "@/lib/ui";

type PlayerOption = RatedPlayer & {
  id: string;
  name: string;
  categoryName: string;
  basePrice: string;
};

function formatAmount(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

export function DraftForm({
  entryId,
  cap,
  squadSize,
  budgetRemaining,
  confirmedPlayers,
  players,
  initialSelected,
  lockedPlayerId,
  isCricket,
  categoryCaps,
}: {
  entryId: string;
  cap: number;
  /** Full target roster size — not the same as `cap`, which is only the
   * slots still open for this draft round. */
  squadSize: number;
  budgetRemaining: string;
  confirmedPlayers: RatedPlayer[];
  players: PlayerOption[];
  initialSelected: string[];
  lockedPlayerId?: string;
  isCricket: boolean;
  /** Advisory only — never blocks a pick, just annotates each category tab.
   * Keyed by category name. */
  categoryCaps: Record<string, number | null>;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(
    new Set(lockedPlayerId ? [...initialSelected, lockedPlayerId] : initialSelected)
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  const budget = Number(budgetRemaining);

  const basePriceByCategory = new Map<string, number>();
  for (const p of players) {
    if (!basePriceByCategory.has(p.categoryName)) {
      basePriceByCategory.set(p.categoryName, Number(p.basePrice));
    }
  }
  const categories = Array.from(basePriceByCategory.keys()).sort(
    (a, b) => (basePriceByCategory.get(b) ?? 0) - (basePriceByCategory.get(a) ?? 0)
  );
  const [activeCategory, setActiveCategory] = useState<string>(categories[0] ?? "");

  function toggle(id: string) {
    if (id === lockedPlayerId) return;
    setSaved(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        if (next.size >= cap) return prev;
        const player = players.find((p) => p.id === id);
        const currentTotal = players
          .filter((p) => next.has(p.id))
          .reduce((sum, p) => sum + Number(p.basePrice), 0);
        if (player && currentTotal + Number(player.basePrice) > budget) return prev;
        next.add(id);
      }
      return next;
    });
  }

  async function handleSubmit() {
    setLoading(true);
    setError(null);
    const result = await submitDraftAction(entryId, Array.from(selected));
    setLoading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setSaved(true);
    router.refresh();
  }

  const totalBasePrice = players
    .filter((p) => selected.has(p.id))
    .reduce((sum, p) => sum + Number(p.basePrice), 0);
  const budgetRemainingAfterSelection = budget - totalBasePrice;

  const visiblePlayers = players.filter((p) => p.categoryName === activeCategory);

  const teamSoFar: RatedPlayer[] = [
    ...confirmedPlayers,
    ...players.filter((p) => selected.has(p.id)),
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* Pinned just below the nav bar so the running budget total is always
          on screen while scrolling through the player pool, no matter how
          long the confirmed-roster column next to it gets. */}
      <div className="sticky top-14 z-10 -mx-1 px-1 pt-1 pb-2 bg-white/95 dark:bg-solarized-base03/70 backdrop-blur-sm rounded-lg flex flex-col gap-2">
        <p className="text-sm">
          Selected {selected.size}/{cap} &middot; Budget remaining:{" "}
          <span
            className={
              budgetRemainingAfterSelection < 0
                ? "text-red-600 dark:text-solarized-red font-medium"
                : "font-medium"
            }
          >
            {formatAmount(budgetRemainingAfterSelection)}
          </span>
        </p>
        {isCricket && <TeamStrengthSummary players={teamSoFar} squadSize={squadSize} />}
      </div>

      <div className={tabsTrack}>
        {categories.map((cat) => {
          const selectedInCategory = players.filter(
            (p) => p.categoryName === cat && selected.has(p.id)
          ).length;
          const totalInCategory = players.filter((p) => p.categoryName === cat).length;
          const categoryCap = categoryCaps[cat] ?? null;
          const atCategoryCap = isAtOrOverCap(selectedInCategory, categoryCap);
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={tabItem(activeCategory === cat)}
            >
              {cat} ({selectedInCategory}/{totalInCategory})
              {categoryCap != null && (
                <span className={atCategoryCap ? "text-amber-600 dark:text-solarized-yellow" : undefined}>
                  {" "}
                  · cap {categoryCap}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ~15 rows: each row is 36px (text-sm + py-2) plus a 6px gap between
          them and 16px of container padding — 15*36 + 14*6 + 16 = 640px. */}
      <div className={`${card} max-h-[640px] overflow-y-auto`}>
        <ul className="flex flex-col gap-1.5 p-2">
          {visiblePlayers.map((p) => {
            const isLocked = p.id === lockedPlayerId;
            const wouldExceedBudget =
              !selected.has(p.id) && totalBasePrice + Number(p.basePrice) > budget;
            return (
              <li key={p.id}>
                <label className="flex items-center gap-2 text-sm px-3 py-2 rounded-lg hover:bg-black/[0.03] dark:hover:bg-solarized-base01/20 transition-colors">
                  <input
                    type="checkbox"
                    checked={selected.has(p.id)}
                    onChange={() => toggle(p.id)}
                    disabled={
                      isLocked ||
                      (!selected.has(p.id) && (selected.size >= cap || wouldExceedBudget))
                    }
                  />
                  <span className="flex-1">
                    {p.name} {p.position ? `(${p.position})` : ""}
                    {isLocked ? " — you (locked in)" : ""}
                  </span>
                  <span className="text-black/60 dark:text-solarized-base0">base {p.basePrice}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>

      {error && <p className="text-sm text-red-600 dark:text-solarized-red">{error}</p>}
      {saved && <p className="text-sm text-emerald-600 dark:text-solarized-green">Draft submitted.</p>}

      <button onClick={handleSubmit} disabled={loading} className={`${buttonPrimary} self-start`}>
        {loading ? "Submitting…" : "Submit draft"}
      </button>
    </div>
  );
}
