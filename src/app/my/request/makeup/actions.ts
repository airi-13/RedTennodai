"use server";

import { createAnonClient } from "@/lib/supabase-anon";
import { supabase as adminSupabase } from "@/lib/supabase";
import { revalidatePath } from "next/cache";
import { getMakeupDestinationError } from "@/lib/data/makeup-availability";
import { findSlotConflict } from "@/lib/data/slot-conflicts";
import { isIsoCalendarDate, todayJst } from "@/lib/jst";

export async function registerMakeupAction(
  _prevState: { error?: string; success?: boolean } | undefined,
  formData: FormData
): Promise<{ error?: string; success?: boolean }> {
  const supabase = await createAnonClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "ログインし直してください" };

  const { data: student } = await supabase
    .from("students")
    .select("id")
    .eq("auth_user_id", user.id)
    .maybeSingle();
  if (!student) return { error: "生徒情報が見つかりません" };

  const recordId = Number(formData.get("recordId"));
  const makeupDate = String(formData.get("makeupDate") ?? "").trim();
  const makeupPeriodId = Number(formData.get("makeupPeriodId"));
  if (!Number.isInteger(recordId) || !makeupDate || !Number.isInteger(makeupPeriodId) || makeupPeriodId <= 0) {
    return { error: "振替日と振替コマを入力してください" };
  }

  const { data: record } = await adminSupabase
    .from("attendance_records")
    .select("id, student_id, date, status, makeup_date, makeup_period_id")
    .eq("id", recordId)
    .eq("student_id", student.id)
    .maybeSingle();
  if (!record) return { error: "振替対象の授業が見つかりません" };
  if (record.status !== "absent" && record.status !== "makeup") return { error: "この授業は振替登録の対象ではありません" };
  if (record.makeup_date || record.makeup_period_id) return { error: "この授業はすでに振替登録されています" };

  const now = new Date();
  if (!isIsoCalendarDate(makeupDate)) return { error: "日付が正しくありません" };
  if (makeupDate < todayJst(now)) {
    return { error: "振替日は今日以降の日付を選択してください" };
  }
  if (makeupDate < record.date) {
    return { error: "振替日は欠席日から4週間以内で選択してください" };
  }
  const destinationError = await getMakeupDestinationError(record.date, makeupDate, makeupPeriodId, now);
  if (destinationError) return { error: destinationError };
  const slotConflict = await findSlotConflict(student.id, makeupDate, makeupPeriodId, { recordId: record.id });
  if (slotConflict) return { error: slotConflict };

  const { error } = await adminSupabase
    .from("attendance_records")
    .update({ status: "makeup", makeup_date: makeupDate, makeup_period_id: makeupPeriodId })
    .eq("id", record.id);
  if (error) return { error: `振替登録に失敗しました (${error.message})` };

  revalidatePath("/my");
  revalidatePath("/my/request/makeup");
  revalidatePath("/attendance");
  return { success: true };
}
