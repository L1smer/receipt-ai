/** The categories that come with the app. The ids are fixed, so code can refer to them. */
export const builtInCategories = [
  { id: "c0000000-0000-4000-8000-000000000001", key: "groceries", label: "Groceries", color: "#F2B33A" },
  { id: "c0000000-0000-4000-8000-000000000002", key: "dining", label: "Dining", color: "#5DAE44" },
  { id: "c0000000-0000-4000-8000-000000000003", key: "transport", label: "Transport", color: "#F08A5D" },
  { id: "c0000000-0000-4000-8000-000000000004", key: "home", label: "Home", color: "#86B6D9" },
  { id: "c0000000-0000-4000-8000-000000000005", key: "health", label: "Health", color: "#D99AC5" },
  { id: "c0000000-0000-4000-8000-000000000006", key: "fun", label: "Fun", color: "#B9A5E8" },
  { id: "c0000000-0000-4000-8000-000000000007", key: "other", label: "Other", color: "#F2E8D5" },
] as const;

export type CategoryKey = (typeof builtInCategories)[number]["key"];

export function categoryId(key: CategoryKey): string {
  return builtInCategories.find((category) => category.key === key)!.id;
}

export function categoryLabel(id: string): string {
  return builtInCategories.find((category) => category.id === id)?.label ?? "Other";
}
