import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { allLeagueIds } from "@/lib/auth/guards";
import { cardInteractive } from "@/lib/ui";
import { Badge } from "@/components/ui/Badge";

export default async function AuctioneerHomePage() {
  const session = await auth();
  const leagueIds = allLeagueIds(session!);

  const auctions = await prisma.auction.findMany({
    where: {
      status: { in: ["PRE_AUCTION_LOCKED", "BIDDING"] },
      tournament: leagueIds ? { leagueId: { in: leagueIds } } : undefined,
    },
    include: { tournament: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div>
      <h1 className="text-xl font-semibold mb-6">Auctions to run</h1>

      {auctions.length === 0 ? (
        <p className="text-black/60 dark:text-solarized-base0">
          No auctions are ready for bidding right now.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {auctions.map((a) => (
            <li key={a.id}>
              <Link
                href={`/auctioneer/auctions/${a.id}/console`}
                className={`${cardInteractive} flex items-center justify-between px-4 py-3`}
              >
                <span>
                  {a.name} &middot;{" "}
                  <span className="text-black/60 dark:text-solarized-base0">
                    {a.tournament.name}
                  </span>
                </span>
                <Badge variant={a.status === "BIDDING" ? "info" : "warning"}>{a.status}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
