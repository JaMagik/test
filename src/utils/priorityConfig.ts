/**
 * Unified priority configuration for all activities across the CRM.
 * Values stored in DB: "urgent" | "high" | "medium" | "low"
 */

export const PRIORITY_OPTIONS = [
  { value: "urgent", label: "Bardzo pilne", dotClass: "bg-red-600", badgeClass: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400", textClass: "text-red-600 dark:text-red-400" },
  { value: "high",   label: "Pilne",        dotClass: "bg-orange-500", badgeClass: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400", textClass: "text-orange-600 dark:text-orange-400" },
  { value: "medium", label: "Normalne",     dotClass: "bg-blue-400",  badgeClass: "bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400", textClass: "text-blue-500 dark:text-blue-400" },
  { value: "low",    label: "Bez spiny",    dotClass: "bg-muted-foreground/40", badgeClass: "bg-muted text-muted-foreground", textClass: "text-muted-foreground" },
] as const;

export type PriorityValue = (typeof PRIORITY_OPTIONS)[number]["value"];

export const DEFAULT_PRIORITY: PriorityValue = "medium";

export function getPriorityConfig(value: string | null | undefined) {
  return PRIORITY_OPTIONS.find(p => p.value === value) ?? PRIORITY_OPTIONS.find(p => p.value === "medium")!;
}

/** Small colored dot component for inline priority display */
export function priorityDotClass(value: string | null | undefined): string {
  return getPriorityConfig(value).dotClass;
}
