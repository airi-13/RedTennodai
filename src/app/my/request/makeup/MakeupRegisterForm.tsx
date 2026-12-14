"use client";

import { useActionState } from "react";
import { MakeupDestinationFields } from "../../MakeupDestinationFields";
import { registerMakeupAction } from "./actions";

const inputClass = "w-full rounded-xl border border-[var(--color-border)] bg-white/70 px-3.5 py-3 text-sm outline-none transition focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent)]/10";

export function MakeupRegisterForm({ recordId, minDate, maxDate }: { recordId: number; minDate: string; maxDate: string }) {
  const [state, action, pending] = useActionState(registerMakeupAction, undefined);

  return (
    <form action={action} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <input type="hidden" name="recordId" value={recordId} />
      <MakeupDestinationFields
        minDate={minDate}
        maxDate={maxDate}
        inputClassName={inputClass}
        statusClassName="order-last text-xs text-[var(--color-ink-soft)] sm:col-span-3"
      />
      <button type="submit" disabled={pending} className="rounded-xl px-4 py-3 text-sm font-bold text-white transition hover:opacity-95 disabled:opacity-50" style={{ background: "var(--color-accent)" }}>
        {pending ? "登録中…" : "振替日を登録"}
      </button>
      {state?.error && <p role="alert" className="text-xs text-[var(--color-error)] sm:col-span-3">{state.error}</p>}
      {state?.success && <p className="text-xs text-[var(--color-ink-soft)] sm:col-span-3">振替を登録しました。</p>}
    </form>
  );
}
