// The only place in this feature that branches on provider — see
// docs/MANAGER_CHAT_ASSISTANT_PLAN.md ("Provider abstraction"). Everything
// else only ever talks to the ChatModelProvider interface.
import { ValidationError } from "@/lib/errors";
import { createGeminiProvider } from "./gemini";
import { createGroqProvider } from "./groq";
import type { ChatModelProvider } from "./types";

export function createChatProvider(): ChatModelProvider {
  const providerName = process.env.CHAT_MODEL_PROVIDER ?? "groq";

  switch (providerName) {
    case "gemini": {
      if (!process.env.GEMINI_API_KEY) throw new ValidationError("Chat assistant isn't configured (missing GEMINI_API_KEY).");
      return createGeminiProvider(process.env.GEMINI_API_KEY);
    }
    case "groq": {
      if (!process.env.GROQ_API_KEY) throw new ValidationError("Chat assistant isn't configured (missing GROQ_API_KEY).");
      return createGroqProvider(process.env.GROQ_API_KEY);
    }
    default:
      throw new ValidationError(`Unknown CHAT_MODEL_PROVIDER: "${providerName}"`);
  }
}
