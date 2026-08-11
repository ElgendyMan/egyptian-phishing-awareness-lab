export type TeamReportPeriodInput = { startDate?: string; endDate?: string };

const dayPattern = /^\d{4}-\d{2}-\d{2}$/;

function parseUtcDay(value: string, boundary: "start" | "end") {
  if (!dayPattern.test(value)) throw new Error("صيغة التاريخ يجب أن تكون YYYY-MM-DD.");
  const timestamp = boundary === "start" ? `${value}T00:00:00.000Z` : `${value}T23:59:59.999Z`;
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error("تاريخ نطاق التقرير غير صالح.");
  }
  return date;
}

/** Converts optional calendar days into inclusive UTC boundaries for aggregate reporting. */
export function normalizeTeamReportPeriod(input: TeamReportPeriodInput = {}) {
  const startDate = input.startDate?.trim() || undefined;
  const endDate = input.endDate?.trim() || undefined;
  const startAt = startDate ? parseUtcDay(startDate, "start") : undefined;
  const endAt = endDate ? parseUtcDay(endDate, "end") : undefined;
  if (startAt && endAt && startAt > endAt) {
    throw new Error("بداية الفترة يجب أن تسبق نهايتها أو تساويها.");
  }
  return { startDate: startDate ?? null, endDate: endDate ?? null, startAt, endAt };
}
