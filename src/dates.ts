import { CliError, validateTimezoneName } from "./config.ts";

export const DEFAULT_PERIOD = "7d";

// Exact 14 native `period` values accepted by Umami v3.5+ `DATE_PERIODS`
export const UMAMI_NATIVE_PERIODS = [
  "today",
  "24h",
  "7d",
  "30d",
  "0day",
  "24hour",
  "0week",
  "7day",
  "0month",
  "30day",
  "90day",
  "0year",
  "6month",
  "12month",
] as const;

// Additional CLI-resolved convenience periods (compiled locally to startAt/endAt ms)
export const CLI_ALIAS_PERIODS = [
  "yesterday",
  "90d",
  "6m",
  "12m",
  "1y",
  "all",
] as const;

export const PERIODS = [
  "today",
  "yesterday",
  "24h",
  "7d",
  "30d",
  "90d",
  "6m",
  "12m",
  "1y",
  "all",
  "0day",
  "24hour",
  "0week",
  "7day",
  "0month",
  "30day",
  "90day",
  "0year",
  "6month",
  "12month",
] as const;

export type PeriodName = (typeof PERIODS)[number];

const PERIOD_SET = new Set<string>(PERIODS);

export const UNITS = ["minute", "hour", "day", "month", "year"] as const;
export type TimeUnit = (typeof UNITS)[number];
const UNIT_SET = new Set<string>(UNITS);

export interface DateRangeInput {
  period?: string;
  start?: string;
  end?: string;
  timezone: string;
}

export interface ResolvedDateRange {
  startAt: number;
  endAt: number;
  startIso: string;
  endIso: string;
  timezone: string;
  period?: string;
}

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(date);
  const num = (type: string): number => Number(parts.find((p) => p.type === type)?.value);
  const weekdayLabel = parts.find((p) => p.type === "weekday")?.value ?? "Sun";
  return {
    year: num("year"),
    month: num("month"),
    day: num("day"),
    hour: num("hour"),
    minute: num("minute"),
    second: num("second"),
    weekday: WEEKDAY_MAP[weekdayLabel] ?? 0,
  };
}

function timeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = getZonedParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const truncated = Math.floor(date.getTime() / 1000) * 1000;
  return asUtc - truncated;
}

function validateDateParts(value: number, min: number, max: number, label: string): number {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new CliError(`${label} value ${value} is out of range.`, {
      code: "INVALID_DATE",
    });
  }
  return value;
}

export function zonedTimeToUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  millisecond: number,
  timeZone: string,
): number {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second, millisecond);
  const probe = new Date(utcGuess);
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day ||
    probe.getUTCHours() !== hour ||
    probe.getUTCMinutes() !== minute ||
    probe.getUTCSeconds() !== second
  ) {
    throw new CliError(
      `Invalid calendar date '${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}'.`,
      { code: "INVALID_DATE" },
    );
  }
  const firstOffset = timeZoneOffsetMs(probe, timeZone);
  const ts1 = utcGuess - firstOffset;
  const secondOffset = timeZoneOffsetMs(new Date(ts1), timeZone);
  if (secondOffset === firstOffset) {
    return ts1;
  }
  const ts2 = utcGuess - secondOffset;
  const thirdOffset = timeZoneOffsetMs(new Date(ts2), timeZone);
  if (thirdOffset === secondOffset) {
    return ts2;
  }
  // Spring-forward gap: wall-clock time does not exist.
  // Map monotonically to the exact first valid instant after the gap.
  let lo = Math.floor(Math.min(ts1, ts2) / 1000) * 1000;
  let hi = Math.ceil(Math.max(ts1, ts2) / 1000) * 1000;
  const preOffset = timeZoneOffsetMs(new Date(lo), timeZone);
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2000) * 1000;
    if (timeZoneOffsetMs(new Date(mid), timeZone) === preOffset) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return hi;
}

function shiftCalendarDays(
  year: number,
  month: number,
  day: number,
  deltaDays: number,
): { year: number; month: number; day: number } {
  const d = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function shiftCalendarMonths(
  year: number,
  month: number,
  deltaMonths: number,
): { year: number; month: number } {
  const totalMonths = year * 12 + (month - 1) + deltaMonths;
  return {
    year: Math.floor(totalMonths / 12),
    month: (((totalMonths % 12) + 12) % 12) + 1,
  };
}

export function parseTimestamp(value: string, timeZone: string, isEnd: boolean): number {
  const text = value.trim();
  if (!text) {
    throw new CliError("Date value must not be empty.", { code: "INVALID_DATE" });
  }
  if (/^\d+$/.test(text)) {
    if (text.length !== 10 && text.length !== 13) {
      throw new CliError(
        `Invalid numeric timestamp '${value}'. Use 10-digit Unix seconds, 13-digit Unix milliseconds, YYYY-MM-DD, or ISO 8601.`,
        { code: "INVALID_DATE" },
      );
    }
    const parsed = Number.parseInt(text, 10);
    return text.length === 10 ? parsed * 1000 : parsed;
  }

  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (dateOnly) {
    const year = validateDateParts(Number(dateOnly[1]), 1, 9999, "Year");
    const month = validateDateParts(Number(dateOnly[2]), 1, 12, "Month");
    const day = validateDateParts(Number(dateOnly[3]), 1, 31, "Day");
    return zonedTimeToUtcMs(
      year,
      month,
      day,
      isEnd ? 23 : 0,
      isEnd ? 59 : 0,
      isEnd ? 59 : 0,
      isEnd ? 999 : 0,
      timeZone,
    );
  }

  let moment: number;
  if (/(?:z|[+-]\d{2}:?\d{2})$/i.test(text)) {
    const iso =
      /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(?:(Z)|([+-])(\d{2}):?(\d{2}))$/i.exec(
        text,
      );
    if (!iso) {
      throw new CliError(
        `Invalid date '${value}'. Use YYYY-MM-DD, ISO 8601 (YYYY-MM-DDTHH:mm:ssZ), 10-digit Unix seconds, or 13-digit Unix milliseconds.`,
        { code: "INVALID_DATE" },
      );
    }
    const year = validateDateParts(Number(iso[1]), 1, 9999, "Year");
    const month = validateDateParts(Number(iso[2]), 1, 12, "Month");
    const day = validateDateParts(Number(iso[3]), 1, 31, "Day");
    const hour = validateDateParts(Number(iso[4]), 0, 23, "Hour");
    const minute = validateDateParts(Number(iso[5]), 0, 59, "Minute");
    const second = validateDateParts(Number(iso[6] ?? "0"), 0, 59, "Second");
    const ms = Number((iso[7] ?? "0").slice(0, 3).padEnd(3, "0"));
    const utcBase = Date.UTC(year, month - 1, day, hour, minute, second, ms);
    const probe = new Date(utcBase);
    if (
      probe.getUTCFullYear() !== year ||
      probe.getUTCMonth() !== month - 1 ||
      probe.getUTCDate() !== day ||
      probe.getUTCHours() !== hour ||
      probe.getUTCMinutes() !== minute ||
      probe.getUTCSeconds() !== second
    ) {
      throw new CliError(
        `Invalid calendar date '${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}'.`,
        { code: "INVALID_DATE" },
      );
    }
    let offsetMs = 0;
    if (!iso[8]) {
      const sign = iso[9] === "-" ? -1 : 1;
      const offHours = validateDateParts(Number(iso[10]), 0, 23, "Offset hour");
      const offMinutes = validateDateParts(Number(iso[11]), 0, 59, "Offset minute");
      offsetMs = sign * (offHours * 60 + offMinutes) * 60_000;
    }
    moment = utcBase - offsetMs;
  } else {
    const local =
      /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(
        text,
      );
    if (!local) {
      throw new CliError(
        `Invalid date '${value}'. Use YYYY-MM-DD, ISO 8601 (YYYY-MM-DDTHH:mm:ssZ), 10-digit Unix seconds, or 13-digit Unix milliseconds.`,
        { code: "INVALID_DATE" },
      );
    }
    const ms = Number((local[7] ?? "0").padEnd(3, "0"));
    moment = zonedTimeToUtcMs(
      validateDateParts(Number(local[1]), 1, 9999, "Year"),
      validateDateParts(Number(local[2]), 1, 12, "Month"),
      validateDateParts(Number(local[3]), 1, 31, "Day"),
      validateDateParts(Number(local[4]), 0, 23, "Hour"),
      validateDateParts(Number(local[5]), 0, 59, "Minute"),
      validateDateParts(Number(local[6] ?? "0"), 0, 59, "Second"),
      ms,
      timeZone,
    );
  }

  if (!Number.isFinite(moment)) {
    throw new CliError(
      `Invalid date '${value}'. Use YYYY-MM-DD, ISO 8601, 10-digit Unix seconds, or 13-digit Unix milliseconds.`,
      { code: "INVALID_DATE" },
    );
  }
  return moment;
}

// Mirrors Umami v3 getPeriodDateRange() and parseDateRange() so numbers match the dashboard.
export function resolvePeriodRange(
  period: string,
  timeZone: string,
  now = new Date(),
): { startAt: number; endAt: number } {
  const validTimeZone = validateTimezoneName(timeZone);
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) {
    throw new CliError("Reference date must be a valid Date.", {
      code: "INVALID_DATE",
    });
  }
  if (!PERIOD_SET.has(period)) {
    throw new CliError(
      `Unsupported period '${period}'. Supported values: ${PERIODS.join(", ")}.`,
      { code: "INVALID_PERIOD" },
    );
  }
  const z = getZonedParts(now, validTimeZone);
  const hourMs = 3_600_000;
  const dayMs = 86_400_000;

  const endOfToday = () =>
    zonedTimeToUtcMs(z.year, z.month, z.day, 23, 59, 59, 999, validTimeZone);

  const calendarDaysBack = (days: number) => {
    const start = shiftCalendarDays(z.year, z.month, z.day, -days);
    return {
      startAt: zonedTimeToUtcMs(start.year, start.month, start.day, 0, 0, 0, 0, validTimeZone),
      endAt: endOfToday(),
    };
  };

  const calendarMonthsBack = (months: number) => {
    const start = shiftCalendarMonths(z.year, z.month, -months);
    const lastDay = daysInMonth(z.year, z.month);
    return {
      startAt: zonedTimeToUtcMs(start.year, start.month, 1, 0, 0, 0, 0, validTimeZone),
      endAt: zonedTimeToUtcMs(z.year, z.month, lastDay, 23, 59, 59, 999, validTimeZone),
    };
  };

  switch (period) {
    // Rolling API shorthand periods (Umami getPeriodDateRange)
    case "24h":
      return { startAt: nowMs - 24 * hourMs, endAt: nowMs };
    case "7d":
      return { startAt: nowMs - 7 * dayMs, endAt: nowMs };
    case "30d":
      return { startAt: nowMs - 30 * dayMs, endAt: nowMs };
    case "90d":
      return { startAt: nowMs - 90 * dayMs, endAt: nowMs };

    // Dashboard calendar-aligned periods (Umami parseDateRange)
    case "24hour": {
      const subSecondMs = ((nowMs % 1000) + 1000) % 1000;
      const subHourMs = (z.minute * 60 + z.second) * 1000 + subSecondMs;
      const hourStart = nowMs - subHourMs;
      const hourEnd = hourStart + hourMs - 1;
      return { startAt: hourStart - 24 * hourMs, endAt: hourEnd };
    }
    case "today":
    case "0day":
      return calendarDaysBack(0);
    case "yesterday": {
      const prev = shiftCalendarDays(z.year, z.month, z.day, -1);
      return {
        startAt: zonedTimeToUtcMs(prev.year, prev.month, prev.day, 0, 0, 0, 0, validTimeZone),
        endAt: zonedTimeToUtcMs(prev.year, prev.month, prev.day, 23, 59, 59, 999, validTimeZone),
      };
    }
    case "0week": {
      const weekStart = shiftCalendarDays(z.year, z.month, z.day, -z.weekday);
      const weekEnd = shiftCalendarDays(weekStart.year, weekStart.month, weekStart.day, 6);
      return {
        startAt: zonedTimeToUtcMs(
          weekStart.year,
          weekStart.month,
          weekStart.day,
          0,
          0,
          0,
          0,
          validTimeZone,
        ),
        endAt: zonedTimeToUtcMs(
          weekEnd.year,
          weekEnd.month,
          weekEnd.day,
          23,
          59,
          59,
          999,
          validTimeZone,
        ),
      };
    }
    case "7day":
      return calendarDaysBack(7);
    case "0month":
      return calendarMonthsBack(0);
    case "30day":
      return calendarDaysBack(30);
    case "90day":
      return calendarDaysBack(90);
    case "6m":
    case "6month":
      return calendarMonthsBack(6);
    case "12m":
    case "12month":
    case "1y":
      return calendarMonthsBack(12);
    case "0year":
      return {
        startAt: zonedTimeToUtcMs(z.year, 1, 1, 0, 0, 0, 0, validTimeZone),
        endAt: zonedTimeToUtcMs(z.year, 12, 31, 23, 59, 59, 999, validTimeZone),
      };
    case "all":
      // Matches Umami's DEFAULT_RESET_DATE ('2000-01-01') when no site daterange is queried.
      return {
        startAt: Math.min(Date.UTC(2000, 0, 1, 0, 0, 0, 0), nowMs),
        endAt: nowMs,
      };
    default:
      throw new CliError(
        `Unsupported period '${period}'. Supported values: ${PERIODS.join(", ")}.`,
        { code: "INVALID_PERIOD" },
      );
  }
}

export function resolveDateRange(
  input: DateRangeInput,
  now = new Date(),
): ResolvedDateRange {
  const timezone = validateTimezoneName(input.timezone);
  const hasExplicit = input.start !== undefined || input.end !== undefined;

  if (hasExplicit) {
    if (!input.start || !input.end) {
      throw new CliError("--start and --end must be provided together.", {
        code: "INVALID_DATE_RANGE",
      });
    }
    if (input.period) {
      throw new CliError("Use either --period or --start/--end, not both.", {
        code: "INVALID_DATE_RANGE",
      });
    }
    const startAt = parseTimestamp(input.start, timezone, false);
    const endAt = parseTimestamp(input.end, timezone, true);
    if (endAt < startAt) {
      throw new CliError("--end must not be earlier than --start.", {
        code: "INVALID_DATE_RANGE",
      });
    }
    return {
      startAt,
      endAt,
      startIso: new Date(startAt).toISOString(),
      endIso: new Date(endAt).toISOString(),
      timezone,
    };
  }

  const period = input.period ?? DEFAULT_PERIOD;
  if (!PERIOD_SET.has(period)) {
    throw new CliError(
      `Unsupported period '${period}'. Supported values: ${PERIODS.join(", ")}.`,
      { code: "INVALID_PERIOD" },
    );
  }
  const { startAt, endAt } = resolvePeriodRange(period, timezone, now);
  return {
    startAt,
    endAt,
    startIso: new Date(startAt).toISOString(),
    endIso: new Date(endAt).toISOString(),
    timezone,
    period,
  };
}

function utcCalendarMonthDiff(startAt: number, endAt: number): number {
  const start = new Date(startAt);
  const end = new Date(endAt);
  return (
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    (end.getUTCMonth() - start.getUTCMonth())
  );
}

// Mirrors Umami `getAllowedUnits` + `getMinimumUnit` (src/lib/date.ts):
// - minute is only allowed up to 60 minutes
// - hour is only allowed up to 30 days
// - day is only allowed up to 7 calendar months
// - month and year have no upper range ceiling
function resolvePromotedUnit(startAt: number, endAt: number, requested: TimeUnit): TimeUnit {
  const diffMs = Math.max(0, endAt - startAt);
  const diffMinutes = Math.trunc(diffMs / 60_000);
  const diffDays = Math.trunc(diffMs / 86_400_000);
  const calMonths = utcCalendarMonthDiff(startAt, endAt);

  let minAllowedRank = 0; // 0=minute, 1=hour, 2=day, 3=month, 4=year
  if (diffMinutes > 60) {
    minAllowedRank = 1;
  }
  if (diffDays > 30) {
    minAllowedRank = 2;
  }
  if (calMonths > 7) {
    minAllowedRank = 3;
  }

  const reqRank = UNITS.indexOf(requested);
  if (reqRank >= minAllowedRank) {
    return requested;
  }
  // When a requested unit is finer than allowed, Umami's getRequestDateRange falls back
  // to getMinimumUnit(startDate, endDate, false), which picks 'year' above 24 months.
  if (minAllowedRank === 3 && calMonths > 24) {
    return "year";
  }
  return UNITS[minAllowedRank]!;
}

export function resolveTimeUnitInfo(
  startAt: number,
  endAt: number,
  explicitUnit?: string,
): { unit: TimeUnit; requestedUnit?: TimeUnit } {
  if (explicitUnit !== undefined) {
    if (!UNIT_SET.has(explicitUnit)) {
      throw new CliError(
        `Invalid --unit '${explicitUnit}'. Supported values: ${UNITS.join(", ")}.`,
        { code: "INVALID_UNIT" },
      );
    }
    const requested = explicitUnit as TimeUnit;
    const unit = resolvePromotedUnit(startAt, endAt, requested);
    return unit !== requested ? { unit, requestedUnit: requested } : { unit };
  }

  const diffMs = Math.max(0, endAt - startAt);
  const diffMinutes = Math.trunc(diffMs / 60_000);
  const diffHours = Math.trunc(diffMs / 3_600_000);
  const diffDays = Math.trunc(diffMs / 86_400_000);
  const calMonths = utcCalendarMonthDiff(startAt, endAt);

  if (diffMinutes <= 60) {
    return { unit: "minute" };
  }
  if (diffHours <= 48) {
    return { unit: "hour" };
  }
  if (calMonths <= 5 || (calMonths <= 7 && diffDays <= 180)) {
    return { unit: "day" };
  }
  if (calMonths <= 24) {
    return { unit: "month" };
  }
  return { unit: "year" };
}

export function resolveTimeUnit(
  startAt: number,
  endAt: number,
  explicitUnit?: string,
): TimeUnit {
  return resolveTimeUnitInfo(startAt, endAt, explicitUnit).unit;
}
