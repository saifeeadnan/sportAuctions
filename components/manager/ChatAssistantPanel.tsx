"use client";

import { useState } from "react";
import { card, inputClass, buttonSecondary } from "@/lib/ui";
import { askChatAssistantAction, type ChatMessageDisplay } from "@/lib/actions/chatAssistant.actions";

/**
 * POC only — see docs/MANAGER_CHAT_ASSISTANT_PLAN.md. History lives in
 * client state only (no persistence yet); every answer is grounded via real
 * tool calls into the auction engine, never invented by the model.
 */
export function ChatAssistantPanel({
  teamAuctionEntryId,
  onClockPlayerName = null,
}: {
  teamAuctionEntryId: string;
  /** The player currently on the clock, read directly from this page's own
   * live socket state (AnalyticsV2Dashboard's liveState) when rendered on
   * the Live Analytics tab — lets "should I bid on the current player"
   * resolve instantly client-side instead of needing a getCurrentLot tool
   * round-trip. Omitted (null) when rendered outside a live-feed context;
   * the assistant still has getCurrentLot as a fallback either way. */
  onClockPlayerName?: string | null;
}) {
  const [messages, setMessages] = useState<ChatMessageDisplay[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSend() {
    const question = input.trim();
    if (!question || loading) return;
    setInput("");
    setError(null);
    setLoading(true);

    const priorMessages = messages;
    setMessages([...priorMessages, { role: "user", text: question }]);

    const result = await askChatAssistantAction(teamAuctionEntryId, question, priorMessages, onClockPlayerName);
    setLoading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    const answer = result.data!.answer;
    setMessages((prev) => [...prev, { role: "assistant", text: answer }]);
  }

  return (
    <div className={`${card} p-4 flex flex-col gap-3`}>
      <div>
        <h3 className="text-sm font-medium">Ask the assistant (prototype)</h3>
        <p className="text-xs text-black/60 dark:text-solarized-base0">
          Answers are grounded in your real budget, strategy, and bid-guidance numbers — never invented. Running on
          Gemini&apos;s free tier, for testing only.
        </p>
      </div>

      <div className="flex flex-col gap-2 min-h-[8rem] max-h-80 overflow-y-auto">
        {messages.length === 0 && (
          <p className="text-sm text-black/50 dark:text-solarized-base01">
            Try: &quot;Should I bid on &lt;player&gt;?&quot; or &quot;What&apos;s my budget situation?&quot;
          </p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "self-end max-w-[85%]" : "self-start max-w-[85%]"}>
            <p
              className={`text-sm whitespace-pre-wrap rounded-lg px-3 py-2 ${
                m.role === "user"
                  ? "bg-indigo-600 dark:bg-solarized-blue text-white"
                  : "bg-black/[0.04] dark:bg-solarized-base02"
              }`}
            >
              {m.text}
            </p>
          </div>
        ))}
        {loading && <p className="text-sm text-black/50 dark:text-solarized-base01">Thinking…</p>}
      </div>

      {error && <p className="text-xs text-red-600 dark:text-solarized-red">{error}</p>}

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSend();
          }}
          placeholder="Ask a question…"
          disabled={loading}
          className={`${inputClass} flex-1`}
        />
        <button type="button" onClick={handleSend} disabled={loading || !input.trim()} className={buttonSecondary}>
          Ask
        </button>
      </div>
    </div>
  );
}
