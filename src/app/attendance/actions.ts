"use server";

import { revalidatePath } from "next/cache";
import { upsertAttendance, updateMakeupDestinationStatus } from "@/lib/data/attendance";
import { setCalendarEventAttendance } from "@/lib/data/calendar-events";
import { findSlotConflict } from "@/lib/data/slot-conflicts";
import type { AttendanceStatus } from "@/lib/types";
import { requireAdmin } from "@/lib/admin-auth";
import { isMakeupPeriodOpen, listOpenMakeupPeriods, type MakeupPeriod } from "@/lib/data/makeup-availability";

export async function getOpenMakeupPeriodsForAdmin(date: string): Promise<MakeupPeriod[]> {
  await requireAdmin();
  return listOpenMakeupPeriods(date);
}

export async function setAttendanceStatus(input: {
  studentId: number;
  date: string;
  periodId: number;
  subjectId: number;
  status: AttendanceStatus;
  makeupDate?: string | null;
  makeupPeriodId?: number | null;
  isTransferAddition?: boolean;
  attendanceRecordId?: number | null;
  calendarEventId?: number | null;
}) {
  await requireAdmin();
  if (input.calendarEventId) {
    if (input.status === "makeup") {
      throw new Error("単発授業では振替は選べません。");
    }
    await setCalendarEventAttendance(input.calendarEventId, input.studentId, input.status);
    revalidatePath("/attendance");
    revalidatePath("/my");
    return;
  }

  if (input.isTransferAddition) {
    if (!input.attendanceRecordId) throw new Error("振替授業の元記録が見つかりません。");
    if (input.status === "makeup") throw new Error("振替授業をさらに振替することはできません。");
    // 振替先の出欠は、元の記録(振替元)の makeup_attendance_status に保存する。
    // (振替先の日付・コマに別の出欠記録を新しく作らない)
    await updateMakeupDestinationStatus(input.attendanceRecordId, input.status);
    revalidatePath("/attendance");
    revalidatePath("/my");
    return;
  }

  if (input.status === "makeup" && (!input.makeupDate || !input.makeupPeriodId)) {
    throw new Error("振替日と振替コマを指定してから振替を登録してください。");
  }
  if (input.status === "makeup" && input.makeupDate && input.makeupPeriodId) {
    if (!(await isMakeupPeriodOpen(input.makeupDate, input.makeupPeriodId))) {
      throw new Error("振替先は休講または受付対象外のコマです。別の日・コマを選んでください。");
    }
    const conflict = await findSlotConflict(input.studentId, input.makeupDate, input.makeupPeriodId, {
      originDate: input.date,
      originPeriodId: input.periodId,
    });
    if (conflict) throw new Error(conflict);
  }

  await upsertAttendance({
    student_id: input.studentId,
    date: input.date,
    period_id: input.periodId,
    subject_id: input.subjectId,
    status: input.status,
    makeup_date: input.status === "makeup" ? input.makeupDate ?? null : null,
    makeup_period_id: input.status === "makeup" ? input.makeupPeriodId ?? null : null,
    makeup_attendance_status: input.status === "makeup" ? null : null,
  });
  revalidatePath("/attendance");
  revalidatePath("/my");
}

