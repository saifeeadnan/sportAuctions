# Manager Chat Assistant — Free-Tier Prototype Plan

**Status:** Written 2026-12-07; a working POC has since been built on top of this plan — the provider abstraction (`lib/services/chatProviders/`), the shared loop and tools (`lib/services/chatAssistant.service.ts`), a console runner (`scripts/poc-chat-assistant.ts`), and a live UI panel on the Live Analytics tab. Real findings from actually running it are folded into the sections below (marked where relevant) rather than kept as a separate changelog. Originally Gemini-only; **Groq is now the default provider** (see "Groq provider" below) after Gemini's free tier proved too rate-limited for even solo testing.

## Goal

Let a manager ask questions during a live auction ("should I bid on this player?", "who can still afford a Marquee pick?", "what's my realistic ceiling here?") and get answers grounded in this app's own real, computed numbers — not the model guessing at arithmetic. Prototype it for free on Gemini first to validate the architecture before spending anything on a production (Claude) build.

## Scope: v1 vs later

- **v1 (this plan): reactive Q&A only.** Manager opens a chat panel, asks a question, gets an answer. No unprompted/proactive messages.
- **Later:** a proactive layer that pushes a tip into the live view without being asked (e.g. "you're about to be outbid on a must-have"). Needs a trigger/decision layer and real UX thought (so it's not naggy) — deliberately out of scope here. See the earlier conversation in this session for that tradeoff discussion.

## Architecture

```
Manager (Analytics v2 UI)
  -> new chat panel/tab, sends a message
  -> server action: gatherChatContext(teamAuctionEntryId)
       - pulls live AuctionState (same source useAuctionSocket uses)
       - pulls this manager's Strategy / budget targets / rival estimates
     -> calls Gemini with:
          - system instructions (assistant's role, how to use tools, tone)
          - the gathered context serialized as structured text/JSON
          - the manager's message
          - tool/function declarations wrapping existing service functions
     -> Gemini either answers directly or requests a function call
     -> server executes the requested function against REAL app data
        (never invents numbers itself)
     -> result goes back to Gemini -> final answer
  <- streamed response back to the manager
```

The key design rule carried over from the earlier discussion: **the model never does auction math itself.** Every number in an answer ("your realistic max bid is X", "GT can afford about Y more picks") comes from a tool call into this app's existing pure functions, not from the LLM.

## Data / context to gather per message

All of this already exists in the codebase — no new data pipeline needed, just a function that assembles it for the prompt:

- Live `AuctionState` (`lib/services/auctionState.service.ts` / `getAuctionState`) — who's on the clock, current bid, every team's `budgetRemaining`/`slotsFilled`.
- This manager's `Strategy` (`getStrategyForEntry`) — must-haves, avoids, budget targets.
- `getPredictionsForEntry` — their predictions, if relevant to the question.
- Optionally the full `loadAuctionAnalyticsSnapshot` when a question is broader than "the current lot."

Don't dump all of this into every prompt — pass a compact summary (team name, budget, slots, must-haves/avoids by name, current on-clock player if any) and let **tool calls** fetch anything deeper the question actually needs.

## Privacy: no cross-manager data leakage

**A design requirement, not an afterthought:** a manager's question, chat history, or any of their private data must never surface in another manager's conversation. This matters more here than in the rest of Analytics v2, because a free-text LLM answer is a much easier place to accidentally leak something than a typed UI field is.

- `gatherChatContext(entryId)` only ever reads the **calling** manager's own `teamAuctionEntryId` for anything private — their Strategy, budget targets, rival estimates, predictions. It may read **public** live-auction facts about other teams (`budgetRemaining`, `slotsFilled`, actual sales — already visible to everyone on the live auction view), but never another team's private `Strategy`/`RivalCategoryBudgetEstimate`/prediction rows, even though they live in the same database.
- Every tool call takes `entryId` from the authenticated session, server-side — never from the model's own tool-call arguments or raw client input. That closes off the obvious failure mode: a prompt-injected message (or just a bug) talking the model into fetching a *different* team's entry. Reuse the existing ownership-check pattern (`requireOwnedAnalyticsEntry()` in `lib/actions/savedStrategy.actions.ts`) rather than writing a new one.
- If chat history is persisted (the optional `ChatMessage` table below), every read/write goes through that same ownership check, scoped by `teamAuctionEntryId` — there's no shared/global conversation log, and no feature (now or later) reads one manager's messages into another's context.
- If a manager asks about a rival ("what's RCB's situation?"), the assistant answers only from **public** data — the same numbers already visible on the live auction / Set Budgets screens — never from RCB's private strategy. This is the exact boundary `RivalCategoryEstimateTable`'s existing "Never shown to anyone else" comment already draws elsewhere in the app; chat just needs to respect it too.
- Secondary leakage vector, already noted above but worth repeating here: Gemini's free tier may use prompt content to improve Google's products. That's not manager-to-manager leakage, but it is data leaving the system — acceptable for mock/prototype data, not for anything real once this goes to production.

## Tools to expose (v1 shortlist)

Wrap these as Gemini function declarations, each a thin pass-through to the real function:

| Tool | Wraps | Use for |
|---|---|---|
| `getBidGuidance` | `computeBidGuidance` + `computeMaxBid` (`lib/auction/guidance.ts`, `lib/auction/maxBid.ts`) | "Should I bid on this player?" |
| `getRivalAffordability` | `computeRivalCategoryEstimates` (`lib/auction-analytics/rivalCategoryEstimate.ts`) | "Who can still afford a Marquee pick?" |
| `getWishlistStatus` | `computeWishlistFeasibility` | "Am I on track for my must-haves?" |
| `getTeamSnapshot` | live `AuctionState` team entry | "What's my/their remaining budget and slots?" |

**Deliberately NOT exposed in v1:** `simulateAuctionRuns` (the Monte Carlo engine). It's heavier (runs up to thousands of iterations) and not built for sub-second chat latency — if a question clearly wants a simulation ("what are my odds of landing X?"), either run a small fixed-count run server-side with a tight timeout, or have the assistant point the manager to the existing Simulate tab instead of trying to wedge it into chat. Revisit after v1 is working.

## New pieces to build

1. **`GEMINI_API_KEY` env var** (free tier, from [Google AI Studio](https://aistudio.google.com)) — add to `.env`, not committed.
2. **`lib/services/chatProviders/types.ts`** (new) — the provider-agnostic interface and shared types. See "Provider abstraction" below — this is what makes swapping models easy, and it's a day-1 design decision, not a later refactor.
3. **`lib/services/chatProviders/gemini.ts`** (new) — the Gemini-specific adapter implementing that interface. All `@google/genai`-specific code lives only here.
4. **`lib/services/chatAssistant.service.ts`** (new) — `gatherChatContext(entryId)`, the tool implementations (each a thin wrapper around an existing pure function), and the single shared tool-call orchestration loop — written once, against the interface, never against a specific provider's SDK types.
5. **`lib/actions/chatAssistant.actions.ts`** (new) — a server action `askChatAssistantAction(entryId, message, history)` that picks a provider (env-configured) and calls the shared orchestration loop.
6. **A chat panel component** — simplest home is a new tab or a floating panel inside `AnalyticsV2Dashboard.tsx`, reusing the same `tabsTrack`/`card` primitives as the rest of v2.
7. **Persistence (optional for v1):** a `ChatMessage` table (`teamAuctionEntryId`, `role`, `content`, `createdAt`) if you want history to survive a page refresh. Skip it for the very first prototype — keep history in client state only.
8. **Entitlement flag (optional for v1):** mirror `analyticsEnabled` with a `chatEnabled` flag if you want to gate this per-team like the rest of Analytics v2. Skip for the prototype; just build it behind the existing `analyticsEnabled` check.
9. **`ChatUsageLog` Prisma model + `lib/services/chatProviders/pricing.ts`** — see "Usage tracking per manager" below. Not needed for the very first Gemini-only prototype (Gemini's free tier costs nothing to track), but add it before offering a paid provider as a choice.

## Gemini free-tier specifics (verify at implementation time — this shifts)

- **Package:** `@google/genai` (current JS/TS SDK as of this research — confirmed via Google's own docs). Install with `npm install @google/genai`.
- **Client:** `import { GoogleGenAI } from "@google/genai"; const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });`
- **Function calling:** declare tools as a `tools: [{ functionDeclarations: [...] }]` array, schema is a subset of OpenAPI schema (similar shape to JSON Schema, close to what the Anthropic tool `input_schema` already looks like in this codebase's style).
- **Automatic function-call handling** exists in the SDK but — per the docs — is only automatic on the *streaming* methods; it's off by default outside of that. For this prototype, start with the **manual loop** (call `generateContent`, check `functionCalls` on the response, execute, send `functionResponse` back) since that mirrors the Claude tool-use loop pattern and makes the later migration cleaner.
- **Model name:** Google's own docs disagree across pages on the current free Flash model string — confirm the exact current one at [ai.google.dev](https://ai.google.dev/gemini-api/docs/function-calling) before writing code, don't hardcode from memory.
- **Free tier limits — CORRECTED after actually hitting the real wall:** the "~1,500 requests/day" estimate in this plan's first draft was wrong. Google cut Flash's free-tier daily quota from 250/day to a hard **20 requests/day, per model**, in late 2025 — confirmed live via a real `429 RESOURCE_EXHAUSTED` during this feature's own testing, well under an hour of normal back-and-forth testing. Two things that matter in practice:
  - **Quotas are per-model, not per-account** — `gemini-3.5-flash` silently aliases to `gemini-3.6-flash` server-side (and shares its quota); switching the model string (e.g. to `gemini-3.1-flash-lite`) gets a fresh, separate 20/day bucket when one runs out.
  - **This makes the free tier workable for solo prototyping (a handful of test questions) but genuinely not viable for anything beyond that** — even a single afternoon of iterative testing by one person can exhaust it. This is a hard floor under the "rate limits" risk already listed below, not just a cost concern: the free tier cannot support real multi-manager use at all, which is exactly why this was always meant as a validate-the-architecture step before a paid Claude build, not a path to running free on auction day.
  - Google's free tier may use prompt content to improve their products — fine for mock/test data, don't point it at anything sensitive.

## Rough code sketch: the Gemini adapter internally (TypeScript)

This is what `lib/services/chatProviders/gemini.ts` does inside its `send()` method — i.e. the ONLY place `@google/genai` gets imported anywhere in this feature. It implements the `ChatModelProvider` interface from "Provider abstraction" above; nothing here is called directly by the action or the shared loop.

```typescript
// lib/services/chatProviders/gemini.ts — sketch only, verify SDK method names before use
import { GoogleGenAI, type FunctionDeclaration, Type } from "@google/genai";
import type { ChatModelProvider, ChatTurn, ToolDefinition, ChatModelResponse } from "./types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

function toGeminiTools(tools: ToolDefinition[]): FunctionDeclaration[] {
  return tools.map((t) => ({ name: t.name, description: t.description, parameters: { type: Type.OBJECT, ...t.parameters } }));
}

function toGeminiContents(history: ChatTurn[]) {
  // Translate the canonical ChatTurn[] into Gemini's `contents` shape here —
  // the one place this mapping exists.
  return history.map((turn) => {
    if (turn.toolCall) return { role: "model", parts: [{ functionCall: turn.toolCall }] };
    if (turn.toolResult) return { role: "user", parts: [{ functionResponse: { name: turn.toolResult.name, response: { result: turn.toolResult.result } } }] };
    return { role: turn.role === "assistant" ? "model" : "user", parts: [{ text: turn.text }] };
  });
}

export const geminiProvider: ChatModelProvider = {
  async send({ systemPrompt, tools, history }): Promise<ChatModelResponse> {
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL_NAME ?? "gemini-flash-latest", // CONFIRM current free model string before use
      contents: toGeminiContents(history),
      config: { systemInstruction: systemPrompt, tools: [{ functionDeclarations: toGeminiTools(tools) }] },
    });

    if (response.functionCalls?.length) {
      return { kind: "tool_calls", calls: response.functionCalls.map((c, i) => ({ id: `call_${i}`, name: c.name, args: c.args ?? {} })) };
    }
    return { kind: "text", text: response.text ?? "" };
  },
};
```

Re-verify the exact `FunctionDeclaration`/`Type` import names and the `generateContent` response shape against current Gemini docs when you actually implement it (SDK surfaces shift) — but note that even if they shift, only this one file is affected.

## Groq provider (now the default)

Added as the second real implementation of `ChatModelProvider` — see `lib/services/chatProviders/groq.ts` — specifically because Gemini's free tier turned out to be too rate-limited for even solo prototyping (see the corrected free-tier numbers above). The provider abstraction's actual payoff showed up immediately here: adding Groq touched exactly one new adapter file plus a small factory, never the shared loop, tools, or UI.

- **Package:** `groq-sdk` (official, confirmed via the installed SDK's own types — OpenAI-compatible chat-completions shape).
- **Key mechanical differences from Gemini**, both confirmed against the installed SDK rather than assumed:
  - Tool-call arguments arrive as a JSON **string** (`tc.function.arguments`), not a parsed object — must `JSON.parse()` it, unlike Gemini's already-parsed `args`.
  - A tool result is **one separate `{ role: "tool", tool_call_id, content }` message per call**, not batched into one message the way Gemini's `functionResponse` parts are.
  - No Gemini-style `thoughtSignature`/continuity data to carry through — Groq's adapter is simpler because of it.
- **Reliability, in practice:** no 503 "high demand" errors and no daily-quota 429s hit during this session's testing — a meaningful, direct contrast with Gemini's free tier, consistent with Groq's whole value proposition being dedicated low-latency inference hardware.
- **Default model:** `openai/gpt-oss-20b` (OpenAI's own open-weight model, hosted on Groq) — the SDK's own README consistently uses this as its example, so trusted over a possibly-stale external model list, same practice as the Gemini default.
- **"Can we use Meta's Llama models?" — checked live, not assumed:** calling `client.models.list()` directly against this account's real key showed **no general-purpose Llama chat model currently active** — only two small `llama-prompt-guard` models, which are content-safety classifiers, not usable for this feature's conversational tool-calling. Llama 4 (Scout/Maverick) had been available on Groq per older research, but is not in this account's live model list as of this testing (Dec 2026) — Groq's lineup changes often (Llama 3.3 70B was deprecated in August 2026). If you want to re-check, the same `models.list()` call is the way to verify rather than trust a cached web search.
- **Env:** `GROQ_API_KEY` (free, from [console.groq.com/keys](https://console.groq.com/keys)), optional `GROQ_MODEL_NAME` override.
- **Provider selection:** `CHAT_MODEL_PROVIDER=groq` (the factory's default) or `gemini` — see `lib/services/chatProviders/factory.ts`, the one place in the codebase that branches on provider, exactly as designed below.

## Provider abstraction: swap models easily, by design

This is a day-1 architectural decision, not something to retrofit later: **nothing outside one small adapter file should know which LLM provider is in use.**

### The interface

```typescript
// lib/services/chatProviders/types.ts
export type ChatRole = "user" | "assistant" | "tool";

export type ChatTurn = {
  role: ChatRole;
  text?: string;
  toolCall?: { id: string; name: string; args: Record<string, unknown> };
  toolResult?: { id: string; name: string; result: unknown };
};

// Canonical tool shape — JSON-Schema-like, since both Gemini's
// functionDeclarations and Anthropic's input_schema are close enough to
// this that each adapter's translation is mechanical, not a redesign.
export type ToolDefinition = {
  name: string;
  description: string;
  parameters: { type: "object"; properties: Record<string, unknown>; required?: string[] };
};

export type ChatModelResponse =
  | { kind: "text"; text: string }
  | { kind: "tool_calls"; calls: { id: string; name: string; args: Record<string, unknown> }[] };

// Every provider adapter implements exactly this. Nothing else in the
// codebase is allowed to import a provider's own SDK types directly.
export interface ChatModelProvider {
  send(input: {
    systemPrompt: string;
    tools: ToolDefinition[];
    history: ChatTurn[];
  }): Promise<ChatModelResponse>;
}
```

### One shared orchestration loop, written once

```typescript
// lib/services/chatAssistant.service.ts — provider-agnostic
export async function runChatLoop(
  provider: ChatModelProvider,
  systemPrompt: string,
  tools: ToolDefinition[],
  history: ChatTurn[],
  executeTool: (name: string, args: Record<string, unknown>) => Promise<unknown>,
  maxRounds = 4 // see "Limits" below — bounds a runaway tool-call loop
): Promise<string> {
  for (let round = 0; round < maxRounds; round++) {
    const response = await provider.send({ systemPrompt, tools, history });
    if (response.kind === "text") return response.text;

    for (const call of response.calls) {
      const result = await executeTool(call.name, call.args);
      history.push({ role: "assistant", toolCall: call });
      history.push({ role: "tool", toolResult: { id: call.id, name: call.name, result } });
    }
  }
  throw new Error("Chat assistant did not converge to an answer");
}
```

This loop never imports `@google/genai` or the Anthropic SDK — it only knows about `ChatModelProvider`/`ChatTurn`/`ToolDefinition`. `gatherChatContext()`, the tool implementations, and this loop are 100% reusable across providers unchanged.

### Provider adapters (the only provider-specific code)

- **`lib/services/chatProviders/gemini.ts`** — implements `ChatModelProvider.send()` using `@google/genai`: translates `ToolDefinition[]` into Gemini's `functionDeclarations` shape, translates `ChatTurn[]` into Gemini's `contents` array, and translates Gemini's response (`functionCalls` or plain text) back into `ChatModelResponse`.
- **`lib/services/chatProviders/claude.ts`** (later) — same interface, using the Anthropic SDK: `ToolDefinition` → `input_schema`, `ChatTurn[]` → `messages[]` with `tool_use`/`tool_result` blocks, Claude's response → `ChatModelResponse`. Provider-specific concerns that have no Gemini equivalent (extended thinking blocks, `refusal` stop reasons, parallel-tool-call batching rules) are handled *inside this file only* — they never leak into the shared loop or its types.
- **A tiny factory** picks the adapter from an env var: `CHAT_MODEL_PROVIDER=gemini` (default while prototyping) or `claude` — one `if`/`switch`, nowhere else in the codebase branches on provider.

### Why this is worth doing now, not later

- **Testability:** since the shared loop only depends on the `ChatModelProvider` interface, you can write a trivial fake provider for unit tests (no real API calls, no cost, no flakiness) and test `gatherChatContext`/tool-execution/loop logic in isolation. If a fake provider slots in cleanly, that's the proof the abstraction is actually clean.
- **Real swap cost later:** adding Claude becomes "write one new adapter file," not "touch the chat feature." Confirms the earlier plan's migration-path idea, but makes it structural instead of aspirational.
- **Model, defaults, and other provider config stay inside each adapter** (e.g. `GEMINI_MODEL_NAME`, future `CLAUDE_MODEL_ID` env vars) — the shared code never hardcodes a model string.

## Letting the manager pick their model

Since the provider abstraction already routes every request through one `ChatModelProvider` interface, this is a small extension, not a new design: `lib/services/chatProviders/factory.ts` already picks a provider from the `CHAT_MODEL_PROVIDER` env var (`groq` by default, `gemini` also wired up) — it just needs to also accept a per-request/per-manager choice instead of being fixed server-wide.

- `askChatAssistantAction(entryId, message, { provider })` — `provider` comes from a small selector in the chat panel ("Groq" / "Gemini" / "Claude" once that adapter exists) instead of being fixed by env var for everyone.
- Default every manager to Groq (free, and the more reliable of the two free options tested). Let them switch explicitly to anything that costs real money once a paid provider (Claude) exists — since you (the app owner) pay for API usage regardless of which model a manager picks, every switch to a paid provider should be a visible, deliberate choice, not a hidden default.
- Persist the manager's last choice as a convenience (client-side `localStorage`, or a small per-`TeamAuctionEntry` preference field if you want it to survive devices) — not critical for v1.
- This only works well once usage tracking (below) exists — otherwise there's no way to see that one manager quietly switched everyone's chat to the expensive option.

## Usage tracking per manager (billing stays offline for now)

Not real billing — no payment processor, no charges. The goal is just **visibility**: know how much each manager's chat usage actually costs, so you can settle up manually (offline) later if you choose to, and so you can cap runaway usage before it matters.

### Data model

```prisma
model ChatUsageLog {
  id                 String           @id @default(cuid())
  teamAuctionEntryId String
  teamAuctionEntry   TeamAuctionEntry @relation(fields: [teamAuctionEntryId], references: [id], onDelete: Cascade)
  provider           String           // "gemini" | "claude"
  model              String           // exact model id/string used, e.g. "gemini-flash-latest" or "claude-sonnet-5-5"
  inputTokens        Int
  outputTokens       Int
  estimatedCostUsd   Decimal          // computed from the pricing table below at write time
  createdAt          DateTime         @default(now())

  @@index([teamAuctionEntryId])
}
```

### Where the numbers come from

- Extend the canonical `ChatModelResponse` type (in `chatProviders/types.ts`) to always carry a `usage: { inputTokens: number; outputTokens: number }` field. Both the Gemini and Anthropic SDKs return token usage on every response — each adapter just needs to read its own provider's usage field and map it into this canonical shape, same translation pattern as everything else in the abstraction.
- **`lib/services/chatProviders/pricing.ts`** (new) — a small `{ provider, model } -> { inputPer1M, outputPer1M }` table, kept as plain config (not hardcoded into logic) since prices change over time. Gemini's free tier is $0 while under quota; note the paid rate too for once you exceed it. Claude's current rates are already documented in this project's Claude API skill reference.
- One `ChatUsageLog` row is written **per completed manager turn** (i.e. once per `runChatLoop` call, after it returns), summing token usage across every internal tool-call round of that one turn — not one row per round-trip. A usage row should map to "one question the manager asked," not to internal plumbing.

### Surfacing it

**Shown to the manager, not just the admin — a requirement, not a nicety.** Every manager should see their own chat usage/cost directly in the chat panel, always visible, without needing admin access:

- **Running total**, prominent in the chat panel header or footer — e.g. "~$0.12 used this auction" — scoped to this auction (sum of this `teamAuctionEntryId`'s `ChatUsageLog` rows), not lifetime across every past mock auction.
- **Per-message cost**, shown right after each answer (e.g. a small "~$0.003" tag under the response) — direct feedback as they chat, which matters most once a manager is using a paid provider by choice and can see in real time what that choice costs.
- **Breakdown by provider** if a manager has used more than one (e.g. "$0.00 Gemini + $0.09 Claude") — useful once model choice (above) is live, so switching providers has a visible, immediate cost signal rather than a surprise later.
- **Privacy note:** this reuses the exact same scoping as the rest of chat — a manager's usage query is always filtered to their own `teamAuctionEntryId` through the same ownership check (`requireOwnedAnalyticsEntry()`), so no manager can see another's usage or cost. Same boundary as everything in the "Privacy" section above, just applied to a new kind of data.
- **Admin-facing aggregate** (across all teams) is still useful for your own offline settling-up, but is secondary now — start with a one-off query for that; the per-manager display above is the part that actually needs building.
- **Ties into the cost caps from "Limits" below:** once this log exists, the per-manager rate limit can be a real **cost** ceiling (e.g. "stop after $X of usage this auction"), not just a request-count guess — and the same running total feeds both the manager's display and that cap.

## Open questions / risks

- **Grounding vs. hallucination:** even with tools, the model could still answer a question that *doesn't* trigger a tool call with a made-up number. Mitigate with a strict system prompt ("never state a budget/price/odds number without calling a tool for it") and spot-check during testing.
- **Latency:** chat needs to feel responsive during a live auction — a multi-round tool-call loop adds round trips. Keep the v1 tool set small and fast (all of the listed tools are cheap, synchronous computations already used elsewhere in the app).
- **Rate limits:** free-tier Gemini limits are generous enough for solo prototyping but not for 10 managers hammering it during the real Dec 16 event — this plan is explicitly for *pre-event prototyping*, not for running live on auction day.
- **Scope creep into "proactive":** resist pulling in the proactive-feedback idea while v1 reactive Q&A isn't even built yet.

## Suggested order of work

1. Get a free Gemini API key, confirm the current free Flash model name and SDK version.
2. Build `gatherChatContext()` + the 4 tool wrappers in `chatAssistant.service.ts` — pure functions, testable without touching the LLM at all.
3. Build the manual tool-call loop against Gemini, test from a script (not the UI yet) with a handful of real questions against the live mock auction.
4. Once answers are reliably grounded and fast enough, build the chat panel UI and wire it into Analytics v2.
5. Only then: revisit whether to move to Claude, add persistence, add an entitlement flag, or consider the proactive-feedback layer.
