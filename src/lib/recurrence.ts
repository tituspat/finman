import {
  addMonths,
  lastDayOfMonth,
  getDay,
  addDays,
  startOfMonth,
  addYears,
} from "date-fns";

export type ScheduleType = "MONTHLY_DATE" | "MONTHLY_WEEKDAY" | "WEEKLY" | "YEARLY";

export interface RecurrenceParams {
  scheduleType: ScheduleType;
  interval?: number; // default 1
  dayOfMonth?: number | null; // 1-31
  weekOfMonth?: number | null; // 1, 2, 3, 4, or -1 (last)
  weekdays?: string | null; // comma-separated day numbers: "1" = Monday, "7" = Sunday
  month?: number | null; // 1-12 for YEARLY
  startDate: Date;
}

/**
 * Calculates the next occurrence date on or after `fromDate`.
 * Bulletproof implementation for:
 * 1. MONTHLY_DATE (Clamps to last day of month if target day exceeds month length)
 * 2. MONTHLY_WEEKDAY (Finds the N-th weekday or last weekday of month)
 * 3. WEEKLY (Finds the target weekday within interval weeks)
 * 4. YEARLY (Annual date with Feb 29 leap year fallback)
 */
export function calculateNextOccurrence(params: RecurrenceParams, fromDate: Date): Date {
  const interval = Math.max(1, params.interval || 1);
  const fromNormalized = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());

  // ---------------------------------------------------------------------------
  // 1. MONTHLY_DATE: Tanggal X setiap N bulan
  // ---------------------------------------------------------------------------
  if (params.scheduleType === "MONTHLY_DATE") {
    const targetDay = params.dayOfMonth || 1;
    let cursorMonth = new Date(fromNormalized.getFullYear(), fromNormalized.getMonth(), 1);

    // Try current month cursor
    while (true) {
      const maxDay = lastDayOfMonth(cursorMonth).getDate();
      const actualDay = Math.min(targetDay, maxDay);
      const candidate = new Date(cursorMonth.getFullYear(), cursorMonth.getMonth(), actualDay);

      if (candidate >= fromNormalized) {
        return candidate;
      }
      cursorMonth = addMonths(cursorMonth, interval);
    }
  }

  // ---------------------------------------------------------------------------
  // 2. MONTHLY_WEEKDAY: Hari X di minggu ke-Y setiap N bulan
  // ---------------------------------------------------------------------------
  if (params.scheduleType === "MONTHLY_WEEKDAY") {
    // Weekday: 1 = Monday ... 7 = Sunday (convert to JS 0=Sun..6=Sat)
    const rawWeekday = parseInt(params.weekdays || "1", 10);
    const targetJsDay = rawWeekday === 7 ? 0 : rawWeekday;
    const targetWeek = params.weekOfMonth || 1;

    let cursorMonth = startOfMonth(fromNormalized);

    while (true) {
      const candidate = getNthWeekdayOfMonth(cursorMonth, targetJsDay, targetWeek);
      if (candidate >= fromNormalized) {
        return candidate;
      }
      cursorMonth = addMonths(cursorMonth, interval);
    }
  }

  // ---------------------------------------------------------------------------
  // 3. WEEKLY: Setiap N minggu pada hari tertentu
  // ---------------------------------------------------------------------------
  if (params.scheduleType === "WEEKLY") {
    const rawDays = (params.weekdays || "1")
      .split(",")
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !isNaN(n));

    // Convert to JS day numbers: 1=Mon(1)..6=Sat(6), 7=Sun(0)
    const jsDays = rawDays.map((d) => (d === 7 ? 0 : d));

    let candidate = new Date(fromNormalized);
    for (let dayOffset = 0; dayOffset < 365; dayOffset++) {
      const testDate = addDays(fromNormalized, dayOffset);
      const testDay = getDay(testDate);
      if (jsDays.includes(testDay)) {
        return testDate;
      }
    }
    return addDays(candidate, 7 * interval);
  }

  // ---------------------------------------------------------------------------
  // 4. YEARLY: Setiap tahun pada tanggal tertentu
  // ---------------------------------------------------------------------------
  if (params.scheduleType === "YEARLY") {
    const targetMonth = (params.month || 1) - 1; // 0-indexed
    const targetDay = params.dayOfMonth || 1;

    let targetYear = fromNormalized.getFullYear();

    while (true) {
      const maxDay = lastDayOfMonth(new Date(targetYear, targetMonth, 1)).getDate();
      const actualDay = Math.min(targetDay, maxDay);
      const candidate = new Date(targetYear, targetMonth, actualDay);

      if (candidate >= fromNormalized) {
        return candidate;
      }
      targetYear += interval;
    }
  }

  throw new Error(`Unsupported scheduleType: ${params.scheduleType}`);
}

/**
 * Returns the N-th occurrence of a weekday in a given month (1 to 4),
 * or the last occurrence if n === -1.
 */
function getNthWeekdayOfMonth(monthDate: Date, targetJsDay: number, n: number): Date {
  if (n === -1) {
    let d = lastDayOfMonth(monthDate);
    while (getDay(d) !== targetJsDay) {
      d = addDays(d, -1);
    }
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  let d = startOfMonth(monthDate);
  while (getDay(d) !== targetJsDay) {
    d = addDays(d, 1);
  }

  const result = addDays(d, (n - 1) * 7);
  return new Date(result.getFullYear(), result.getMonth(), result.getDate());
}

/**
 * Generates the upcoming N preview occurrences for user confirmation.
 */
export function getUpcomingOccurrences(params: RecurrenceParams, count: number = 3, startDate?: Date): Date[] {
  const dates: Date[] = [];
  let cursor = startDate || params.startDate;

  for (let i = 0; i < count; i++) {
    const next = calculateNextOccurrence(params, cursor);
    dates.push(next);
    cursor = addDays(next, 1);
  }

  return dates;
}

