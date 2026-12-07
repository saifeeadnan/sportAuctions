"use server";

import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { ValidationError } from "@/lib/errors";
import { toActionResult, type ActionResult } from "@/lib/actions/result";
import { createChatProvider } from "@/lib/services/chatProviders/factory";
import { gatherChatContext, runChatLoop } from "@/lib/services/chatAssistant.service";
import type { ChatTurn } from "@/lib/services/chatProviders/types";

// POC only — see docs/MANAGER_CHAT_ASSISTANT_PLAN.md. Deliberately reuses
// the exact same ownership-check pattern as savedStrategy.actions.ts (never
// shared across files in this codebase's convention) rather than a new one,
// per the plan's "Privacy" section: a manager can only ever ask about their
// own team.
async function requireOwnedAnalyticsEntry(teamAuctionEntryId: string) {
  const session = await requireRole("TEAM_MANAGER");

  const entry = await prisma.teamAuctionEntry.findUnique({
    where: { id: teamAuctionEntryId },
    include: { team: true },
  });
  if (!entry || entry.team.managerId !== session.user.id) {
    throw new ValidationError("You do not manage this team");
  }
  if (!entry.analyticsEnabled) {
    throw new ValidationError("The analytics dashboard is not enabled for this team");
  }
  return { session, entry };
}

export type ChatMessageDisplay = { role: "user" | "assistant"; text: string };

export async function askChatAssistantAction(
  teamAuctionEntryId: string,
  question: string,
  priorMessages: ChatMessageDisplay[],
  /** From the live socket state on the Live Analytics tab, if available —
   * lets "the current player on the clock" resolve without a tool
   * round-trip. Null elsewhere; the assistant's getCurrentLot tool is
   * still the fallback either way, this is purely a shortcut. */
  onClockPlayerName: string | null = null
): Promise<ActionResult<{ answer: string; toolCallsMade: string[]; providerName: string; model: string }>> {
  return toActionResult(async () => {
    const { session } = await requireOwnedAnalyticsEntry(teamAuctionEntryId);

    const context = await gatherChatContext(teamAuctionEntryId);
    const onClockLine = onClockPlayerName ? `\nCurrently on the clock: ${onClockPlayerName}` : "";
    const history: ChatTurn[] = [
      ...priorMessages.map((m): ChatTurn => ({ role: m.role, text: m.text })),
      { role: "user", text: `My team's context: ${JSON.stringify(context)}${onClockLine}\n\nMy question: ${question}` },
    ];

    const { provider, providerName, model } = createChatProvider();
    try {
      const result = await runChatLoop(provider, teamAuctionEntryId, history);
      // Audit record — see docs/MANAGER_CHAT_ASSISTANT_PLAN.md. Append-only,
      // best-effort: a logging failure must never fail the manager's actual
      // question, so it's caught and reported separately rather than
      // thrown.
      try {
        await prisma.chatAuditLog.create({
          data: {
            teamAuctionEntryId,
            actorUserId: session.user.id,
            provider: providerName,
            model,
            question,
            answer: result.text,
            toolCallsMade: result.toolCallsMade,
            inputTokens: result.totalInputTokens,
            outputTokens: result.totalOutputTokens,
          },
        });
      } catch (logErr) {
        console.error("[chatAssistant] failed to write ChatAuditLog:", logErr);
      }
      return { answer: result.text, toolCallsMade: result.toolCallsMade, providerName, model };
    } catch (err) {
      // A timeout, a Gemini-side 5xx, or any other provider/network failure
      // is an EXPECTED failure mode for this feature (see the plan's
      // "graceful timeout + fallback" safeguard) — not a bug to crash the
      // page over. toActionResult only converts DomainError/AuthError into a
      // clean { error } result and re-throws everything else, so without
      // this catch a plain thrown Error here hits Next's full error overlay
      // instead of showing inline in the chat panel. Logged server-side
      // since the real message won't survive to the client in production.
      console.error("[chatAssistant] provider call failed:", err);
      throw new ValidationError(
        err instanceof Error ? err.message : "The assistant couldn't answer that — please try again."
      );
    }
  });
}
