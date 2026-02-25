/**
 * Shared date/time helpers for activity modals.
 * All dates use LOCAL timezone (Europe/Warsaw context).
 * Never use toISOString() for local date strings — it converts to UTC.
 */

// ── Local date formatting ──────────────────────────────────────────────────────

/** Format Date as "YYYY-MM-DD" in LOCAL timezone */
export function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Format Date as "HH:MM" in LOCAL timezone */
export function toLocalTimeStr(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** Add N days to a date (pure, no mutation) */
export function addLocalDays(base: Date, days: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

/** Add N business days (skip Sat/Sun) to a date */
export function addBusinessDays(base: Date, days: number): Date {
  const d = new Date(base);
  let remaining = days;
  while (remaining > 0) {
    d.setDate(d.getDate() + 1);
    const dow = d.getDay();
    if (dow !== 0 && dow !== 6) remaining--;
  }
  return d;
}

/** Get tomorrow at 10:00 (local) */
export function tomorrow10(): { date: string; time: string } {
  return { date: toLocalDateStr(addLocalDays(new Date(), 1)), time: "10:00" };
}

/** Get day-of-week for a "YYYY-MM-DD" string: 0=Sun … 6=Sat */
export function getDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}

// ── Validation ─────────────────────────────────────────────────────────────────

/** Returns true if the given date+time is strictly in the past (local) */
export function isDateTimeInPast(dateStr: string, timeStr: string): boolean {
  if (!dateStr || !timeStr) return true;
  const [y, mo, d] = dateStr.split("-").map(Number);
  const [h, mi] = timeStr.split(":").map(Number);
  const dt = new Date(y, mo - 1, d, h, mi, 0);
  return dt <= new Date();
}

// ── Quick-option builder ───────────────────────────────────────────────────────

export interface DateQuickOption {
  label: string;
  date: string;
  time: string;
  disabled?: boolean;
  tooltip?: string;
  warning?: boolean;
}

const WORK_END_HOUR = 16;

/** Build standard day-based presets (Jutro, Pojutrze, Za 3 dni … Za 7 dni) */
export function buildDayOptions(): DateQuickOption[] {
  const today = new Date();
  const opts: DateQuickOption[] = [];
  for (let i = 1; i <= 7; i++) {
    const d = addLocalDays(today, i);
    const ds = toLocalDateStr(d);
    const dow = getDayOfWeek(ds);
    const label = i === 1 ? "Jutro" : i === 2 ? "Pojutrze" : `Za ${i} dni`;
    opts.push({
      label,
      date: ds,
      time: "10:00",
      disabled: dow === 0,
      tooltip: dow === 0 ? "Niedziela – dzień wolny" : dow === 6 ? "⚠️ Sobota" : undefined,
      warning: dow === 6,
    });
  }
  return opts;
}

/** Build call-specific presets (+1h, +3h, Jutro 10:00, Za 2/3 dni, Tydzień, Miesiąc) */
export function buildCallTimeOptions(): DateQuickOption[] {
  const now = new Date();

  function inHours(h: number) {
    const d = new Date(now.getTime() + h * 3600_000);
    const afterWork = d.getHours() >= WORK_END_HOUR;
    const tom = addLocalDays(now, 1);
    return {
      date: afterWork ? toLocalDateStr(tom) : toLocalDateStr(d),
      time: afterWork ? "10:00" : toLocalTimeStr(d),
      afterWork,
      afterWorkMsg: afterWork ? "Po godzinach pracy – jutro o 10:00" : "",
    };
  }

  const plus1 = inHours(1);
  const plus3 = inHours(3);
  const tom = tomorrow10();
  const makeDateStr = (days: number) => toLocalDateStr(addLocalDays(now, days));

  const makeDayOpt = (label: string, date: string, time: string): DateQuickOption => {
    const dow = getDayOfWeek(date);
    return {
      label, date, time,
      disabled: dow === 0,
      tooltip: dow === 0 ? "Niedziela – dzień wolny" : dow === 6 ? "⚠️ Sobota" : undefined,
      warning: dow === 6,
    };
  };

  return [
    { label: "+ 1 godz", date: plus1.date, time: plus1.time, disabled: plus1.afterWork, tooltip: plus1.afterWorkMsg },
    { label: "+ 3 godz", date: plus3.date, time: plus3.time, disabled: plus3.afterWork, tooltip: plus3.afterWorkMsg },
    { label: "Jutro 10:00", ...makeDayOpt("Jutro 10:00", tom.date, tom.time) },
    makeDayOpt("Za 2 dni", makeDateStr(2), "10:00"),
    makeDayOpt("Za 3 dni", makeDateStr(3), "10:00"),
    makeDayOpt("Za tydzień", makeDateStr(7), "10:00"),
    makeDayOpt("Za miesiąc", makeDateStr(30), "10:00"),
  ];
}

/** Build email-style presets (+1d, +2d, +3d, Tydzień) */
export function buildEmailQuickOpts(): DateQuickOption[] {
  const now = new Date();
  const make = (label: string, days: number, time: string): DateQuickOption => {
    const ds = toLocalDateStr(addLocalDays(now, days));
    const dow = getDayOfWeek(ds);
    return {
      label, date: ds, time,
      disabled: dow === 0,
      warning: dow === 6,
      tooltip: dow === 0 ? "Niedziela" : dow === 6 ? "⚠️ Sobota" : undefined,
    };
  };
  return [
    make("+1 dzień 10:00", 1, "10:00"),
    make("+2 dni 10:00", 2, "10:00"),
    make("+3 dni 10:00", 3, "10:00"),
    make("Tydzień 10:00", 7, "10:00"),
  ];
}

/** Build reaction-modal presets (Jutro, +2d, +3d, +5d, +7d) */
export function buildReactionQuickDates(): DateQuickOption[] {
  const now = new Date();
  const make = (label: string, days: number, time: string): DateQuickOption => {
    const ds = toLocalDateStr(addLocalDays(now, days));
    const dow = getDayOfWeek(ds);
    return {
      label, date: ds, time,
      disabled: dow === 0,
      warning: dow === 6,
      tooltip: dow === 0 ? "Niedziela" : dow === 6 ? "⚠️ Sobota" : undefined,
    };
  };
  return [
    make("Jutro 10:00", 1, "10:00"),
    make("+2d 10:00", 2, "10:00"),
    make("+3d 10:00", 3, "10:00"),
    make("+5d 10:00", 5, "10:00"),
    make("+7d 10:00", 7, "10:00"),
  ];
}

/** Standard time picker options (06:00 – 20:00, 15-min intervals) */
export function buildTimeOptions(): { value: string; label: string }[] {
  const opts: { value: string; label: string }[] = [];
  for (let h = 6; h <= 20; h++) {
    for (const m of [0, 15, 30, 45]) {
      const val = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      opts.push({ value: val, label: val });
    }
  }
  return opts;
}
export const TIME_OPTIONS = buildTimeOptions();
