"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EVEN_SLOTS_MESSAGE } from "@/lib/student-request-selection";
import type { CalendarDay, CalendarDayItem } from "@/lib/data/calendar";
import { submitRequestAction, cancelAbsenceAction, cancelMakeupAction, changeMakeupAction } from "@/app/my/request/actions";
import { registerMakeupAction } from "@/app/my/request/makeup/actions";
import { MAKEUP_LESSON_NOTICE, isBeforeRegistrationDeadline } from "@/lib/attendance-rules";
import { addDaysIso, todayJst } from "@/lib/jst";
import { MakeupDestinationFields } from "./MakeupDestinationFields";

const makeupInputClass = "mt-1 w-full rounded-md border border-[var(--color-border)] px-2 py-1 text-sm";

const CALENDAR_COLORS = {
  present: "var(--color-present)",
  absent: "var(--color-absent)",
  school: "var(--color-school)",
  juku: "var(--color-juku)",
} as const;

function lessonLabel(item: Extract<CalendarDayItem, { type: "lesson" }>) {
  const base = `${item.periodLabel} ${item.subject}`;
  switch (item.status) {
    case "absent": return `${base}(欠席)`;
    case "no_show": return `${base}(無断欠席)`;
    case "late": return `${base}(遅刻)`;
    case "makeup": return `${base}(振替済)`;
    case "makeup_added": return base;
    case "extra_added": return base;
    default: return base;
  }
}

function itemStyle(item: CalendarDayItem) {
  if (item.type === "announcement") return { background: CALENDAR_COLORS.juku, color: "white" };
  if (item.type === "school_event") return { background: CALENDAR_COLORS.school, color: "white" };
  if (item.type === "calendar_event") {
    return { background: CALENDAR_COLORS.juku, color: "white" };
  }
  if (item.type === "lesson" && item.status === "makeup_added" && item.makeupAttendanceStatus === "absent") {
    return { background: CALENDAR_COLORS.absent, color: "var(--color-ink)" };
  }
  if (item.type !== "lesson") return { background: "white", color: "var(--color-ink)" };
  switch (item.status) {
    case "absent":
    case "no_show":
      return { background: CALENDAR_COLORS.absent, color: "var(--color-ink)" };
    case "makeup_added":
    case "extra_added":
    case "makeup":
    case "late":
    default:
      return { background: CALENDAR_COLORS.present, color: "white" };
  }
}

function monthLabel(year: number, month: number) { return `${year}年${month}月`; }
function formatDateTime(date: string, start: string | null) { const [, m, d] = date.split("-").map(Number); return `${m}/${d} ${start ? start.slice(0, 5) : ""}〜`; }

type SelectedItem = { date: string; item: CalendarDayItem };

export function CalendarGrid({ year, month, days, periods, eightyMinutes }: { year: number; month: number; days: CalendarDay[]; eightyMinutes: boolean; periods: { id: number; name: string; start_time: string | null }[] }) {
  const [selected, setSelected] = useState<SelectedItem | null>(null);
  const [requestDay, setRequestDay] = useState<CalendarDay | null>(null);
  const router = useRouter();
  const [submitted, setSubmitted] = useState(false);
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const leadingBlanks = Array.from({ length: firstWeekday });
  const prev = month === 1 ? { y: year - 1, m: 12 } : { y: year, m: month - 1 };
  const next = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };
  return <div className="rounded-lg border-2 border-[var(--color-ink)] bg-[var(--color-surface)] p-4">
    <div className="mb-3 flex items-center justify-center gap-4"><Link href={`/my?y=${prev.y}&m=${prev.m}`} className="rounded-full border border-[var(--color-ink)] px-2 py-0.5 text-sm">←</Link><span className="font-display font-bold">{monthLabel(year, month)}</span><Link href={`/my?y=${next.y}&m=${next.m}`} className="rounded-full border border-[var(--color-ink)] px-2 py-0.5 text-sm">→</Link></div>
    <div className="mb-2 flex flex-wrap gap-3 text-[10px] text-[var(--color-ink-soft)]"><LegendDot color={CALENDAR_COLORS.present} label="授業予定" /><LegendDot color={CALENDAR_COLORS.absent} label="欠席" /><LegendDot color={CALENDAR_COLORS.school} label="学校行事" /><LegendDot color={CALENDAR_COLORS.juku} label="塾の予定" /></div>
    <div className="grid grid-cols-7 gap-1 text-center text-xs text-[var(--color-ink-soft)]">{["日", "月", "火", "水", "木", "金", "土"].map((d) => <div key={d}>{d}</div>)}{leadingBlanks.map((_, i) => <div key={`blank-${i}`} />)}{days.map((day) => <div key={day.date} className="min-h-[72px] rounded-md border border-[var(--color-border)] bg-white p-1 text-left" style={day.status === "closed" ? { background: "var(--color-accent-soft)" } : undefined}><div className="text-[10px] text-[var(--color-ink-soft)]">{day.items.some((item) => item.type === "lesson" && (item.status === "scheduled" || item.status === "makeup_added")) ? (
      <button type="button" onClick={() => { setSubmitted(false); setRequestDay(day); }} aria-label={`${day.date}の欠席・振替申請`} className="rounded px-1 font-bold text-[var(--color-accent-dark)] underline">{Number(day.date.slice(-2))}</button>
    ) : Number(day.date.slice(-2))}{day.status === "closed" && <span className="ml-1 font-bold" style={{ color: "var(--color-accent-dark)" }}>休</span>}</div><div className="mt-0.5 space-y-0.5">{day.items.map((item, i) => <button key={i} onClick={() => {
      if (item.type === "lesson" && item.status === "scheduled") {
        setSubmitted(false);
        setRequestDay(day);
      } else setSelected({ date: day.date, item });
    }} className="block w-full truncate rounded px-1 text-left text-[10px]" style={itemStyle(item)} title={item.type === "lesson" ? lessonLabel(item) : item.title}>{item.type === "lesson" ? lessonLabel(item) : item.title}</button>)}</div></div>)}</div>
    <p className="mt-2 text-[10px] text-[var(--color-ink-soft)]">欠席・振替の申請は日付をタップし、対象コマを選びます。</p>
    {submitted && <p role="status" className="mt-2 text-sm">欠席・振替申請を受け付けました。</p>}
    {requestDay && <DayRequestModal key={requestDay.date} day={requestDay} periods={periods} eightyMinutes={eightyMinutes}
      onClose={() => setRequestDay(null)} onDone={() => {
        setRequestDay(null);
        setSubmitted(true);
        router.refresh();
      }} />}
    {selected?.item.type === "lesson" && <LessonModal selected={{ date: selected.date, item: selected.item }} periods={periods} onClose={() => setSelected(null)} />}
    {selected?.item.type === "announcement" && <EventModal title="塾の予定" item={selected.item} onClose={() => setSelected(null)} />}
    {selected?.item.type === "school_event" && <EventModal title="学校の予定" item={selected.item} onClose={() => setSelected(null)} />}
    {selected?.item.type === "calendar_event" && <CalendarEventModal item={selected.item} onClose={() => setSelected(null)} />}
  </div>;
}

function LegendDot({ color, label }: { color: string; label: string }) { return <span className="inline-flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-full border border-[var(--color-border)]" style={{ background: color }} />{label}</span>; }

function LessonModal({ selected, periods, onClose }: { selected: { date: string; item: Extract<CalendarDayItem, { type: "lesson" }> }; periods: { id: number; name: string; start_time: string | null }[]; onClose: () => void }) {
  const { date, item } = selected;
  const period = periods.find((p) => p.name === item.periodLabel);
  if (item.status === "makeup") {
    const destinationPeriod = periods.find((p) => p.id === item.transferToPeriodId);
    return (
      <MakeupStatusModal
        date={date}
        periodId={period?.id ?? ""}
        sourceTime={formatDateTime(date, period?.start_time ?? null)}
        destinationTime={formatDateTime(item.transferToDate ?? date, destinationPeriod?.start_time ?? null)}
        currentMakeupDate={item.transferToDate ?? ""}
        onClose={onClose}
      />
    );
  }
  if (item.status === "absent") {
    return (
      <AbsentStatusModal
        date={date}
        periodId={period?.id ?? ""}
        item={item}
        periods={periods}
        onClose={onClose}
      />
    );
  }
  if (item.status === "makeup_added") { const sourcePeriod = periods.find((p) => p.name === item.transferFromPeriodLabel); return <MakeupDestinationModal sourceTime={formatDateTime(item.transferFromDate ?? date, sourcePeriod?.start_time ?? null)} destinationTime={formatDateTime(date, period?.start_time ?? null)} alreadyAbsent={item.makeupAttendanceStatus === "absent"} onClose={onClose} />; }
  if (item.status === "extra_added") {
    return (
      <Overlay onClose={onClose}>
        <ModalHeader date={date} item={item} onClose={onClose} />
        <p className="text-sm" style={{ color: "var(--color-accent)" }}>
          授業予定です。
        </p>
        <p className="text-xs text-[var(--color-ink-soft)]">
          欠席する場合は教室まで直接ご連絡ください。
        </p>
      </Overlay>
    );
  }
  return <Overlay onClose={onClose}><ModalHeader date={date} item={item} onClose={onClose} /><p className="text-sm">欠席・振替はカレンダーの日付から申請できます。</p></Overlay>;
}

function CalendarEventModal({ item, onClose }: { item: Extract<CalendarDayItem, { type: "calendar_event" }>; onClose: () => void }) {
  const title = "塾の予定";
  return (
    <Overlay onClose={onClose}>
      <div className="flex items-start justify-between">
        <div>
          <p className="font-display font-bold">{title}</p>
          <p className="mt-1 text-sm">{item.title}</p>
        </div>
        <button onClick={onClose} className="text-[var(--color-ink-soft)]">✕</button>
      </div>
      {item.timeRange && <p className="text-sm text-[var(--color-ink-soft)]">時間：{item.timeRange}</p>}
      {item.note && <div className="rounded-md bg-[var(--color-bg)] p-3 text-sm whitespace-pre-wrap">{item.note}</div>}
      {!item.note && <p className="text-sm text-[var(--color-ink-soft)]">詳細はありません。</p>}
    </Overlay>
  );
}

function MakeupDestinationModal({ sourceTime, destinationTime, alreadyAbsent, onClose }: {
  sourceTime: string; destinationTime: string; alreadyAbsent: boolean; onClose: () => void;
}) {
  return <Overlay onClose={onClose}>
    <div className="space-y-2"><p className="font-bold">振替授業</p><p className="text-sm">{sourceTime}</p><p className="pl-8 text-sm">↓</p><p className="text-sm">{destinationTime}</p></div>
    <p className="text-xs text-[var(--color-ink-soft)]">{alreadyAbsent ? "欠席登録済みです。" : "欠席を申請するにはカレンダーの日付を選んでください。"}</p>
    <p className="text-[10px] text-[var(--color-ink-soft)]">{MAKEUP_LESSON_NOTICE}</p>
    <button type="button" onClick={onClose} className="text-sm underline">閉じる</button>
  </Overlay>;
}

// すでに欠席登録されている通常授業のコマ。
// ・振替先の登録: 開始5分前ルールとは別で、いつでも登録できる(元の授業日から4週間以内のみ)。
// ・欠席登録の取り消し: 通常授業のステータス変更と同じ「開始5分前まで」のみ可能。
function AbsentStatusModal({
  date,
  periodId,
  item,
  periods,
  onClose,
}: {
  date: string;
  periodId: number | "";
  item: Extract<CalendarDayItem, { type: "lesson" }>;
  periods: { id: number; name: string; start_time: string | null }[];
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"view" | "register">("view");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const period = periods.find((p) => p.id === periodId);
  const canCancelAbsence = isBeforeRegistrationDeadline(date, period?.start_time ?? null, new Date());

  function cancel() {
    if (periodId === "") return;
    setError(null);
    startTransition(async () => {
      const res = await cancelAbsenceAction(date, periodId);
      if (res?.error) setError(res.error);
      else onClose();
    });
  }

  if (mode === "register" && item.attendanceRecordId != null) {
    return (
      <Overlay onClose={onClose}>
        <RegisterMakeupInlineForm
          date={date}
          recordId={item.attendanceRecordId}
          onDone={onClose}
          onBack={() => setMode("view")}
        />
      </Overlay>
    );
  }

  return (
    <Overlay onClose={onClose}>
      <ModalHeader date={date} item={item} onClose={onClose} />
      <p className="text-sm font-medium" style={{ color: "var(--color-ink)" }}>欠席登録済み</p>
      {item.attendanceRecordId != null && (
        <button
          onClick={() => setMode("register")}
          className="w-full rounded-md py-2 text-sm font-medium text-white"
          style={{ background: "var(--color-accent)" }}
        >
          振替日を登録する
        </button>
      )}
      {canCancelAbsence ? (
        <>
          <button
            onClick={cancel}
            disabled={isPending}
            className="w-full rounded-md border py-2 text-sm font-medium disabled:opacity-50"
            style={{ borderColor: "var(--color-error)", color: "var(--color-error)" }}
          >
            欠席登録を取り消す
          </button>
          <p className="text-[10px] text-[var(--color-ink-soft)]">授業開始5分前まで取り消せます。</p>
        </>
      ) : (
        <p className="text-[10px] text-[var(--color-ink-soft)]">授業開始5分前を過ぎているため、欠席登録の取り消しはできません(振替日の登録はできます)。</p>
      )}
      {error && (
        <p className="text-sm" style={{ color: "var(--color-error)" }}>
          {error}
        </p>
      )}
    </Overlay>
  );
}

// 欠席コマに対する、初めての振替日登録フォーム。登録できたらカレンダーに戻る。
function RegisterMakeupInlineForm({
  date,
  recordId,
  onDone,
  onBack,
}: {
  date: string;
  recordId: number;
  onDone: () => void;
  onBack: () => void;
}) {
  const [state, formAction, isPending] = useActionState(registerMakeupAction, undefined);
  const today = todayJst();

  useEffect(() => {
    if (state?.success) onDone();
  }, [state, onDone]);

  return (
    <form action={formAction} className="space-y-3">
      <p className="font-bold">振替日を登録</p>
      <input type="hidden" name="recordId" value={recordId} />
      <MakeupDestinationFields
        minDate={today}
        maxDate={addDaysIso(date, 28)}
        inputClassName={makeupInputClass}
      />
      <p className="text-[10px] text-[var(--color-ink-soft)]">振替日は、欠席した授業日から4週間以内で選択できます。</p>
      {state?.error && (
        <p className="text-sm" style={{ color: "var(--color-error)" }}>
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="flex-1 rounded-md py-2 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--color-accent)" }}
        >
          登録する
        </button>
        <button type="button" onClick={onBack} className="rounded-md border border-[var(--color-border)] px-3 py-2 text-sm">
          戻る
        </button>
      </div>
    </form>
  );
}

// 振替登録済みのコマ(元コマ側)。いつでも振替先の変更・取り消しができる
// (通常授業のステータス変更のような開始5分前ルールは適用しない)。
function MakeupStatusModal({
  date,
  periodId,
  sourceTime,
  destinationTime,
  currentMakeupDate,
  onClose,
}: {
  date: string;
  periodId: number | "";
  sourceTime: string;
  destinationTime: string;
  currentMakeupDate: string;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"view" | "change">("view");
  const [isPending, startTransition] = useTransition();
  const [cancelError, setCancelError] = useState<string | null>(null);

  function cancel() {
    if (periodId === "") return;
    setCancelError(null);
    startTransition(async () => {
      const res = await cancelMakeupAction(date, periodId);
      if (res?.error) setCancelError(res.error);
      else onClose();
    });
  }

  if (mode === "change") {
    return (
      <Overlay onClose={onClose}>
        <ChangeMakeupForm date={date} periodId={periodId} currentMakeupDate={currentMakeupDate} onDone={onClose} onBack={() => setMode("view")} />
      </Overlay>
    );
  }

  return (
    <Overlay onClose={onClose}>
      <div className="space-y-1 text-sm font-medium text-[var(--color-ink)]">
        <p className="font-bold">振替済</p>
        <p>{sourceTime}</p>
        <p className="pl-8">↓</p>
        <p>{destinationTime}</p>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => setMode("change")}
          className="flex-1 rounded-md border border-[var(--color-border)] py-2 text-sm font-medium"
        >
          変更
        </button>
        <button
          onClick={cancel}
          disabled={isPending}
          className="flex-1 rounded-md border py-2 text-sm font-medium disabled:opacity-50"
          style={{ borderColor: "var(--color-error)", color: "var(--color-error)" }}
        >
          取り消し
        </button>
      </div>
      {cancelError && (
        <p className="text-sm" style={{ color: "var(--color-error)" }}>
          {cancelError}
        </p>
      )}
    </Overlay>
  );
}

function ChangeMakeupForm({
  date,
  periodId,
  currentMakeupDate,
  onDone,
  onBack,
}: {
  date: string;
  periodId: number | "";
  currentMakeupDate: string;
  onDone: () => void;
  onBack: () => void;
}) {
  const [state, formAction, isPending] = useActionState(changeMakeupAction, undefined);

  // 変更に成功したら(エラーなしで結果が返ってきたら)カレンダーに戻る。
  useEffect(() => {
    if (state && !state.error) onDone();
  }, [state, onDone]);

  return (
    <form action={formAction} className="space-y-3">
      <p className="font-bold">振替先を変更</p>
      <input type="hidden" name="targetDate" value={date} />
      <input type="hidden" name="targetPeriodId" value={periodId} />
      <MakeupDestinationFields
        initialDate={currentMakeupDate}
        minDate={todayJst()}
        maxDate={addDaysIso(date, 28)}
        dateLabel="新しい振替日"
        periodLabel="新しい振替コマ"
        inputClassName={makeupInputClass}
      />
      {state?.error && (
        <p className="text-sm" style={{ color: "var(--color-error)" }}>
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="flex-1 rounded-md py-2 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--color-accent)" }}
        >
          変更する
        </button>
        <button type="button" onClick={onBack} className="rounded-md border border-[var(--color-border)] px-3 py-2 text-sm">
          戻る
        </button>
      </div>
    </form>
  );
}

function EventModal({ title, item, onClose }: { title: string; item: Extract<CalendarDayItem, { type: "announcement" | "school_event" }>; onClose: () => void }) { return <Overlay onClose={onClose}><div className="flex items-start justify-between"><div><p className="font-display font-bold">{title}</p><p className="mt-1 text-sm">{item.title}</p></div><button onClick={onClose} className="text-[var(--color-ink-soft)]">✕</button></div>{item.type === "announcement" && item.timeRange && <p className="text-sm text-[var(--color-ink-soft)]">時間：{item.timeRange}</p>}{item.note && <div className="rounded-md bg-[var(--color-bg)] p-3 text-sm whitespace-pre-wrap">{item.note}</div>}{!item.note && <p className="text-sm text-[var(--color-ink-soft)]">詳細はありません。</p>}</Overlay>; }
function Overlay({ children, onClose }: { children: React.ReactNode; onClose: () => void }) { return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}><div className="max-h-[90dvh] w-full max-w-sm space-y-4 overflow-y-auto rounded-lg bg-white p-5" onClick={(e) => e.stopPropagation()}>{children}</div></div>; }
function ModalHeader({ date, item, onClose }: { date: string; item: Extract<CalendarDayItem, { type: "lesson" }>; onClose: () => void }) { return <div className="flex items-start justify-between"><div><p className="font-display font-bold">{date}</p><p className="text-sm text-[var(--color-ink-soft)]">{item.periodLabel} {item.subject}</p></div><button onClick={onClose} className="text-[var(--color-ink-soft)]">✕</button></div>; }

function DayRequestModal({ day, periods, eightyMinutes, onClose, onDone }: {
  day: CalendarDay;
  periods: { id: number; name: string; start_time: string | null }[];
  eightyMinutes: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const [requestType, setRequestType] = useState<"absence" | "makeup">("absence");
  const [checked, setChecked] = useState<number[]>([]);
  const [reason, setReason] = useState("");
  const [state, formAction, pending] = useActionState(submitRequestAction, undefined);

  useEffect(() => { if (state?.success) onDone(); }, [state, onDone]);

  const now = new Date();
  const candidates = periods.flatMap((period) => {
    const item = day.items.find((item) => item.type === "lesson" && item.periodLabel === period.name &&
      (item.status === "scheduled" || (requestType === "absence" && item.status === "makeup_added" && item.makeupAttendanceStatus == null)));
    return item?.type === "lesson" && isBeforeRegistrationDeadline(day.date, period.start_time, now) ? [{ period, item }] : [];
  });
  const selected = candidates.filter(({ period }) => checked.includes(period.id));
  const odd = eightyMinutes && selected.length % 2 !== 0;

  return <Overlay onClose={() => { if (!pending) onClose(); }}>
    <div className="flex items-start justify-between">
      <h2 className="font-bold">{day.date}の欠席・振替申請</h2>
      <button type="button" onClick={onClose} disabled={pending} aria-label="閉じる">✕</button>
    </div>
    <form action={formAction}>
      <input type="hidden" name="targetDate" value={day.date} />
      <fieldset disabled={pending} className="space-y-3">
        <legend className="sr-only">申請内容</legend>
        <div className="flex gap-4 text-sm">
          {(["absence", "makeup"] as const).map((type) => <label key={type} className="flex items-center gap-1">
            <input type="radio" name="requestType" value={type} checked={requestType === type}
              onChange={() => { setRequestType(type); setChecked([]); }} />
            {type === "absence" ? "欠席" : "振替"}
          </label>)}
        </div>
        <fieldset className="space-y-1">
          <legend className="text-sm font-medium">対象コマ（複数選択可）</legend>
          {candidates.length === 0 && <p className="text-sm">この日に申請できるコマはありません。</p>}
          {candidates.map(({ period, item }) => <label key={period.id} className="flex items-center gap-2 py-1 text-sm">
            <input type="checkbox" name="targetPeriodId" value={period.id} checked={checked.includes(period.id)}
              onChange={(event) => {
                const isChecked = event.target.checked;
                setChecked((old) => isChecked ? [...old, period.id] : old.filter((id) => id !== period.id));
              }} />
            {period.name} {period.start_time?.slice(0, 5)} {item.subject}{item.status === "makeup_added" ? "（振替授業）" : ""}
          </label>)}
        </fieldset>
        {eightyMinutes && <p className="text-xs">{EVEN_SLOTS_MESSAGE}</p>}
        {requestType === "makeup" && selected.map(({ period }) =>
          <fieldset key={period.id} className="space-y-2 rounded-md border p-2">
            <legend className="text-sm font-medium">{period.name}の振替先</legend>
            <MakeupDestinationFields minDate={todayJst()} maxDate={addDaysIso(day.date, 28)}
              dateName={`makeupDate-${period.id}`} periodName={`makeupPeriodId-${period.id}`} inputClassName={makeupInputClass} />
          </fieldset>)}
        <textarea name="reason" aria-label="理由・連絡事項" rows={2} placeholder="理由・連絡事項"
          value={reason} onChange={(event) => setReason(event.target.value)} className={makeupInputClass} />
        {state?.error && <p role="alert" className="text-sm text-[var(--color-error)]">{state.error}</p>}
        <button type="submit" disabled={pending || selected.length === 0 || odd}
          className="w-full rounded-md py-2 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--color-accent)" }}>
          {pending ? "申請中…" : `${selected.length}コマを申請`}
        </button>
        <p className="text-xs text-[var(--color-ink-soft)]">授業開始5分前まで申請できます。</p>
      </fieldset>
    </form>
  </Overlay>;
}
