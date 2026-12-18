"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createAnonClient } from "@/lib/supabase-anon";
import { supabase as adminSupabase } from "@/lib/supabase";
import { isBeforeRegistrationDeadline, isValidMakeupSourceSlot } from "@/lib/attendance-rules";
import { dayOfWeekFromDateString } from "@/lib/data/attendance";
import { getMakeupDestinationError } from "@/lib/data/makeup-availability";
import { activeOnOrFilter } from "@/lib/schedule-effective";
import { findSlotConflict } from "@/lib/data/slot-conflicts";
import { isIsoCalendarDate } from "@/lib/jst";
import { needsEightyMinutes } from "@/lib/schedule-text-parser";
import { EVEN_SLOTS_MESSAGE, hasOddSlotCount, validPeriodIds } from "@/lib/student-request-selection";

export async function submitRequestAction(
  _prevState: { error?: string; success?: boolean } | undefined,
  formData: FormData
): Promise<{ error?: string; success?: boolean }> {
  const supabase = await createAnonClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "ログインし直してください" };

  const { data: student } = await supabase.from("students")
    .select("id, school_level, grade").eq("auth_user_id", user.id).maybeSingle();
  if (!student) return { error: "生徒情報が見つかりません" };

  const requestType = formData.get("requestType");
  const targetDate = String(formData.get("targetDate") ?? "").trim();
  const targetPeriodIds = formData.getAll("targetPeriodId").map(Number);
  const reason = String(formData.get("reason") ?? "").trim() || null;
  if (requestType !== "absence" && requestType !== "makeup") return { error: "申請内容が正しくありません" };
  if (!isIsoCalendarDate(targetDate) || !validPeriodIds(targetPeriodIds)) {
    return { error: "日付と、重複しない対象コマを選択してください。" };
  }

  const eightyMinutes = needsEightyMinutes(student.school_level, student.grade);
  if (eightyMinutes && targetPeriodIds.length % 2 !== 0) return { error: EVEN_SLOTS_MESSAGE };
  const destinations = targetPeriodIds.map((periodId) => ({
    date: String(formData.get(`makeupDate-${periodId}`) ?? ""),
    periodId: Number(formData.get(`makeupPeriodId-${periodId}`)),
  }));
  if (requestType === "makeup") {
    if (destinations.some((d) => !isIsoCalendarDate(d.date) || !validPeriodIds([d.periodId]))) {
      return { error: "選んだコマごとに振替日と振替コマを指定してください。" };
    }
    if (new Set(destinations.map((d) => `${d.date}:${d.periodId}`)).size !== destinations.length) {
      return { error: "同じ日付・コマを振替先に重複して指定できません。" };
    }
    if (eightyMinutes && hasOddSlotCount(destinations.map((d) => d.date))) return { error: EVEN_SLOTS_MESSAGE };
  }

  const now = new Date();
  const weekday = dayOfWeekFromDateString(targetDate);
  try {
    const [periods, schedules, records] = await Promise.all([
      supabase.from("periods").select("id, name, start_time").in("id", targetPeriodIds),
      supabase.from("student_schedules").select("period_id, subject_id").eq("student_id", student.id)
        .eq("day_of_week", weekday).in("period_id", targetPeriodIds)
        .lte("effective_from", targetDate).or(activeOnOrFilter(targetDate)),
      adminSupabase.from("attendance_records").select("id, makeup_period_id, makeup_attendance_status")
        .eq("student_id", student.id).eq("makeup_date", targetDate)
        .in("makeup_period_id", targetPeriodIds).eq("status", "makeup"),
    ]);
    for (const result of [periods, schedules, records]) if (result.error) throw result.error;

    const rows = [];
    for (const [i, periodId] of targetPeriodIds.entries()) {
      const period = periods.data?.find((p) => p.id === periodId);
      const label = period?.name ?? String(periodId);
      if (!period || !isBeforeRegistrationDeadline(targetDate, period.start_time, now)) {
        return { error: `${label}：授業開始5分前を過ぎたコマは申請できません。` };
      }
      const transfers = records.data?.filter((r) => r.makeup_period_id === periodId) ?? [];
      if (transfers.length > 1) return { error: `${label}：対象の振替授業を特定できません。` };
      const transfer = transfers[0];
      if (transfer && (requestType === "makeup" || transfer.makeup_attendance_status !== null)) {
        return { error: `${label}：この振替授業には新しい申請を出せません。` };
      }
      const schedule = schedules.data?.filter((s) => s.period_id === periodId) ?? [];
      if (!transfer && schedule.length !== 1) return { error: `${label}：対象の授業が見つかりません。` };

      const destination = requestType === "makeup" ? destinations[i] : null;
      if (destination) {
        if (!isValidMakeupSourceSlot(targetDate, period.start_time, now)) {
          return { error: `${label}：振替元は開始5分以上前の授業を選択してください。` };
        }
        const problem = await getMakeupDestinationError(targetDate, destination.date, destination.periodId, now)
          ?? await findSlotConflict(student.id, destination.date, destination.periodId, {
            originDate: targetDate, originPeriodId: periodId,
          });
        if (problem) return { error: `${label}：${problem}` };
      }
      rows.push({
        period_id: periodId,
        subject_id: transfer ? null : schedule[0].subject_id,
        transfer_record_id: transfer?.id ?? null,
        makeup_date: destination?.date ?? null,
        makeup_period_id: destination?.periodId ?? null,
      });
    }

    const { error } = await adminSupabase.rpc("submit_student_attendance_batch", {
      p_student_id: student.id, p_target_date: targetDate, p_request_type: requestType,
      p_reason: reason, p_slots: rows,
    });
    if (error) {
      if (error.code === "23505" || error.code === "40001") {
        return { error: "授業の状態が変わりました。カレンダーを読み直して選び直してください。" };
      }
      throw error;
    }
  } catch (error) {
    console.error("Failed to submit attendance request batch:", error);
    return { error: "申請できませんでした。カレンダーを確認し、時間をおいて再度お試しください。" };
  }

  revalidatePath("/my");
  revalidatePath("/attendance");
  revalidatePath("/requests");
  return { success: true };
}

const TYPES = ["textbook_purchase", "interview", "lesson_count_change", "fixed_slot_change"] as const;
type AdditionalRequestType = (typeof TYPES)[number];

export async function submitAdditionalRequestAction(_prevState: { error?: string } | undefined, formData: FormData): Promise<{ error?: string }> {
  const supabase = await createAnonClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "ログインし直してください" };
  const { data: student } = await supabase.from("students").select("id").eq("auth_user_id", user.id).maybeSingle();
  if (!student) return { error: "生徒情報が見つかりません" };

  const requestType = String(formData.get("requestType") ?? "").trim() as AdditionalRequestType;
  if (!TYPES.includes(requestType)) return { error: "申請内容が正しくありません" };
  const reason = String(formData.get("reason") ?? "").trim();
  const details: Record<string, string> = {};

  if (requestType === "textbook_purchase") {
    details.textbook_id = String(formData.get("textbookId") ?? "").trim();
    details.textbook_title = String(formData.get("textbookTitle") ?? "").trim();
    details.quantity = String(formData.get("quantity") ?? "1").trim();
    if (!details.textbook_id || !details.textbook_title) return { error: "購入するテキストを選択してください" };
    const quantity = Number(details.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) return { error: "冊数は1〜10冊で指定してください" };
  }

  if (requestType === "interview") {
    details.preferred_date = String(formData.get("preferredDate") ?? "").trim();
    details.preferred_time = String(formData.get("preferredTime") ?? "").trim();
    if (!details.preferred_date || !details.preferred_time) return { error: "希望日と希望時間帯を入力してください" };
  }

  if (requestType === "lesson_count_change") {
    details.desired_count = String(formData.get("desiredCount") ?? "").trim();
    if (!details.desired_count) return { error: "希望する週のコマ数を選択してください" };
  }

  if (requestType === "fixed_slot_change") {
    details.current_schedule_id = String(formData.get("currentScheduleId") ?? "").trim();
    details.desired_day_of_week = String(formData.get("desiredDayOfWeek") ?? "").trim();
    details.desired_period_id = String(formData.get("desiredPeriodId") ?? "").trim();
    if (!details.current_schedule_id || !details.desired_day_of_week || !details.desired_period_id) return { error: "変更元と変更後の曜日・コマを指定してください" };
    const { data: currentSchedule } = await supabase.from("student_schedules").select("id, day_of_week, period_id").eq("id", Number(details.current_schedule_id)).eq("student_id", student.id).maybeSingle();
    if (!currentSchedule) return { error: "変更元の固定コマが見つかりません" };
    details.current_day_of_week = String(currentSchedule.day_of_week);
    details.current_period_id = String(currentSchedule.period_id);
  }

  const { error } = await supabase.from("student_requests").insert({ student_id: student.id, request_type: requestType, details, reason: reason || null, status: "pending" });
  if (error) return { error: `申請に失敗しました (${error.message})` };
  revalidatePath("/my/request");
  revalidatePath("/requests");
  redirect("/my/request?submitted=1");
}

// 欠席登録の取り消し。通常授業からのステータス変更と同じ「開始5分前まで」ルールに従う
// (まだ開始5分以上前なら、欠席登録をしていなかった状態に戻せる)。
export async function cancelAbsenceAction(targetDate: string, targetPeriodId: number): Promise<{ error?: string }> {
  const supabase = await createAnonClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "ログインし直してください" };
  const { data: student } = await supabase.from("students").select("id").eq("auth_user_id", user.id).maybeSingle();
  if (!student) return { error: "生徒情報が見つかりません" };

  const { data: record } = await adminSupabase
    .from("attendance_records")
    .select("id, status")
    .eq("student_id", student.id)
    .eq("date", targetDate)
    .eq("period_id", targetPeriodId)
    .maybeSingle();
  if (!record || record.status !== "absent") return { error: "この授業は欠席登録されていません。" };

  const { data: period } = await supabase.from("periods").select("start_time").eq("id", targetPeriodId).maybeSingle();
  const now = new Date();
  if (!isBeforeRegistrationDeadline(targetDate, period?.start_time ?? null, now)) {
    return { error: "この授業は開始5分前を過ぎているため、欠席の取り消しはできません。" };
  }

  const { error } = await adminSupabase.from("attendance_records").delete().eq("id", record.id);
  if (error) return { error: `取り消しに失敗しました (${error.message})` };

  revalidatePath("/my");
  revalidatePath("/attendance");
  return {};
}

// 振替登録の取り消し。ただの欠席の状態に戻す(振替先の情報は消える)。
// 欠席⇔振替済の切り替えは、通常授業のステータス変更(開始5分前まで)とは別扱いで、
// いつでも操作できる(振替先を選び直せる期間が実質的な制限になるため)。
export async function cancelMakeupAction(targetDate: string, targetPeriodId: number): Promise<{ error?: string }> {
  const supabase = await createAnonClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "ログインし直してください" };
  const { data: student } = await supabase.from("students").select("id").eq("auth_user_id", user.id).maybeSingle();
  if (!student) return { error: "生徒情報が見つかりません" };

  const { data: record } = await adminSupabase
    .from("attendance_records")
    .select("id, status")
    .eq("student_id", student.id)
    .eq("date", targetDate)
    .eq("period_id", targetPeriodId)
    .maybeSingle();
  if (!record || record.status !== "makeup") return { error: "この授業は振替登録されていません。" };

  const { error } = await adminSupabase
    .from("attendance_records")
    .update({ status: "absent", makeup_date: null, makeup_period_id: null, makeup_attendance_status: null })
    .eq("id", record.id);
  if (error) return { error: `取り消しに失敗しました (${error.message})` };

  revalidatePath("/my");
  revalidatePath("/attendance");
  return {};
}

// 振替先の日時の変更。すでに振替済みのコマに対して、開始5分前ルールに関係なくいつでも
// 変更できる。振替先自体は「元授業日から4週間以内・現在時刻以降」の制約を維持する。
export async function changeMakeupAction(
  _prevState: { error?: string } | undefined,
  formData: FormData
): Promise<{ error?: string }> {
  const supabase = await createAnonClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "ログインし直してください" };
  const { data: student } = await supabase.from("students").select("id").eq("auth_user_id", user.id).maybeSingle();
  if (!student) return { error: "生徒情報が見つかりません" };

  const targetDate = String(formData.get("targetDate") ?? "").trim();
  const targetPeriodId = Number(formData.get("targetPeriodId"));
  const makeupDate = String(formData.get("makeupDate") ?? "").trim();
  const makeupPeriodId = Number(formData.get("makeupPeriodId"));
  if (!targetDate || !targetPeriodId || !makeupDate || !makeupPeriodId) {
    return { error: "振替日と振替コマを選択してください。" };
  }

  const { data: record } = await adminSupabase
    .from("attendance_records")
    .select("id, status")
    .eq("student_id", student.id)
    .eq("date", targetDate)
    .eq("period_id", targetPeriodId)
    .maybeSingle();
  if (!record || record.status !== "makeup") return { error: "この授業は振替登録されていません。" };

  const destinationError = await getMakeupDestinationError(targetDate, makeupDate, makeupPeriodId);
  if (destinationError) return { error: destinationError };
  const slotConflict = await findSlotConflict(student.id, makeupDate, makeupPeriodId, { recordId: record.id });
  if (slotConflict) return { error: slotConflict };

  const { error } = await adminSupabase
    .from("attendance_records")
    .update({ makeup_date: makeupDate, makeup_period_id: makeupPeriodId, makeup_attendance_status: null })
    .eq("id", record.id);
  if (error) return { error: `変更に失敗しました (${error.message})` };

  revalidatePath("/my");
  revalidatePath("/attendance");
  return {};
}
