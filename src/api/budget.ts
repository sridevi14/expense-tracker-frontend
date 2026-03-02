import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import client from "./client";

export interface Budget {
  id: string;
  user_id: string;
  month: string;
  amount: number;
  created_at: string;
  updated_at: string;
}

export function useGetBudget(month: string) {
  return useQuery({
    queryKey: ["budget", month],
    queryFn: async () => {
      const res = await client.get<{ data: Budget | null }>(`/budget?month=${month}`);
      return res.data.data;
    },
    enabled: !!month,
  });
}

export function useUpsertBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { month: string; amount: number }) => {
      const res = await client.put<{ data: Budget }>("/budget", data);
      return res.data.data;
    },
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ["budget", variables.month] });
      qc.invalidateQueries({ queryKey: ["expense-summary"] });
    },
  });
}
