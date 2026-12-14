"use server";

import { listMakeupPeriods, type MakeupPeriod } from "@/lib/data/makeup-availability";
import { isIsoCalendarDate, todayJst } from "@/lib/jst";
import { createAnonClient } from "@/lib/supabase-anon";

export async function getMakeupPeriodsAction(
  date: string,
): Promise<{ periods: MakeupPeriod[]; error?: never } | { error: string; periods?: never }> {
  if (!isIsoCalendarDate(date) || date < todayJst()) return { error: "振替日は今日以降の日付を選択してください。" };

  const supabase = await createAnonClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "ログインし直してください。" };

  try {
    return { periods: await listMakeupPeriods(date) };
  } catch (error) {
    console.error("Failed to load makeup periods:", error);
    return { error: "開講状況を読み込めませんでした。" };
  }
}
