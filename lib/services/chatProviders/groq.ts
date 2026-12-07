// The ONLY file in this feature allowed to import "groq-sdk". Groq's API is
// OpenAI-compatible chat-completions — confirmed against the installed SDK
// (groq-sdk 1.6.0) directly: ChatCompletionTool.function is a plain
// JSON-Schema FunctionDefinition, tool_calls carry arguments as a JSON
// STRING (not an object, unlike Gemini — must JSON.parse), and a tool
// result is one SEPARATE { role: "tool", tool_call_id, content } message
// per call, not batched into one message like Gemini's functionResponse
// parts are. No thoughtSignature-style continuity data exists here.
import Groq, { APIConnectionTimeoutError } from "groq-sdk";
import type { ChatCompletionMessageParam, ChatCompletionTool } from "groq-sdk/resources/chat/completions";
import type { ChatModelProvider, ChatTurn, ToolDefinition, ChatModelResponse } from "./types";

const REQUEST_TIMEOUT_MS = 20_000;

function toGroqTools(tools: ToolDefinition[]): ChatCompletionTool[] {
  return tools.map((t) => ({
    type: "function",
    function: { name: t.name, description: t.description, parameters: t.parameters },
  }));
}

function toGroqMessages(history: ChatTurn[]): ChatCompletionMessageParam[] {
  return history.flatMap((turn): ChatCompletionMessageParam[] => {
    if (turn.toolCalls) {
      return [
        {
          role: "assistant",
          content: null,
          tool_calls: turn.toolCalls.map((c) => ({
            id: c.id,
            type: "function",
            function: { name: c.name, arguments: JSON.stringify(c.args) },
          })),
        },
      ];
    }
    if (turn.toolResults) {
      // One message PER result — Groq/OpenAI-style requires this, unlike
      // Gemini which batches every functionResponse into one message.
      return turn.toolResults.map((r) => ({ role: "tool", tool_call_id: r.id, content: JSON.stringify(r.result) }));
    }
    return [{ role: turn.role === "assistant" ? "assistant" : "user", content: turn.text ?? "" }];
  });
}

export function createGroqProvider(apiKey: string): ChatModelProvider & { model: string } {
  const client = new Groq({ apiKey });
  // The SDK's own README consistently uses this as its example model —
  // trusted over a possibly-stale external model-name list, same practice
  // as the Gemini adapter. Groq also hosts Meta's Llama models directly
  // (e.g. meta-llama/llama-4-maverick-17b-128e-instruct) — point
  // GROQ_MODEL_NAME at one of those for a Meta model through this exact
  // same adapter, no separate provider needed.
  const model = process.env.GROQ_MODEL_NAME ?? "openai/gpt-oss-20b";

  return {
    model,
    async send({ systemPrompt, tools, history }): Promise<ChatModelResponse> {
      const messages: ChatCompletionMessageParam[] = [
        { role: "system", content: systemPrompt },
        ...toGroqMessages(history),
      ];

      let completion;
      try {
        completion = await client.chat.completions.create(
          { model, messages, tools: toGroqTools(tools) },
          { timeout: REQUEST_TIMEOUT_MS }
        );
      } catch (err) {
        if (err instanceof APIConnectionTimeoutError) {
          throw new Error(`Groq request timed out after ${REQUEST_TIMEOUT_MS / 1000}s — try again.`);
        }
        throw err;
      }

      const usage = {
        inputTokens: completion.usage?.prompt_tokens ?? 0,
        outputTokens: completion.usage?.completion_tokens ?? 0,
      };

      const message = completion.choices[0]?.message;
      if (message?.tool_calls && message.tool_calls.length > 0) {
        return {
          kind: "tool_calls",
          calls: message.tool_calls.map((tc) => ({
            id: tc.id,
            name: tc.function.name,
            args: JSON.parse(tc.function.arguments) as Record<string, unknown>,
          })),
          usage,
        };
      }
      return { kind: "text", text: message?.content ?? "", usage };
    },
  };
}
