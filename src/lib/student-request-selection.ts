export const EVEN_SLOTS_MESSAGE = "80分授業の申請は、日付ごとに偶数コマを選択してください。";

export function hasOddSlotCount(dates: string[]) {
  const oddDates = new Set<string>();
  for (const date of dates) {
    if (oddDates.has(date)) oddDates.delete(date);
    else oddDates.add(date);
  }
  return oddDates.size > 0;
}

export function validPeriodIds(periodIds: number[]) {
  return periodIds.length > 0 && periodIds.length <= 24 &&
    new Set(periodIds).size === periodIds.length &&
    periodIds.every((id) => Number.isSafeInteger(id) && id > 0);
}
