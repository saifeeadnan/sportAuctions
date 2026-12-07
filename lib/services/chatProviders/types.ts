// Provider-agnostic chat-model interface — see
// docs/MANAGER_CHAT_ASSISTANT_PLAN.md ("Provider abstraction"). Nothing
// outside a provider's own adapter file (gemini.ts, future claude.ts) may
// import that provider's SDK types directly; everything else in the chat
// assistant feature only ever talks to the shapes below.

export type ChatRole = "user" | "assistant" | "tool";

export type ToolCall = { id: string; name: string; args: Record<string, unknown> };
export type ToolResult = { id: string; name: string; result: unknown };

export type ChatTurn = {
  role: ChatRole;
  text?: string;
  /** All tool calls made in ONE assistant turn (a provider may call several
   * tools in parallel) — kept together, never split across ChatTurns. */
  toolCalls?: ToolCall[];
  /** All results for a toolCalls turn, likewise returned together as one
   * turn — splitting results across multiple turns is the same mistake as
   * splitting the calls themselves (providers learn the wrong pattern). */
  toolResults?: ToolResult[];
  /** Opaque, provider-specific continuity data for this whole turn (e.g.
   * Gemini's thoughtSignature) that must be echoed back verbatim. The
   * shared orchestration loop never reads or constructs this — it only
   * carries it through unchanged between a provider's send() calls. */
  providerData?: unknown;
};

/** JSON-Schema-like — close enough to both Gemini's parametersJsonSchema and
 * Anthropic's input_schema that each adapter's translation is mechanical. */
export type ToolDefinition = {
  name: string;
  description: string;
  parameters: { type: "object"; properties: Record<string, unknown>; required?: string[] };
};

export type ChatUsage = { inputTokens: number; outputTokens: number };

export type ChatModelResponse =
  | { kind: "text"; text: string; usage: ChatUsage }
  | { kind: "tool_calls"; calls: ToolCall[]; usage: ChatUsage; providerData?: unknown };

export interface ChatModelProvider {
  send(input: { systemPrompt: string; tools: ToolDefinition[]; history: ChatTurn[] }): Promise<ChatModelResponse>;
}
