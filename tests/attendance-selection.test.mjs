import assert from "node:assert/strict";
import test from "node:test";
import { groupAdminScheduleSlots } from "../src/lib/schedule-rules.ts";
import { hasOddSlotCount, validPeriodIds } from "../src/lib/student-request-selection.ts";

test("管理者は80分授業の余り1コマも保存対象にする", () => {
  assert.deepEqual(groupAdminScheduleSlots([1, 2, 3], true), [[1, 2], [3]]);
  assert.deepEqual(groupAdminScheduleSlots([1], true), [[1]]);
  assert.deepEqual(groupAdminScheduleSlots([1, 2, 3], false), [[1], [2], [3]]);
});

test("生徒の80分授業の振替先では日付ごとに偶数コマが必要", () => {
  assert.equal(hasOddSlotCount(["2026-12-22", "2026-12-22"]), false);
  assert.equal(hasOddSlotCount(["2026-12-22", "2026-12-23"]), true);
  assert.equal(hasOddSlotCount(["2026-12-22", "2026-12-22", "2026-12-22"]), true);
});

test("対象コマの重複と不正なIDを拒否する", () => {
  assert.equal(validPeriodIds([1, 2]), true);
  for (const ids of [[], [1, 1], [0], [-1], [1.5], [NaN]]) assert.equal(validPeriodIds(ids), false);
});
