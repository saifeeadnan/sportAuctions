"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { submitFantasyTeamAction } from "@/lib/actions/fantasyTeam.actions";
import type { RatedPlayer } from "@/lib/teamStrength";
import { TeamStrengthSummary } from "@/components/manager/TeamStrengthSummary";
import { RosterRibbon } from "@/components/roster/RosterRibbon";
import { card, inputClass, buttonPrimary, tabsTrack, tabItem } from "@/lib/ui";
import { Badge } from "@/components/ui/Badge";

type PlayerOption = RatedPlayer & {
  id: string;
  name: string;
  photoUrl: string | null;
  categoryName: string;
  status: string;
  price: string;
};

function formatAmount(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

export function FantasyTeamForm({
  auctionId,
  cap,
  budget,
  players,
  lockedPlayerId,
  selfPickRequired,
  isCricket,
  fantasyTeamId,
  initialSelected,
  initialName,
  onSaved,
}: {
  auctionId: string;
  cap: number;
  budget: string;
  players: PlayerOption[];
  /** The viewer's own auction-player entry, if any — only force-included
   * and locked when `selfPickRequired` is also true; may be non-null even
   * when it isn't (a genuine self-match on an auction that doesn't require
   * one), in which case it's just a normal, freely-toggleable pick. */
  lockedPlayerId: string | null;
  selfPickRequired: boolean;
  isCricket: boolean;
  /** Omitted = this form is building a brand-new team (subject to the
   * auction's max-teams-per-user cap); provided = editing this specific
   * existing team. */
  fantasyTeamId?: string;
  initialSelected?: string[];
  initialName?: string;
  onSaved?: (team: { id: string }) => void;
}) {
  const router = useRouter();
  const isLockedPick = (id: string) => selfPickRequired && id === lockedPlayerId;
  const [selected, setSelected] = useState<Set<string>>(
    new Set([...(selfPickRequired && lockedPlayerId ? [lockedPlayerId] : []), ...(initialSelected ?? [])])
  );
  const [name, setName] = useState(initialName ?? "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const budgetTotal = Number(budget);

  const priceByCategory = new Map<string, number>();
  for (const p of players) {
    if (!priceByCategory.has(p.categoryName)) {
      priceByCategory.set(p.categoryName, Number(p.price));
    }
  }
  const categories = Array.from(priceByCategory.keys()).sort(
    (a, b) => (priceByCategory.get(b) ?? 0) - (priceByCategory.get(a) ?? 0)
  );
  const [activeCategory, setActiveCategory] = useState<string>(categories[0] ?? "");

  function toggle(id: string) {
    if (isLockedPick(id)) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        if (next.size >= cap) return prev;
        const player = players.find((p) => p.id === id);
        const currentTotal = players
          .filter((p) => next.has(p.id))
          .reduce((sum, p) => sum + Number(p.price), 0);
        if (player && currentTotal + Number(player.price) > budgetTotal) return prev;
        next.add(id);
      }
      return next;
    });
  }

  async function handleSubmit() {
    if (
      selected.size < cap &&
      !window.confirm(
        `Your fantasy team has ${selected.size} of ${cap} players. Save it anyway?`
      )
    ) {
      return;
    }
    setLoading(true);
    setError(null);
    const result = await submitFantasyTeamAction(auctionId, Array.from(selected), name, fantasyTeamId);
    setLoading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.data) onSaved?.(result.data);
    router.refresh();
  }

  const totalPrice = players
    .filter((p) => selected.has(p.id))
    .reduce((sum, p) => sum + Number(p.price), 0);
  const budgetRemainingAfterSelection = budgetTotal - totalPrice;

  const visiblePlayers = players.filter((p) => p.categoryName === activeCategory);

  const teamSoFar: RatedPlayer[] = players.filter((p) => selected.has(p.id));

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm max-w-xs">
        Team name (optional)
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. The Strikers"
          maxLength={60}
          className={inputClass}
        />
      </label>

      <p className="text-sm">
        Budget: {budget} &middot; Used: {formatAmount(totalPrice)} &middot; Left:{" "}
        <span className={budgetRemainingAfterSelection < 0 ? "text-red-600 dark:text-solarized-red" : ""}>
          {formatAmount(budgetRemainingAfterSelection)}
        </span>
      </p>

      <details className={card} open>
        <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">
          Build
        </summary>
        <div className="px-4 pb-4 flex flex-col gap-4">
          <div className={tabsTrack}>
            {categories.map((cat) => {
              const selectedInCategory = players.filter(
                (p) => p.categoryName === cat && selected.has(p.id)
              ).length;
              const totalInCategory = players.filter((p) => p.categoryName === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={tabItem(activeCategory === cat)}
                >
                  {cat} ({selectedInCategory}/{totalInCategory})
                </button>
              );
            })}
          </div>

          <ul className="flex flex-col gap-1.5">
            {visiblePlayers.map((p) => {
              const isLocked = isLockedPick(p.id);
              const isUnsold = p.status !== "SOLD";
              const wouldExceedBudget =
                !selected.has(p.id) && totalPrice + Number(p.price) > budgetTotal;
              return (
                <li key={p.id}>
                  <label className={`${card} flex items-center gap-2 text-sm px-3 py-2`}>
                    <input
                      type="checkbox"
                      checked={selected.has(p.id)}
                      onChange={() => toggle(p.id)}
                      disabled={
                        isLocked ||
                        (!selected.has(p.id) &&
                          (selected.size >= cap || wouldExceedBudget || isUnsold))
                      }
                    />
                    <span className="flex-1">
                      {p.name} {p.position ? `(${p.position})` : ""}
                      {isLocked ? " — you (always included)" : ""}
                    </span>
                    <Badge variant={p.status === "SOLD" ? "success" : "neutral"}>
                      {p.status === "SOLD" ? "Sold" : "Unsold"}
                    </Badge>
                    <span className="text-black/60 dark:text-solarized-base0">{p.price}</span>
                  </label>
                </li>
              );
            })}
          </ul>

          {error && <p className="text-sm text-red-600 dark:text-solarized-red">{error}</p>}

          <button
            onClick={handleSubmit}
            disabled={loading}
            className={`${buttonPrimary} self-start`}
          >
            {loading ? "Saving…" : "Save fantasy team"}
          </button>
        </div>
      </details>

      <details className={card}>
        <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">
          Current team ({selected.size})
        </summary>
        <div className="px-4 pb-4 flex flex-col gap-4">
          {isCricket && <TeamStrengthSummary players={teamSoFar} squadSize={cap} />}
          <RosterRibbon
            grid
            highlightId={lockedPlayerId}
            players={players
              .filter((p) => selected.has(p.id))
              .map((p) => ({
                id: p.id,
                playerName: p.name,
                photoUrl: p.photoUrl,
                position: p.position,
                soldPrice: p.price,
              }))}
          />
        </div>
      </details>
    </div>
  );
}
