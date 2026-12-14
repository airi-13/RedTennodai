"use client";

import { useState } from "react";
import { searchStudents, studentGradeLabel } from "@/lib/student-search";
import type { Student } from "@/lib/types";

export function StudentPicker({
  students,
  selectedIds,
  onChange,
}: {
  students: Student[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
}) {
  const [query, setQuery] = useState("");
  const visibleStudents = searchStudents(students, query);
  const selected = new Set(selectedIds);
  const selectedStudents = students.filter((student) => selected.has(student.id));
  const allVisibleSelected = visibleStudents.every((student) => selected.has(student.id));

  function toggleStudent(id: number) {
    if (selected.has(id)) selected.delete(id);
    else selected.add(id);
    onChange([...selected]);
  }

  function selectVisibleStudents() {
    for (const student of visibleStudents) selected.add(student.id);
    onChange([...selected]);
  }

  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-xs text-[var(--color-ink-soft)]">対象の生徒</legend>
      <label className="block space-y-1 text-xs text-[var(--color-ink-soft)]">
        生徒を検索
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="名前・フリガナ・ID・学校・学年（中2など）"
          className="w-full rounded-md border border-[var(--color-border)] px-2 py-1 text-sm"
        />
      </label>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={selectVisibleStudents}
          disabled={allVisibleSelected}
          className="rounded-md border border-[var(--color-border)] px-2 py-1 disabled:opacity-50"
        >
          表示中を全選択
        </button>
        <button
          type="button"
          onClick={() => onChange([])}
          disabled={selectedIds.length === 0}
          className="rounded-md border border-[var(--color-border)] px-2 py-1 disabled:opacity-50"
        >
          全解除
        </button>
        <span role="status">選択中 {selectedStudents.length}人</span>
      </div>
      <div className="max-h-40 overflow-y-auto rounded-md border border-[var(--color-border)] p-2">
        {visibleStudents.map((student) => {
          const details = [student.login_id, student.school_name, studentGradeLabel(student)]
            .filter(Boolean)
            .join(" / ");
          return (
            <label key={student.id} className="flex items-center gap-2 py-1 text-sm">
              <input
                type="checkbox"
                checked={selected.has(student.id)}
                onChange={() => toggleStudent(student.id)}
              />
              <span>
                {student.name || student.login_id || "名前未登録"}
                {details && <span className="ml-2 text-xs text-[var(--color-ink-soft)]">{details}</span>}
              </span>
            </label>
          );
        })}
        {visibleStudents.length === 0 && (
          <p className="text-xs text-[var(--color-ink-soft)]">
            {students.length === 0 ? "生徒が登録されていません" : "条件に一致する生徒がいません"}
          </p>
        )}
      </div>
      {selectedStudents.length > 0 && (
        <p className="break-words text-xs text-[var(--color-ink-soft)]">
          {selectedStudents.map((student) => student.name || student.login_id || "名前未登録").join("、")}
        </p>
      )}
    </fieldset>
  );
}
