/**
 * Stage-based action visibility configuration.
 * Maps pipeline stage sort_order → which quick-action types are enabled/disabled.
 *
 * "enabled"   = clickable as normal
 * "disabled"  = visible but greyed-out, tooltip "Niedostępne na tym etapie"
 * (actions not listed are hidden entirely – but for now we keep all visible)
 */

export type ActionVisibility = "enabled" | "disabled";

export interface StageActionVisibilityConfig {
  /** Quick-action keys that map to ActivityQuickButtons types */
  actions: Record<string, ActionVisibility>;
}

/**
 * Get action visibility config based on pipeline stage sort_order.
 * Returns null if unknown (all actions enabled by default).
 */
export function getStageActionVisibility(sortOrder: number | null | undefined): StageActionVisibilityConfig | null {
  if (sortOrder == null) return null;

  // Early stages (0-5): Nowy kontakt, Próby kontaktu, Kontakt/kwalifikacja,
  // Wizyta umówiona, Wizja lokalna/pomiary, Oferta do przygotowania
  if (sortOrder <= 5) {
    return {
      actions: {
        call: "enabled",
        meeting: "enabled",
        email: "enabled",
        task: "enabled",
      },
    };
  }

  // Late stages (6-7): Oferta wysłana, Negocjacje
  if (sortOrder <= 7) {
    return {
      actions: {
        call: "enabled",
        meeting: "enabled",
        email: "enabled",
        task: "enabled",
      },
    };
  }

  // Formal stages (8-9): Wstępna akceptacja, Gotowy do podpisania
  if (sortOrder <= 9) {
    return {
      actions: {
        call: "disabled",
        meeting: "enabled",
        email: "enabled",
        task: "enabled",
      },
    };
  }

  return null;
}

/**
 * Check if a given action key is disabled for a stage.
 */
export function isActionDisabled(sortOrder: number | null | undefined, actionKey: string): boolean {
  const cfg = getStageActionVisibility(sortOrder);
  if (!cfg) return false;
  return cfg.actions[actionKey] === "disabled";
}
