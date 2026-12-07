// Proof-of-concept runner for the manager chat assistant — see
// docs/MANAGER_CHAT_ASSISTANT_PLAN.md. Asks a real question, grounded via
// tool calls into the real auction engine, against the real running
// "IPL 2027 Mini Auction" mock data. Not wired into the UI — console only.
//
// Usage: npx tsx scripts/poc-chat-assistant.ts <team-slug> "<question>"
// Example: npx tsx scripts/poc-chat-assistant.ts kkr "Should I bid on Trent Boult?"
import "dotenv/config";
import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { createChatProvider } from "../lib/services/chatProviders/factory";
import { runChatLoop, gatherChatContext } from "../lib/services/chatAssistant.service";
import type { ChatTurn } from "../lib/services/chatProviders/types";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  const [teamSlug, question] = process.argv.slice(2);
  if (!teamSlug || !question) {
    console.error('Usage: npx tsx scripts/poc-chat-assistant.ts <team-slug> "<question>"');
    console.error('Example: npx tsx scripts/poc-chat-assistant.ts kkr "Should I bid on Trent Boult?"');
    process.exit(1);
  }
  const providerName = process.env.CHAT_MODEL_PROVIDER ?? "groq";
  if (providerName === "gemini" && !process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY is not set — add it to .env (get a free key at https://aistudio.google.com/apikey).");
    process.exit(1);
  }
  if (providerName === "groq" && !process.env.GROQ_API_KEY) {
    console.error("GROQ_API_KEY is not set — add it to .env (get a free key at https://console.groq.com/keys).");
    process.exit(1);
  }

  // This manager login is shared across BOTH mock cycles (2025 mega auction
  // and this 2027 mini auction) — scope explicitly to the 2027 auction by
  // name, not just "the first team this manager has," or this silently
  // resolves to the wrong auction's team/budget/strategy.
  const manager = await prisma.user.findUniqueOrThrow({ where: { loginId: `manager-${teamSlug}@mockipl.local` } });
  const auction = await prisma.auction.findFirstOrThrow({ where: { name: "IPL 2027 Mini Auction" } });
  const entry = await prisma.teamAuctionEntry.findFirstOrThrow({
    where: { auctionId: auction.id, team: { managerId: manager.id } },
  });

  const context = await gatherChatContext(entry.id);
  console.log(`\nAsking as: ${context.teamName}`);
  console.log(`Context: budget ${context.budgetRemaining}L, ${context.slotsFilled}/${context.slotsTotal} slots, must-haves: ${context.mustHaveNames.join(", ") || "none"}`);
  console.log(`Question: ${question}\n`);

  const { provider, model } = createChatProvider();
  console.log(`Model: ${providerName}/${model}`);
  const history: ChatTurn[] = [
    {
      role: "user",
      text: `My team's context: ${JSON.stringify(context)}\n\nMy question: ${question}`,
    },
  ];

  const result = await runChatLoop(provider, entry.id, history);

  console.log("--- Answer ---");
  console.log(result.text);
  console.log("\n--- Usage (for the usage-tracking feature in the plan) ---");
  console.log(`Tool calls made: ${result.toolCallsMade.length ? result.toolCallsMade.join(", ") : "(none — answered directly)"}`);
  console.log(`Input tokens: ${result.totalInputTokens}, output tokens: ${result.totalOutputTokens}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
