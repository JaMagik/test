/**
 * Stage-aware next step configuration for the "Zaplanuj następny krok" router.
 * Maps pipeline stage sort_order → available tiles + default assignment.
 *
 * Group IDs (hardcoded for now — no Settings UI):
 *   Handlowcy: e86f9691-64ea-483e-bad6-bae068e48109
 *   Biuro:     def08998-ae20-4d6f-92bb-47e238f79ff8
 *   Kierownik: dc94ae70-4643-4bdc-8cbd-8034af2a3a9f
 */

export type NextStepTileKey = "meeting" | "offer_prep" | "callback" | "email_offer" | "email_reminder" | "meeting_signing";

export interface NextStepTile {
  key: NextStepTileKey;
  label: string;
  icon: string;
  desc: string;
}

export interface StageNextStepConfig {
  tiles: NextStepTile[];
  defaultAssigneeType: "user" | "group" | "company";
  defaultAssigneeGroupId: string;
  defaultAssigneeGroupLabel: string;
}

const GROUP_HANDLOWCY = "e86f9691-64ea-483e-bad6-bae068e48109";
const GROUP_BIURO = "def08998-ae20-4d6f-92bb-47e238f79ff8";
const GROUP_KIEROWNIK = "dc94ae70-4643-4bdc-8cbd-8034af2a3a9f";
export const GROUP_TECH = "65b8eb2e-906f-4b40-97c0-19bb6853f17c";

// ── Tile catalogue ─────────────────────────────────────────────────────────────
const T_MEETING: NextStepTile = { key: "meeting", label: "Spotkanie", icon: "👥", desc: "Zaplanuj wizytę / spotkanie" };
const T_OFFER_PREP: NextStepTile = { key: "offer_prep", label: "Zadanie: Przygotuj ofertę", icon: "📝", desc: "Zaplanuj z terminem" };
const T_CALLBACK: NextStepTile = { key: "callback", label: "Telefon: Oddzwonić później", icon: "📞", desc: "Follow-up z celem" };
const T_EMAIL_OFFER: NextStepTile = { key: "email_offer", label: "E-mail: Oferta / Dokumenty", icon: "✉️", desc: "Wyślij ofertę lub dokumenty" };
const T_EMAIL_REMINDER: NextStepTile = { key: "email_reminder", label: "E-mail: Przypomnienie", icon: "✉️", desc: "Przypomnienie o ofercie" };
const T_MEETING_SIGNING: NextStepTile = { key: "meeting_signing", label: "Spotkanie: Podpisanie umowy", icon: "✍️", desc: "Umów podpisanie umowy" };

// ── Stage → config mapping ─────────────────────────────────────────────────────

function handlowcy(tiles: NextStepTile[]): StageNextStepConfig {
  return { tiles, defaultAssigneeType: "group", defaultAssigneeGroupId: GROUP_HANDLOWCY, defaultAssigneeGroupLabel: "Handlowcy" };
}

function biuro(tiles: NextStepTile[]): StageNextStepConfig {
  return { tiles, defaultAssigneeType: "group", defaultAssigneeGroupId: GROUP_BIURO, defaultAssigneeGroupLabel: "Biuro" };
}

/**
 * Get next-step configuration based on pipeline stage sort_order.
 * Returns null if unknown / not applicable (e.g. Realizacja pipeline).
 */
export function getStageNextStepConfig(sortOrder: number | null | undefined): StageNextStepConfig | null {
  if (sortOrder == null) return null;

  switch (sortOrder) {
    // Nowy kontakt (0), Próby kontaktu (1), Kontakt/kwalifikacja (2)
    case 0:
    case 1:
    case 2:
      return handlowcy([T_MEETING, T_OFFER_PREP, T_CALLBACK]);

    // Wizyta umówiona (3), Wizja lokalna/pomiary (4)
    case 3:
    case 4:
      return handlowcy([T_OFFER_PREP, T_MEETING, T_CALLBACK]);

    // Oferta do przygotowania (5)
    case 5:
      return handlowcy([T_OFFER_PREP, T_EMAIL_OFFER, T_CALLBACK]);

    // Oferta wysłana (6), Negocjacje (7)
    case 6:
    case 7:
      return biuro([T_CALLBACK, T_EMAIL_REMINDER, T_MEETING]);

    // Wstępna akceptacja (8)
    case 8:
      return biuro([T_MEETING_SIGNING, T_CALLBACK, T_EMAIL_REMINDER]);

    // Gotowy do podpisania (9)
    case 9:
      return biuro([T_MEETING_SIGNING, T_CALLBACK]);

    default:
      return null;
  }
}

/**
 * Check if a tile key maps to a simple "create activity" flow
 * (email_offer, email_reminder, meeting_signing behave like standard next steps
 * with pre-filled type and title).
 */
export function getSimpleTileConfig(key: NextStepTileKey): { activityType: string; title: string } | null {
  switch (key) {
    case "email_offer":
      return { activityType: "email", title: "E-mail: Oferta" };
    case "email_reminder":
      return { activityType: "email", title: "E-mail: Przypomnienie o ofercie" };
    case "meeting_signing":
      return { activityType: "meeting", title: "Spotkanie: Podpisanie umowy" };
    default:
      return null;
  }
}
