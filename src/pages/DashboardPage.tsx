import { useMemo, useState } from "react";
import { useExpenseSummary, useExpenses } from "../api/expenses";
import { useGetBudget, useUpsertBudget } from "../api/budget";

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
  }).format(amount);
}

const CATEGORY_COLORS: Record<string, string> = {
  Food: "bg-orange-400",
  Transport: "bg-blue-400",
  Shopping: "bg-pink-400",
  Bills: "bg-red-400",
  Entertainment: "bg-purple-400",
  Health: "bg-green-400",
  Other: "bg-gray-400",
};

const CATEGORY_BAR_COLORS: Record<string, string> = {
  Food: "bg-orange-400",
  Transport: "bg-blue-400",
  Shopping: "bg-pink-400",
  Bills: "bg-red-400",
  Entertainment: "bg-purple-400",
  Health: "bg-green-400",
  Other: "bg-gray-400",
};

function getCategoryColor(name: string) {
  return CATEGORY_COLORS[name] ?? "bg-indigo-400";
}

function getCategoryBarColor(name: string) {
  return CATEGORY_BAR_COLORS[name] ?? "bg-indigo-400";
}

const DAY_ORDER = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function toMonthKey(year: number, month: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

function toMonthLabel(year: number, month: number) {
  return new Date(year, month, 1).toLocaleString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

function getMonthRange(year: number, month: number) {
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0);
  return {
    start_date: start.toISOString().split("T")[0],
    end_date: end.toISOString().split("T")[0],
  };
}

export default function DashboardPage() {
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [showBudgetEdit, setShowBudgetEdit] = useState(false);
  const [budgetInput, setBudgetInput] = useState("");

  const monthKey = toMonthKey(selectedYear, selectedMonth);
  const { start_date, end_date } = useMemo(
    () => getMonthRange(selectedYear, selectedMonth),
    [selectedYear, selectedMonth]
  );

  const { data: summary, isLoading: summaryLoading } = useExpenseSummary(
    start_date,
    end_date
  );
  const { data: recentExpenses, isLoading: recentLoading } = useExpenses({
    limit: 8,
  });
  const { data: budget } = useGetBudget(monthKey);
  const upsertBudget = useUpsertBudget();

  const prevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedYear((y) => y - 1);
      setSelectedMonth(11);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    const today = new Date();
    if (
      selectedYear === today.getFullYear() &&
      selectedMonth === today.getMonth()
    )
      return;
    if (selectedMonth === 11) {
      setSelectedYear((y) => y + 1);
      setSelectedMonth(0);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const isCurrentMonth =
    selectedYear === now.getFullYear() && selectedMonth === now.getMonth();

  const spent = summary?.total_amount ?? 0;
  const budgetAmount = budget?.amount ?? 0;
  const remaining = budgetAmount - spent;
  const budgetUsedPct = budgetAmount > 0 ? Math.min((spent / budgetAmount) * 100, 100) : 0;

  const maxCategoryAmount = useMemo(() => {
    if (!summary?.by_category?.length) return 0;
    return Math.max(...summary.by_category.map((c) => c.total_amount));
  }, [summary]);

  const sortedDays = useMemo(() => {
    if (!summary?.by_day_of_week?.length) return [];
    const map = new Map(summary.by_day_of_week.map((d) => [d.day_of_week, d]));
    return DAY_ORDER.map((day) => map.get(day) ?? { day_of_week: day, total_amount: 0, count: 0 });
  }, [summary]);

  const maxDayAmount = useMemo(() => {
    if (!sortedDays.length) return 0;
    return Math.max(...sortedDays.map((d) => d.total_amount));
  }, [sortedDays]);

  const highestDay = useMemo(() => {
    if (!sortedDays.length || maxDayAmount === 0) return null;
    return sortedDays.find((d) => d.total_amount === maxDayAmount);
  }, [sortedDays, maxDayAmount]);

  const handleBudgetSave = () => {
    const amount = parseFloat(budgetInput);
    if (isNaN(amount) || amount <= 0) return;
    upsertBudget.mutate(
      { month: monthKey, amount },
      {
        onSuccess: () => {
          setShowBudgetEdit(false);
          setBudgetInput("");
        },
      }
    );
  };

  const progressColor =
    budgetUsedPct >= 90
      ? "bg-red-500"
      : budgetUsedPct >= 70
      ? "bg-yellow-400"
      : "bg-emerald-500";

  return (
    <div className="space-y-6">
      {/* Header + Month Picker */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
          <p className="text-gray-400 text-sm mt-0.5">Your spending overview</p>
        </div>
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2 shadow-sm">
          <button
            onClick={prevMonth}
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-100 transition text-gray-500 cursor-pointer font-bold"
          >
            ‹
          </button>
          <span className="text-sm font-semibold text-gray-800 w-32 text-center">
            {toMonthLabel(selectedYear, selectedMonth)}
          </span>
          <button
            onClick={nextMonth}
            disabled={isCurrentMonth}
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-100 transition text-gray-500 cursor-pointer font-bold disabled:opacity-30"
          >
            ›
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Spent */}
        <div className="bg-gradient-to-br from-indigo-600 to-indigo-500 text-white rounded-2xl p-5 shadow-md">
          <p className="text-indigo-200 text-xs font-semibold uppercase tracking-wide">
            Total Spent
          </p>
          <p className="text-2xl font-bold mt-2">
            {summaryLoading ? "..." : formatCurrency(spent)}
          </p>
          <p className="text-indigo-200 text-xs mt-1">
            {summaryLoading ? "" : `${summary?.count ?? 0} transactions`}
          </p>
        </div>

        {/* Budget */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-gray-400 text-xs font-semibold uppercase tracking-wide">
              Budget
            </p>
            <button
              onClick={() => {
                setBudgetInput(budgetAmount > 0 ? String(budgetAmount) : "");
                setShowBudgetEdit(true);
              }}
              className="text-indigo-400 hover:text-indigo-600 text-xs cursor-pointer"
              title="Edit budget"
            >
              ✏️
            </button>
          </div>
          {showBudgetEdit ? (
            <div className="mt-2 flex gap-1">
              <input
                type="number"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                placeholder="Enter budget"
                autoFocus
                className="flex-1 border border-gray-200 rounded-lg px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleBudgetSave();
                  if (e.key === "Escape") setShowBudgetEdit(false);
                }}
              />
              <button
                onClick={handleBudgetSave}
                disabled={upsertBudget.isPending}
                className="bg-indigo-600 text-white text-xs px-2 py-1 rounded-lg cursor-pointer hover:bg-indigo-700 disabled:opacity-50"
              >
                ✓
              </button>
            </div>
          ) : (
            <>
              <p className="text-2xl font-bold text-gray-900 mt-2">
                {budgetAmount > 0 ? formatCurrency(budgetAmount) : "—"}
              </p>
              {budgetAmount === 0 && (
                <button
                  onClick={() => setShowBudgetEdit(true)}
                  className="text-xs text-indigo-500 hover:text-indigo-700 mt-1 cursor-pointer"
                >
                  Set monthly budget
                </button>
              )}
            </>
          )}
        </div>

        {/* Remaining */}
        <div
          className={`rounded-2xl p-5 shadow-sm border ${
            budgetAmount === 0
              ? "bg-white border-gray-100"
              : remaining >= 0
              ? "bg-emerald-50 border-emerald-100"
              : "bg-red-50 border-red-100"
          }`}
        >
          <p className="text-gray-400 text-xs font-semibold uppercase tracking-wide">
            Remaining
          </p>
          <p
            className={`text-2xl font-bold mt-2 ${
              budgetAmount === 0
                ? "text-gray-400"
                : remaining >= 0
                ? "text-emerald-600"
                : "text-red-600"
            }`}
          >
            {budgetAmount === 0
              ? "—"
              : remaining >= 0
              ? formatCurrency(remaining)
              : `−${formatCurrency(Math.abs(remaining))}`}
          </p>
          <p className="text-gray-400 text-xs mt-1">
            {budgetAmount === 0
              ? "No budget set"
              : remaining >= 0
              ? "left to spend"
              : "over budget"}
          </p>
        </div>

        {/* Transactions */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
          <p className="text-gray-400 text-xs font-semibold uppercase tracking-wide">
            Transactions
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-2">
            {summaryLoading ? "..." : summary?.count ?? 0}
          </p>
          <p className="text-gray-400 text-xs mt-1">this month</p>
        </div>
      </div>

      {/* Budget Progress Bar */}
      {budgetAmount > 0 && (
        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
          <div className="flex justify-between text-sm mb-2">
            <span className="font-semibold text-gray-700">Budget Usage</span>
            <span className="font-bold text-gray-900">
              {formatCurrency(spent)}{" "}
              <span className="text-gray-400 font-normal">
                / {formatCurrency(budgetAmount)}
              </span>
            </span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
            <div
              className={`h-3 rounded-full transition-all duration-500 ${progressColor}`}
              style={{ width: `${budgetUsedPct}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-gray-400 mt-1.5">
            <span>{Math.round(budgetUsedPct)}% used</span>
            {budgetUsedPct >= 90 && (
              <span className="text-red-500 font-semibold">
                ⚠ Nearing budget limit!
              </span>
            )}
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Spending by Category */}
        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
          <h3 className="text-base font-bold text-gray-900 mb-4">
            Spending by Category
          </h3>
          {summaryLoading ? (
            <p className="text-gray-300 text-sm">Loading...</p>
          ) : !summary?.by_category?.length ? (
            <div className="text-center py-6">
              <p className="text-3xl mb-2">📊</p>
              <p className="text-gray-400 text-sm">No spending data yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {summary.by_category.map((cat) => (
                <div key={cat.category_id}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium text-gray-700 flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${getCategoryBarColor(cat.category_name)}`}
                      />
                      {cat.category_name}
                    </span>
                    <span className="text-gray-500 text-xs">
                      {formatCurrency(cat.total_amount)}{" "}
                      <span className="text-gray-300">({cat.count})</span>
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-2 rounded-full transition-all duration-500 ${getCategoryBarColor(cat.category_name)}`}
                      style={{
                        width: `${
                          maxCategoryAmount
                            ? (cat.total_amount / maxCategoryAmount) * 100
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Day of Week Analysis */}
        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
          <h3 className="text-base font-bold text-gray-900 mb-1">
            Day of Week Analysis
          </h3>
          {highestDay && (
            <p className="text-xs text-indigo-600 font-medium mb-4 bg-indigo-50 inline-block px-2.5 py-1 rounded-full">
              📅 You spend most on{" "}
              <span className="font-bold">{highestDay.day_of_week}s</span>
            </p>
          )}
          {summaryLoading ? (
            <p className="text-gray-300 text-sm">Loading...</p>
          ) : maxDayAmount === 0 ? (
            <div className="text-center py-6">
              <p className="text-3xl mb-2">📅</p>
              <p className="text-gray-400 text-sm">No spending data yet</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {sortedDays.map((day) => {
                const isHighest = day.day_of_week === highestDay?.day_of_week;
                return (
                  <div key={day.day_of_week}>
                    <div className="flex justify-between text-xs mb-1">
                      <span
                        className={`font-medium w-24 ${
                          isHighest ? "text-indigo-700" : "text-gray-600"
                        }`}
                      >
                        {day.day_of_week.slice(0, 3)}
                        {isHighest && (
                          <span className="ml-1 text-indigo-400">★</span>
                        )}
                      </span>
                      <span
                        className={`font-semibold ${
                          isHighest ? "text-indigo-700" : "text-gray-500"
                        }`}
                      >
                        {day.total_amount > 0
                          ? formatCurrency(day.total_amount)
                          : "—"}
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-2 rounded-full transition-all duration-500 ${
                          isHighest ? "bg-indigo-500" : "bg-gray-300"
                        }`}
                        style={{
                          width: `${
                            maxDayAmount
                              ? (day.total_amount / maxDayAmount) * 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-gray-900">
            Recent Transactions
          </h3>
          <a
            href="/expenses"
            className="text-xs text-indigo-500 hover:text-indigo-700 font-medium"
          >
            View all →
          </a>
        </div>
        {recentLoading ? (
          <p className="text-gray-300 text-sm">Loading...</p>
        ) : !recentExpenses?.data?.length ? (
          <div className="text-center py-8">
            <p className="text-4xl mb-2">💳</p>
            <p className="text-gray-500 font-medium">No transactions yet</p>
            <p className="text-gray-400 text-sm mt-1">
              Add your first expense to see it here
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {recentExpenses.data.map((exp) => (
              <div
                key={exp.id}
                className="flex items-center justify-between py-3 hover:bg-gray-50/50 -mx-2 px-2 rounded-xl transition"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-full ${getCategoryColor(
                      exp.category_name
                    )} flex items-center justify-center text-white text-sm font-bold shrink-0`}
                  >
                    {exp.category_name.charAt(0)}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-800">
                      {exp.description || exp.category_name}
                    </p>
                    <p className="text-xs text-gray-400">
                      {new Date(exp.expense_date).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}{" "}
                      ·{" "}
                      <span className="text-gray-500">{exp.category_name}</span>
                    </p>
                  </div>
                </div>
                <span className="text-sm font-bold text-gray-900 shrink-0">
                  {formatCurrency(exp.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
