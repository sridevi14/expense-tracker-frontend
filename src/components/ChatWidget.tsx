import { useEffect, useRef, useState } from "react";
import {
  useAssistantEnabled,
  useChat,
  type AgentMessage,
  type PendingAction,
  type ToolCall,
} from "../api/chat";

interface ChatEntry {
  role: "user" | "assistant";
  text: string;
  toolCalls?: ToolCall[];
  pending?: PendingAction;
  /** Set once a pending action has been resolved, so the buttons disappear. */
  resolved?: "confirmed" | "cancelled";
  error?: boolean;
}

const SUGGESTIONS = [
  "Spent 250 on lunch today",
  "How much did I spend this month?",
  "What's my biggest category?",
  "Show my last 5 expenses",
];

/** Human-readable label for a tool the agent ran. */
const TOOL_LABELS: Record<string, string> = {
  add_expense: "Added expense",
  update_expense: "Updated expense",
  delete_expense: "Deleted expense",
  list_expenses: "Looked up expenses",
  get_summary: "Read spending summary",
  list_categories: "Read categories",
  get_budget: "Read budget",
  set_budget: "Set budget",
};

function toolLabel(call: ToolCall) {
  const base = TOOL_LABELS[call.name] ?? call.name.replace(/_/g, " ");
  if (call.error) return `${base} — failed`;

  const result = call.result as Record<string, unknown> | undefined;
  if (result?.status === "confirmation_required") return `${base} — needs confirmation`;

  if (call.name === "add_expense" && result?.amount != null) {
    return `${base}: ₹${result.amount} · ${String(result.category ?? "")}`;
  }
  return base;
}

export default function ChatWidget() {
  const { data: enabled } = useAssistantEnabled();
  const chat = useChat();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [history, setHistory] = useState<AgentMessage[]>([]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [entries, chat.isPending]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const send = (message: string) => {
    const text = message.trim();
    if (!text || chat.isPending || enabled === false) return;

    setInput("");
    setEntries((prev) => [...prev, { role: "user", text }]);

    chat.mutate(
      { message: text, history },
      {
        onSuccess: (turn) => {
          setHistory(turn.messages);
          setEntries((prev) => [
            ...prev,
            {
              role: "assistant",
              text: turn.reply,
              toolCalls: turn.tool_calls,
              pending: turn.pending_action,
            },
          ]);
        },
        onError: (err: unknown) => {
          const detail =
            (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data
              ?.error?.message ?? "Something went wrong. Please try again.";
          setEntries((prev) => [...prev, { role: "assistant", text: detail, error: true }]);
        },
      }
    );
  };

  const resolvePending = (index: number, action: PendingAction, confirmed: boolean) => {
    setEntries((prev) =>
      prev.map((entry, i) =>
        i === index ? { ...entry, resolved: confirmed ? "confirmed" : "cancelled" } : entry
      )
    );

    if (!confirmed) {
      setEntries((prev) => [...prev, { role: "assistant", text: "Okay, cancelled." }]);
      return;
    }

    chat.mutate(
      { confirm: action, history },
      {
        onSuccess: (turn) => {
          setHistory(turn.messages);
          setEntries((prev) => [
            ...prev,
            { role: "assistant", text: turn.reply, toolCalls: turn.tool_calls },
          ]);
        },
        onError: () => {
          setEntries((prev) => [
            ...prev,
            { role: "assistant", text: "That action failed.", error: true },
          ]);
        },
      }
    );
  };

  const reset = () => {
    setEntries([]);
    setHistory([]);
  };

  return (
    <>
      {/* Launcher */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close assistant" : "Open assistant"}
        className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-600/30 flex items-center justify-center transition-all hover:scale-105 cursor-pointer"
      >
        {open ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
        )}
      </button>

      {/* Panel */}
      {open && (
        <div className="fixed bottom-24 right-6 z-40 w-[min(26rem,calc(100vw-3rem))] h-[min(34rem,calc(100vh-9rem))] bg-white rounded-2xl shadow-2xl border border-gray-100 flex flex-col overflow-hidden">
          <header className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gradient-to-r from-indigo-600 to-indigo-500">
            <div>
              <h2 className="text-sm font-semibold text-white">Assistant</h2>
              <p className="text-[11px] text-indigo-100">Add expenses and ask about your spending</p>
            </div>
            {entries.length > 0 && (
              <button
                onClick={reset}
                className="text-[11px] text-indigo-100 hover:text-white px-2 py-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </header>

          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            {enabled === false && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                The assistant is switched off because the backend has no{" "}
                <code className="font-mono">LLM_API_KEY</code>. Set it in{" "}
                <code className="font-mono">expense-tracker-backend/.env</code> and restart the
                server.
              </div>
            )}

            {entries.length === 0 && enabled !== false && (
              <div className="space-y-3">
                <p className="text-sm text-gray-500">
                  Tell me what you spent, or ask me about your expenses.
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="text-xs px-3 py-1.5 rounded-full border border-gray-200 text-gray-600 hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {entries.map((entry, i) => (
              <div key={i} className={entry.role === "user" ? "flex justify-end" : "space-y-2"}>
                {entry.role === "user" ? (
                  <div className="max-w-[85%] bg-indigo-600 text-white text-sm rounded-2xl rounded-br-sm px-3.5 py-2">
                    {entry.text}
                  </div>
                ) : (
                  <>
                    {entry.toolCalls && entry.toolCalls.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {entry.toolCalls.map((call, j) => (
                          <span
                            key={j}
                            className={`inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-lg border ${
                              call.error
                                ? "bg-red-50 border-red-100 text-red-600"
                                : "bg-gray-50 border-gray-100 text-gray-500"
                            }`}
                          >
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                              <path d="M20 6 9 17l-5-5" />
                            </svg>
                            {toolLabel(call)}
                          </span>
                        ))}
                      </div>
                    )}

                    {entry.text && (
                      <div
                        className={`max-w-[90%] text-sm rounded-2xl rounded-bl-sm px-3.5 py-2 whitespace-pre-wrap ${
                          entry.error
                            ? "bg-red-50 text-red-700"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {entry.text}
                      </div>
                    )}

                    {entry.pending && !entry.resolved && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 space-y-2">
                        <p className="text-xs text-amber-800">{entry.pending.summary}</p>
                        <div className="flex gap-2">
                          <button
                            onClick={() => resolvePending(i, entry.pending!, true)}
                            disabled={chat.isPending}
                            className="text-xs font-medium px-3 py-1.5 rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            onClick={() => resolvePending(i, entry.pending!, false)}
                            disabled={chat.isPending}
                            className="text-xs font-medium px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}

            {chat.isPending && (
              <div className="flex gap-1 px-1">
                {[0, 150, 300].map((delay) => (
                  <span
                    key={delay}
                    className="w-1.5 h-1.5 rounded-full bg-gray-300 animate-bounce"
                    style={{ animationDelay: `${delay}ms` }}
                  />
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="border-t border-gray-100 p-3 flex gap-2"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={enabled === false ? "Assistant unavailable" : "Spent 250 on lunch…"}
              disabled={enabled === false}
              className="flex-1 text-sm px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
            />
            <button
              type="submit"
              disabled={chat.isPending || !input.trim() || enabled === false}
              className="px-3.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              aria-label="Send"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m22 2-7 20-4-9-9-4 20-7z" />
              </svg>
            </button>
          </form>
        </div>
      )}
    </>
  );
}
