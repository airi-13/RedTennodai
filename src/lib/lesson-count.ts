import { parseSchedule } from "@/lib/schedule-text-parser";

// 40分授業はコマごとに1、80分授業はコマごとに0.5として数える。
// 曜日をまたいで授業を組み合わせず、入力された全コマから合計を出す。
export function calculateLessonCount(
  scheduleText: string | null | undefined,
  eightyMinutes: boolean
): number | null {
  const groups = parseSchedule(scheduleText ?? null);
  if (groups.length === 0) return null;

  const scheduledSlots = new Set<string>();
  for (const group of groups) {
    for (const period of group.periods) {
      scheduledSlots.add(`${group.dayOfWeek}:${period}`);
    }
  }
  const periodCount = scheduledSlots.size;
  return eightyMinutes ? periodCount / 2 : periodCount;
}

