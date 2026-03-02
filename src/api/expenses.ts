import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import client from "./client";

export interface Expense {
  id: string;
  user_id: string;
  category_id: string;
  category_name: string;
  amount: number;
  description: string;
  expense_date: string;
  created_at: string;
  updated_at: string;
}

export interface ExpenseSummary {
  total_amount: number;
  count: number;
  by_category: {
    category_id: string;
    category_name: string;
    total_amount: number;
    count: number;
  }[];
  by_day_of_week: {
    day_of_week: string;
    total_amount: number;
    count: number;
  }[];
}

export interface ExpenseFilters {
  category_id?: string;
  start_date?: string;
  end_date?: string;
  cursor?: string;
  limit?: number;
}

export function useExpenses(filters: ExpenseFilters = {}) {
  return useQuery({
    queryKey: ["expenses", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.category_id) params.set("category_id", filters.category_id);
      if (filters.start_date) params.set("start_date", filters.start_date);
      if (filters.end_date) params.set("end_date", filters.end_date);
      if (filters.cursor) params.set("cursor", filters.cursor);
      if (filters.limit) params.set("limit", String(filters.limit));

      const res = await client.get<{ data: Expense[]; next_cursor?: string }>(
        `/expenses?${params.toString()}`
      );
      return res.data;
    },
  });
}

export function useExpenseSummary(startDate?: string, endDate?: string) {
  return useQuery({
    queryKey: ["expense-summary", startDate, endDate],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (startDate) params.set("start_date", startDate);
      if (endDate) params.set("end_date", endDate);

      const res = await client.get<{ data: ExpenseSummary }>(
        `/expenses/summary?${params.toString()}`
      );
      return res.data.data;
    },
  });
}

export function useCreateExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: {
      category_id: string;
      amount: number;
      description: string;
      expense_date: string;
    }) => {
      const res = await client.post<{ data: Expense }>("/expenses", data);
      return res.data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["expense-summary"] });
    },
  });
}

export function useUpdateExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...data
    }: {
      id: string;
      category_id: string;
      amount: number;
      description: string;
      expense_date: string;
    }) => {
      const res = await client.put<{ data: Expense }>(`/expenses/${id}`, data);
      return res.data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["expense-summary"] });
    },
  });
}

export function useDeleteExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await client.delete(`/expenses/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["expense-summary"] });
    },
  });
}
