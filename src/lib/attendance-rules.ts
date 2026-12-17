// 欠席・振替登録に関する時間ルール。
// 授業の開始時刻などは日本時間として扱う(サーバーがUTCで動いていても正しく判定するため。詳細は ./jst.ts)。
import { jstInstant, addDaysIso } from "./jst";

const FIVE_MINUTES_MS = 5 * 60 * 1000;

export function isAtLeastFiveMinutesAhead(
  date: string,
  periodStartTime: string | null,
  now: Date = new Date(),
): boolean {
  if (!periodStartTime) return false;
  return jstInstant(date, periodStartTime) >= now.getTime() + FIVE_MINUTES_MS;
}

// 授業開始の5分前まで登録できる。
export function isBeforeRegistrationDeadline(targetDate: string, periodStartTime: string | null, now: Date = new Date()): boolean {
  if (!periodStartTime) return true;
  return now.getTime() <= jstInstant(targetDate, periodStartTime) - FIVE_MINUTES_MS;
}

// 振替元にできるのは、開始まで5分以上ある授業だけ。
export function isValidMakeupSourceSlot(targetDate: string, periodStartTime: string | null, now: Date = new Date()): boolean {
  return isAtLeastFiveMinutesAhead(targetDate, periodStartTime, now);
}

// 振替先は、現在時刻から5分以上先で、元の授業日から28日後の終わりまでのコマ。
export function isValidMakeupDestinationSlot(targetDate: string, makeupDate: string, makeupPeriodStartTime: string | null, now: Date = new Date()): boolean {
  if (!isAtLeastFiveMinutesAhead(makeupDate, makeupPeriodStartTime, now)) return false;
  if (!makeupPeriodStartTime) return false;
  const makeup = jstInstant(makeupDate, makeupPeriodStartTime);
  const latest = jstInstant(addDaysIso(targetDate, 29)) - 1;
  return makeup <= latest;
}

export const MAKEUP_LESSON_NOTICE = "※振替授業のため、このコマの振替はできません";
