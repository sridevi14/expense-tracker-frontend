import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useExpenses,
  useCreateExpense,
  useUpdateExpense,
  useDeleteExpense,
  type Expense,
} from "../api/expenses";
import { useCategories, useCreateCategory } from "../api/categories";
import { expenseSchema, type ExpenseFormData } from "../lib/schemas";

const CATEGORY_COLORS: Record<string, string> = {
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

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
  }).format(amount);
}

const NEW_CATEGORY_VALUE = "__new__";

export default function ExpensesPage() {
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [filters, setFilters] = useState({
    category_id: "",
    start_date: "",
    end_date: "",
  });

  const { data: expenseData, isLoading } = useExpenses(filters);
  const { data: categories } = useCategories();
  const createExpense = useCreateExpense();
  const updateExpense = useUpdateExpense();
  const deleteExpense = useDeleteExpense();
  const createCategory = useCreateCategory();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<ExpenseFormData>({
    resolver: zodResolver(expenseSchema),
  });

  const isNewCategory = selectedCategoryId === NEW_CATEGORY_VALUE;

  const openCreate = () => {
    setEditing(null);
    setSelectedCategoryId("");
    setNewCategoryName("");
    reset({
      category_id: "",
      amount: undefined as unknown as number,
      description: "",
      expense_date: new Date().toISOString().split("T")[0],
    });
    setShowModal(true);
  };

  const openEdit = (expense: Expense) => {
    setEditing(expense);
    setSelectedCategoryId(expense.category_id);
    setNewCategoryName("");
    reset({
      category_id: expense.category_id,
      amount: expense.amount,
      description: expense.description,
      expense_date: expense.expense_date.split("T")[0],
    });
    setShowModal(true);
  };

  const handleCategoryChange = (value: string) => {
    setSelectedCategoryId(value);
    if (value !== NEW_CATEGORY_VALUE) {
      setValue("category_id", value);
    } else {
      setValue("category_id", "");
    }
  };

  const onSubmit = async (data: ExpenseFormData) => {
    let categoryId = data.category_id;

    if (isNewCategory) {
      if (!newCategoryName.trim()) {
        alert("Please enter a category name");
        return;
      }
      try {
        const newCat = await createCategory.mutateAsync({
          name: newCategoryName.trim(),
          icon: "more-horizontal",
        });
        categoryId = newCat.id;
      } catch (error) {
        alert("Failed to create category. Please try again.");
        console.error("Category creation error:", error);
        return;
      }
    } else if (!categoryId.trim()) {
      alert("Please select a category");
      return;
    }

    const payload = { ...data, category_id: categoryId };

    if (editing) {
      updateExpense.mutate(
        { id: editing.id, ...payload },
        { onSuccess: () => setShowModal(false) }
      );
    } else {
      createExpense.mutate(payload, {
        onSuccess: () => setShowModal(false),
      });
    }
  };

  const handleDelete = (id: string) => {
    if (confirm("Delete this expense?")) {
      deleteExpense.mutate(id);
    }
  };

  const isPending =
    createExpense.isPending ||
    updateExpense.isPending ||
    createCategory.isPending;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Expenses</h2>
          <p className="text-gray-500 text-sm mt-1">
            {expenseData?.data?.length
              ? `${expenseData.data.length} transactions`
              : "Manage your expenses"}
          </p>
        </div>
        <button
          onClick={openCreate}
          className="bg-gradient-to-r from-indigo-600 to-indigo-500 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:from-indigo-700 hover:to-indigo-600 transition-all shadow-sm cursor-pointer"
        >
          + Add Expense
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">
          Filter Expenses
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Category
            </label>
            <select
              value={filters.category_id}
              onChange={(e) =>
                setFilters((f) => ({ ...f, category_id: e.target.value }))
              }
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:bg-white transition"
            >
              <option value="">All Categories</option>
              {categories?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              From
            </label>
            <input
              type="date"
              value={filters.start_date}
              onChange={(e) =>
                setFilters((f) => ({ ...f, start_date: e.target.value }))
              }
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:bg-white transition"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              To
            </label>
            <input
              type="date"
              value={filters.end_date}
              onChange={(e) =>
                setFilters((f) => ({ ...f, end_date: e.target.value }))
              }
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:bg-white transition"
            />
          </div>
        </div>
        {(filters.category_id || filters.start_date || filters.end_date) && (
          <button
            onClick={() =>
              setFilters({ category_id: "", start_date: "", end_date: "" })
            }
            className="mt-3 text-xs text-indigo-500 hover:text-indigo-700 cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Expense Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-gray-400 text-sm">Loading expenses...</p>
          </div>
        ) : !expenseData?.data?.length ? (
          <div className="p-12 text-center">
            <p className="text-4xl mb-3">💸</p>
            <p className="text-gray-600 font-medium">No expenses found</p>
            <p className="text-gray-400 text-sm mt-1">
              Click &quot;+ Add Expense&quot; to log your first transaction
            </p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/80">
                <th className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wide px-6 py-3">
                  Date
                </th>
                <th className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wide px-6 py-3">
                  Description
                </th>
                <th className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wide px-6 py-3">
                  Category
                </th>
                <th className="text-right text-xs font-semibold text-gray-400 uppercase tracking-wide px-6 py-3">
                  Amount
                </th>
                <th className="text-right text-xs font-semibold text-gray-400 uppercase tracking-wide px-6 py-3">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {expenseData.data.map((exp, i) => (
                <tr
                  key={exp.id}
                  className={`hover:bg-indigo-50/40 transition-colors ${
                    i % 2 === 0 ? "bg-white" : "bg-gray-50/30"
                  }`}
                >
                  <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                    {new Date(exp.expense_date).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-800 font-medium">
                    {exp.description || (
                      <span className="text-gray-400 italic">No description</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${getCategoryColor(exp.category_name)}`}
                      />
                      <span className="text-xs font-medium text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full">
                        {exp.category_name}
                      </span>
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-right font-bold text-gray-900">
                    {formatCurrency(exp.amount)}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => openEdit(exp)}
                      className="text-indigo-500 hover:text-indigo-700 text-xs font-medium bg-indigo-50 hover:bg-indigo-100 px-3 py-1 rounded-lg mr-2 cursor-pointer transition"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(exp.id)}
                      className="text-red-500 hover:text-red-700 text-xs font-medium bg-red-50 hover:bg-red-100 px-3 py-1 rounded-lg cursor-pointer transition"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowModal(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-gray-900">
                {editing ? "Edit Expense" : "Add Expense"}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600 text-xl leading-none cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {/* Category */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  Category
                </label>
                <select
                  value={selectedCategoryId}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:bg-white transition"
                >
                  <option value="">Select a category</option>
                  {categories?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value={NEW_CATEGORY_VALUE}>
                    + Create new category
                  </option>
                </select>
                {errors.category_id && !isNewCategory && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.category_id.message}
                  </p>
                )}

                {/* Inline new category input */}
                {isNewCategory && (
                  <div className="mt-2">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="New category name (e.g. Gym)"
                      autoFocus
                      className="w-full border border-indigo-300 rounded-xl px-3 py-2 text-sm bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:bg-white transition"
                    />
                    {isNewCategory && !newCategoryName.trim() && (
                      <p className="text-red-500 text-xs mt-1">
                        Please enter a category name
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Amount */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  {...register("amount", { valueAsNumber: true })}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:bg-white transition"
                  placeholder="0.00"
                />
                {errors.amount && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.amount.message}
                  </p>
                )}
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  Description{" "}
                  <span className="font-normal text-gray-400">(optional)</span>
                </label>
                <input
                  type="text"
                  {...register("description")}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:bg-white transition"
                  placeholder="What was this for?"
                />
              </div>

              {/* Date */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  {...register("expense_date")}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:bg-white transition"
                />
                {errors.expense_date && (
                  <p className="text-red-500 text-xs mt-1">
                    {errors.expense_date.message}
                  </p>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 border border-gray-200 text-gray-600 py-2.5 rounded-xl text-sm font-medium hover:bg-gray-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    isPending || (isNewCategory && !newCategoryName.trim())
                  }
                  className="flex-1 bg-gradient-to-r from-indigo-600 to-indigo-500 text-white py-2.5 rounded-xl text-sm font-semibold hover:from-indigo-700 hover:to-indigo-600 transition disabled:opacity-50 cursor-pointer shadow-sm"
                >
                  {isPending ? "Saving..." : editing ? "Update" : "Add Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
