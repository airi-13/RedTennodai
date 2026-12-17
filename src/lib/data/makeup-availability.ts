import { isAtLeastFiveMinutesAhead, isValidMakeupDestinationSlot } from "@/lib/attendance-rules";
import { getClosureForDate, resolveDayStatus } from "@/lib/data/announcements";
import { getPeriodAvailabilityForDay, getPeriods } from "@/lib/data/periods";
import { isIsoCalendarDate } from "@/lib/jst";
import type { Period } from "@/lib/types";

export type MakeupPeriod = Pick<Period, "id" | "name" | "start_time">;

async function getMakeupDay(date: string): Promise<{ closed: boolean; periods: Period[] }> {
  const closure = await getClosureForDate(date);
  if (resolveDayStatus(date, closure ? [closure] : []) === "closed") {
    return { closed: true, periods: [] };
  }

  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const [availability, periods] = await Promise.all([
    getPeriodAvailabilityForDay(weekday),
    getPeriods(),
  ]);
  const openPeriodIds = new Set(availability.filter((slot) => slot.is_open).map((slot) => slot.period_id));
  return { closed: false, periods: periods.filter((period) => openPeriodIds.has(period.id)) };
}

export async function listOpenMakeupPeriods(date: string): Promise<MakeupPeriod[]> {
  if (!isIsoCalendarDate(date)) return [];
  const { periods } = await getMakeupDay(date);
  return periods.map(({ id, name, start_time }) => ({ id, name, start_time }));
}

export async function isMakeupPeriodOpen(date: string, periodId: number): Promise<boolean> {
  if (!isIsoCalendarDate(date)) return false;
  const { closed, periods } = await getMakeupDay(date);
  return !closed && periods.some((period) => period.id === periodId);
}

export async function listMakeupPeriods(date: string): Promise<MakeupPeriod[]> {
  const periods = await listOpenMakeupPeriods(date);
  const now = new Date();
  return periods
    .filter((period) => isAtLeastFiveMinutesAhead(date, period.start_time, now));
}

export async function getMakeupDestinationError(
  sourceDate: string,
  date: string,
  periodId: number,
  now = new Date(),
): Promise<string | null> {
  if (!isIsoCalendarDate(sourceDate) || !isIsoCalendarDate(date)) return "振替日が正しくありません。";
  try {
    const { closed, periods } = await getMakeupDay(date);
    if (closed) return "その日は休講です。別の日を選んでください。";
    const period = periods.find((candidate) => candidate.id === periodId);
    if (!period) return "そのコマは開講していません。別のコマを選んでください。";
    if (!isValidMakeupDestinationSlot(sourceDate, date, period.start_time, now)) {
      return "振替先は現在時刻から5分以上先で、欠席日から4週間以内のコマを選択してください。";
    }
    return null;
  } catch (error) {
    console.error("Failed to check makeup availability:", error);
    return "開講状況を確認できませんでした。時間をおいて再度お試しください。";
  }
}

