import type { Student } from "./types";

const SCHOOL_LEVEL_PREFIX: Readonly<Record<string, string>> = {
  小学生: "小",
  中学生: "中",
  高校生: "高",
};

export function studentGradeLabel({ school_level, grade }: Student): string {
  const prefix = school_level ? SCHOOL_LEVEL_PREFIX[school_level] : undefined;
  return prefix && grade ? `${prefix}${grade}` : "";
}

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (character) => String.fromCharCode(character.charCodeAt(0) - 0x60));
}

export function searchStudents(students: Student[], query: string): Student[] {
  const terms = normalizeSearchText(query).trim().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return students;

  return students.filter((student) => {
    const fields = [student.name, student.name_kana, student.login_id, student.school_name, studentGradeLabel(student)]
      .map((value) => normalizeSearchText(value ?? "").replace(/\s+/g, ""));
    return terms.every((term) => fields.some((field) => field.includes(term)));
  });
}
