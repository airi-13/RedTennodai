"use client";

import { useEffect, useState } from "react";
import { getMakeupPeriodsAction } from "./request/makeup/availability-actions";

type Availability = Awaited<ReturnType<typeof getMakeupPeriodsAction>>;

export function MakeupDestinationFields({
  minDate,
  maxDate,
  initialDate = "",
  dateLabel = "振替日",
  periodLabel = "振替コマ",
  inputClassName,
  dateName = "makeupDate",
  periodName = "makeupPeriodId",
  statusClassName = "text-xs text-[var(--color-ink-soft)]",
}: {
  minDate: string;
  maxDate: string;
  initialDate?: string;
  dateLabel?: string;
  periodLabel?: string;
  inputClassName: string;
  dateName?: string;
  periodName?: string;
  statusClassName?: string;
}) {
  const [date, setDate] = useState(initialDate);
  const [periodId, setPeriodId] = useState("");
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [requestAttempt, setRequestAttempt] = useState(0);
  const validDate = date !== "" && date >= minDate && date <= maxDate;

  useEffect(() => {
    if (!validDate) return;

    let active = true;
    getMakeupPeriodsAction(date).then(
      (result) => {
        if (active) setAvailability(result);
      },
      () => {
        if (active) setAvailability({ error: "開講状況を読み込めませんでした。" });
      },
    );
    return () => { active = false; };
  }, [date, validDate, requestAttempt]);

  const periods = validDate ? availability?.periods ?? [] : [];
  const error = validDate ? availability?.error : undefined;

  return (
    <>
      <label className="block space-y-1 text-xs text-[var(--color-ink-soft)]">
        {dateLabel}
        <input
          type="date"
          name={dateName}
          value={date}
          min={minDate}
          max={maxDate}
          onChange={(event) => {
            setDate(event.target.value);
            setPeriodId("");
            setAvailability(null);
          }}
          required
          className={inputClassName}
        />
      </label>
      <label className="block space-y-1 text-xs text-[var(--color-ink-soft)]">
        {periodLabel}
        <select
          name={periodName}
          value={periodId}
          onChange={(event) => setPeriodId(event.target.value)}
          required
          className={inputClassName}
        >
          <option value="">{validDate ? "コマを選択" : "先に振替日を選択"}</option>
          {periods.map((period) => (
            <option key={period.id} value={period.id}>
              {period.name} {period.start_time?.slice(0, 5)}
            </option>
          ))}
        </select>
      </label>
      {validDate && periods.length === 0 && (
        <p role="status" className={statusClassName}>
          {error ?? (availability ? "この日に選べる開講コマはありません。" : "開講コマを確認中…")}
          {error && (
            <button
              type="button"
              onClick={() => {
                setAvailability(null);
                setRequestAttempt((attempt) => attempt + 1);
              }}
              className="ml-2 underline"
            >
              再試行
            </button>
          )}
        </p>
      )}
    </>
  );
}
