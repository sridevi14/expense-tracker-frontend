import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import client from "./client";

/** A message in Anthropic's wire format — kept opaque, we just echo it back. */
export interface AgentMessage {
  role: "user" | "assistant";
  content: unknown[];
}

export interface ToolCall {
  name: string;
  input: Record<string, unknown>;
  result?: unknown;
  error?: string;
}

export interface PendingAction {
  tool: string;
  input: Record<string, unknown>;
  summary: string;
}

export interface AgentTurn {
  reply: string;
  tool_calls: ToolCall[];
  pending_action?: PendingAction;
  messages: AgentMessage[];
}

export interface ChatRequest {
  message?: string;
  history: AgentMessage[];
  confirm?: PendingAction;
}

/** Tools that change data — used to decide when to refresh the dashboard. */
const WRITE_TOOLS = new Set([
  "add_expense",
  "update_expense",
  "delete_expense",
  "set_budget",
]);

export function useAssistantEnabled() {
  return useQuery({
    queryKey: ["chat-status"],
    queryFn: async () => {
      const res = await client.get<{ data: { enabled: boolean } }>("/chat/status");
      return res.data.data.enabled;
    },
    staleTime: Infinity,
    retry: false,
  });
}

export function useChat() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (req: ChatRequest) => {
      const res = await client.post<{ data: AgentTurn }>("/chat", req);
      return res.data.data;
    },
    onSuccess: (turn) => {
      // Any tool that actually wrote something should be reflected in the UI
      // immediately, so the dashboard updates while the chat is still open.
      const wrote = turn.tool_calls.some(
        (call) => WRITE_TOOLS.has(call.name) && !call.error && call.result
      );
      if (wrote) {
        qc.invalidateQueries({ queryKey: ["expenses"] });
        qc.invalidateQueries({ queryKey: ["expense-summary"] });
        qc.invalidateQueries({ queryKey: ["budget"] });
      }
    },
  });
}
