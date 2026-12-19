"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import type { Period, PeriodAvailability } from "@/lib/types";
import { setPeriodAvailabilityAction } from "./actions";

const DOW_LABEL = ["日", "月", "火", "水", "木", "金", "土"];

// このページは「開講枠(曜日×コマの開講/休止)」と「受付人数の上限」の管理専用。
// 休講・お知らせ・学校行事・塾の予定・TODOなどは、カレンダー全体の「新規登録」「編集」から操作する。
export function AdminCalendarView({
  periods,
  periodAvailability,
  enrollmentCounts,
}: {
  periods: Period[];
  periodAvailability: PeriodAvailability[];
  enrollmentCounts: Record<string, number>;
}) {
  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-lg font-semibold">カレンダー管理(開講枠・人数)</h1>
        <p className="text-xs text-[var(--color-ink-soft)]">
          曜日×コマごとの開講/休止と、受付人数の上限を設定します。休講・お知らせ・学校行事・TODOなどの予定は、
          <Link href="/dashboard" className="underline">
            カレンダー(全体)
          </Link>
          の「新規登録」「編集」から操作してください。
        </p>
      </div>

      <PeriodAvailabilitySection
        periods={periods}
        periodAvailability={periodAvailability}
        enrollmentCounts={enrollmentCounts}
      />
    </div>
  );
}

function PeriodAvailabilitySection({
  periods,
  periodAvailability,
  enrollmentCounts,
}: {
  periods: Period[];
  periodAvailability: PeriodAvailability[];
  enrollmentCounts: Record<string, number>;
}) {
  const [isPending, startTransition] = useTransition();
  const [localAvailability, setLocalAvailability] = useState(periodAvailability);
  const [capacityText, setCapacityText] = useState<Record<string, string>>(
    Object.fromEntries(periodAvailability.map((a) => [
      `${a.day_of_week}:${a.period_id}`,
      a.capacity == null ? "" : String(a.capacity),
    ]))
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const byKey = new Map(localAvailability.map((a) => [`${a.day_of_week}:${a.period_id}`, a]));
  const totalSlots = periods.length * DOW_LABEL.length;
  const openSlots = localAvailability.filter((a) => a.is_open).length;
  const enrolledCount = Object.values(enrollmentCounts).reduce((sum, count) => sum + count, 0);
  const openCountByDay = DOW_LABEL.map((_, dayOfWeek) =>
    localAvailability.filter((a) => a.day_of_week === dayOfWeek && a.is_open).length
  );

  function updateLocal(dayOfWeek: number, periodId: number, patch: Partial<PeriodAvailability>) {
    setLocalAvailability((current) =>
      current.map((a) => (a.day_of_week === dayOfWeek && a.period_id === periodId ? { ...a, ...patch } : a))
    );
  }

  function toggleOpen(dayOfWeek: number, periodId: number, current: PeriodAvailability) {
    const nextOpen = !current.is_open;
    const prevOpen = current.is_open;
    updateLocal(dayOfWeek, periodId, { is_open: nextOpen });
    setErrorMsg(null);
    startTransition(async () => {
      try {
        await setPeriodAvailabilityAction(dayOfWeek, periodId, nextOpen, current.capacity);
      } catch (e: unknown) {
        updateLocal(dayOfWeek, periodId, { is_open: prevOpen });
        setErrorMsg(e instanceof Error ? e.message : "保存に失敗しました");
      }
    });
  }

  function onCapacityInput(dayOfWeek: number, periodId: number, text: string) {
    setCapacityText((prev) => ({ ...prev, [`${dayOfWeek}:${periodId}`]: text }));
  }

  function commitCapacity(dayOfWeek: number, periodId: number, current: PeriodAvailability) {
    const key = `${dayOfWeek}:${periodId}`;
    const text = capacityText[key] ?? "";
    const capacity = text.trim() === "" ? null : Number(text);
    if (Number.isNaN(capacity)) {
      setCapacityText((prev) => ({ ...prev, [key]: current.capacity == null ? "" : String(current.capacity) }));
      return;
    }
    if (capacity === current.capacity) return;
    const prevCapacity = current.capacity;
    updateLocal(dayOfWeek, periodId, { capacity });
    setErrorMsg(null);
    startTransition(async () => {
      try {
        await setPeriodAvailabilityAction(dayOfWeek, periodId, current.is_open, capacity);
      } catch (e: unknown) {
        updateLocal(dayOfWeek, periodId, { capacity: prevCapacity });
        setCapacityText((prev) => ({ ...prev, [key]: prevCapacity == null ? "" : String(prevCapacity) }));
        setErrorMsg(e instanceof Error ? e.message : "保存に失敗しました");
      }
    });
  }

  return (
    <SectionCard title="デフォルト授業コマ">
      <p className="text-xs text-[var(--color-ink-soft)]">
        曜日ごとの開講枠、在籍数、受付上限を一覧で確認できます。カードの「開講」「休講」を押すと設定が保存されます。
        人数上限は空欄で無制限です。特定の日だけの休講・特別開講は、下の「休講・特別開講」で設定してください。
      </p>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <SummaryCard label="開講コマ" value={`${openSlots} / ${totalSlots}`} detail="曜日×授業コマ" />
        <SummaryCard label="曜日あたり" value={`${periods.length} コマ`} detail="設定されている授業コマ数" />
        <SummaryCard label="在籍数" value={String(enrolledCount)} detail="曜日・コマごとの在籍人数合計" />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-[var(--color-ink-soft)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--color-present)]" /> 開講中
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-[var(--color-border)] bg-[var(--color-bg)]" /> 休講中
        </span>
        <span>在籍バーは受付上限に対する人数です</span>
      </div>

      {errorMsg && (
        <p role="alert" className="text-xs" style={{ color: "var(--color-error)" }}>
          {errorMsg}
        </p>
      )}

      <div className="overflow-x-auto rounded-lg border border-[var(--color-border)]">
        <table className="w-full min-w-[960px] border-collapse text-xs">
          <thead>
            <tr className="bg-[var(--color-bg)]">
              <th className="sticky left-0 z-10 min-w-28 border-b border-r border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-3 text-left">
                授業コマ
              </th>
              {DOW_LABEL.map((label, dayOfWeek) => (
                <th key={label} className="min-w-28 border-b border-r border-[var(--color-border)] px-2 py-2 text-center">
                  <span className="block text-sm font-semibold">{label}曜日</span>
                  <span className="mt-0.5 block text-[10px] font-normal text-[var(--color-ink-soft)]">
                    開講 {openCountByDay[dayOfWeek]} / {periods.length}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {periods.map((period) => (
              <tr key={period.id} className="group">
                <th className="sticky left-0 z-10 border-b border-r border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-left">
                  <span className="block font-semibold">{period.name}</span>
                  {period.start_time && period.end_time && (
                    <span className="mt-0.5 block whitespace-nowrap text-[10px] font-normal text-[var(--color-ink-soft)]">
                      {period.start_time.slice(0, 5)}〜{period.end_time.slice(0, 5)}
                    </span>
                  )}
                </th>
                {DOW_LABEL.map((_, dayOfWeek) => {
                  const key = `${dayOfWeek}:${period.id}`;
                  const availability = byKey.get(key);
                  if (!availability) {
                    return (
                      <td key={dayOfWeek} className="border-b border-r border-[var(--color-border)] p-1.5">
                        <div className="flex min-h-24 items-center justify-center rounded-md border border-dashed border-[var(--color-border)] text-[10px] text-[var(--color-ink-soft)]">
                          未設定
                        </div>
                      </td>
                    );
                  }

                  const count = enrollmentCounts[key] ?? 0;
                  const overCapacity = availability.capacity != null && count > availability.capacity;
                  const fillPercent = availability.capacity == null
                    ? 0
                    : availability.capacity <= 0
                      ? (count > 0 ? 100 : 0)
                      : Math.min(100, (count / availability.capacity) * 100);

                  return (
                    <td key={dayOfWeek} className="border-b border-r border-[var(--color-border)] p-1.5 align-top">
                      <div
                        className="min-h-24 rounded-md border p-2 transition-colors"
                        style={availability.is_open
                          ? { background: "color-mix(in srgb, var(--color-present) 7%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-present) 28%, var(--color-border))" }
                          : { background: "var(--color-bg)", borderColor: "var(--color-border)" }}
                      >
                        <button
                          type="button"
                          disabled={isPending}
                          aria-pressed={availability.is_open}
                          onClick={() => toggleOpen(dayOfWeek, period.id, availability)}
                          className="flex w-full items-center justify-between gap-1 rounded px-1 py-1 text-left disabled:cursor-wait disabled:opacity-50"
                          title={availability.is_open ? "クリックして休講にする" : "クリックして開講にする"}
                        >
                          <span className="font-semibold" style={{ color: availability.is_open ? "var(--color-present)" : "var(--color-ink-soft)" }}>
                            {availability.is_open ? "開講" : "休講"}
                          </span>
                          <span className="text-[10px] text-[var(--color-ink-soft)]">{isPending ? "保存中…" : "切替"}</span>
                        </button>

                        {availability.is_open ? (
                          <div className="mt-1.5 space-y-1">
                            <div className="flex items-baseline justify-between gap-1">
                              <span className="text-[10px] text-[var(--color-ink-soft)]">在籍</span>
                              <span className="font-semibold" style={overCapacity ? { color: "var(--color-error)" } : undefined}>
                                {count}
                                <span className="ml-0.5 text-[10px] font-normal text-[var(--color-ink-soft)]">
                                  / {availability.capacity == null ? "∞" : availability.capacity} 人
                                </span>
                              </span>
                            </div>
                            {availability.capacity != null && (
                              <div
                                role="meter"
                                aria-label={`${DOW_LABEL[dayOfWeek]}曜日 ${period.name}の在籍状況`}
                                aria-valuemin={0}
                                aria-valuemax={availability.capacity}
                                aria-valuenow={Math.min(count, availability.capacity)}
                                className="h-1.5 overflow-hidden rounded-full bg-[var(--color-border)]"
                              >
                                <div
                                  className="h-full rounded-full transition-[width]"
                                  style={{
                                    width: `${fillPercent}%`,
                                    background: overCapacity ? "var(--color-error)" : "var(--color-present)",
                                  }}
                                />
                              </div>
                            )}
                            <label className="flex items-center justify-between gap-1 pt-0.5 text-[10px] text-[var(--color-ink-soft)]">
                              上限
                              <input
                                type="number"
                                min="0"
                                value={capacityText[key] ?? ""}
                                onChange={(e) => onCapacityInput(dayOfWeek, period.id, e.target.value)}
                                onBlur={() => commitCapacity(dayOfWeek, period.id, availability)}
                                placeholder="無制限"
                                inputMode="numeric"
                                aria-label={`${DOW_LABEL[dayOfWeek]}曜日 ${period.name}の受付人数上限`}
                                className="w-16 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-1 py-0.5 text-right text-[10px] text-[var(--color-ink)]"
                              />
                            </label>
                            {overCapacity && (
                              <span className="block text-[10px] font-medium" style={{ color: "var(--color-error)" }}>
                                上限超過
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="mt-3 text-center text-[10px] text-[var(--color-ink-soft)]">
                            受付停止中
                          </div>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}

function SummaryCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2">
      <p className="text-[10px] text-[var(--color-ink-soft)]">{label}</p>
      <p className="mt-0.5 text-base font-semibold">{value}</p>
      <p className="text-[10px] text-[var(--color-ink-soft)]">{detail}</p>
    </div>
  );
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <h2 className="font-medium">{title}</h2>
      {children}
    </section>
  );
}
