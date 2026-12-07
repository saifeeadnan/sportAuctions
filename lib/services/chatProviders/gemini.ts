// The ONLY file in this feature allowed to import "@google/genai". Every
// shape here is translated to/from the provider-agnostic types in ./types —
// confirmed against the installed SDK (@google/genai 3.7.0) directly, not
// guessed: FunctionDeclaration.parametersJsonSchema takes a plain
// JSON-Schema object, Part.functionCall/functionResponse carry the tool-call
// round trip, and GenerateContentResponseUsageMetadata reports
// promptTokenCount/candidatesTokenCount.
import { GoogleGenAI, type FunctionDeclaration, type Content, type Part } from "@google/genai";
import type { ChatModelProvider, ChatTurn, ToolDefinition, ChatModelResponse } from "./types";

function toGeminiTools(tools: ToolDefinition[]): FunctionDeclaration[] {
  return tools.map((t) => ({
    name: t.name,
    description: t.description,
    parametersJsonSchema: t.parameters,
  }));
}

function toGeminiContents(history: ChatTurn[]): Content[] {
  return history.map((turn) => {
    if (turn.toolCalls) {
      // Replay the exact original parts for this whole turn (including any
      // thoughtSignature, which newer Gemini models require echoed back
      // verbatim) when we have them — never split a turn's calls across
      // multiple contents, and never drop the raw parts for a reconstructed
      // minimal version unless we truly have nothing else.
      const rawParts = turn.providerData as Part[] | undefined;
      const parts: Part[] = rawParts ?? turn.toolCalls.map((c) => ({ functionCall: { id: c.id, name: c.name, args: c.args } }));
      return { role: "model", parts };
    }
    if (turn.toolResults) {
      return {
        role: "user",
        parts: turn.toolResults.map((r) => ({ functionResponse: { id: r.id, name: r.name, response: { result: r.result } } })),
      };
    }
    return { role: turn.role === "assistant" ? "model" : "user", parts: [{ text: turn.text ?? "" }] };
  });
}

// Default request timeout — without one, a slow/overloaded Gemini response
// (the free tier's "high demand" 503s seen during this feature's own
// testing can also manifest as just hanging, not erroring) leaves the chat
// panel stuck on "Thinking…" forever with nothing surfaced to the manager.
// Matches the "graceful timeout + fallback" safeguard from the plan doc.
const REQUEST_TIMEOUT_MS = 20_000;

export function createGeminiProvider(apiKey: string): ChatModelProvider & { model: string } {
  const ai = new GoogleGenAI({ apiKey });
  // Free-tier Flash quota is a HARD 20 requests/day, per model (confirmed
  // live via a real 429 RESOURCE_EXHAUSTED during this feature's own
  // testing — Google cut this from 250/day in late 2025, info that wasn't
  // reflected in this session's earlier, now-corrected ~1,500/day estimate).
  // "gemini-3.5-flash" (this file's first default) silently aliases to
  // "gemini-3.6-flash" server-side and shares its quota, which ran out
  // during testing; "gemini-3.1-flash-lite" is a separate quota bucket that
  // worked when 3.6's was exhausted. Still just a prototyping stopgap —
  // override via env without touching this file.
  const model = process.env.GEMINI_MODEL_NAME ?? "gemini-3.1-flash-lite";

  return {
    model,
    async send({ systemPrompt, tools, history }): Promise<ChatModelResponse> {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      let response;
      try {
        response = await ai.models.generateContent({
          model,
          contents: toGeminiContents(history),
          config: {
            systemInstruction: systemPrompt,
            tools: [{ functionDeclarations: toGeminiTools(tools) }],
            abortSignal: controller.signal,
          },
        });
      } catch (err) {
        if (controller.signal.aborted) {
          throw new Error(`Gemini request timed out after ${REQUEST_TIMEOUT_MS / 1000}s — the model may be overloaded, try again.`);
        }
        throw err;
      } finally {
        clearTimeout(timeout);
      }

      const usage = {
        inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
      };

      // Read raw parts (not the response.functionCalls convenience getter)
      // and keep the WHOLE turn's parts together as providerData — a
      // thoughtSignature can live on a part other than the functionCall
      // itself, and splitting the turn per-call is what caused the
      // "missing thought_signature" 400 on the next turn.
      const parts = response.candidates?.[0]?.content?.parts ?? [];
      const callParts = parts.filter((p) => p.functionCall);
      if (callParts.length > 0) {
        return {
          kind: "tool_calls",
          calls: callParts.map((p, i) => ({
            id: p.functionCall!.id ?? `call_${i}`,
            name: p.functionCall!.name ?? "",
            args: p.functionCall!.args ?? {},
          })),
          providerData: parts,
          usage,
        };
      }
      return { kind: "text", text: response.text ?? "", usage };
    },
  };
}
