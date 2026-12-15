# 開発ロードマップ（暫定・2026-12-15）

## 優先順（提案、管理者確認前）
1. 本番DBの稼働・休止状況とバックアップを確認・復旧する。
2. 既存のPR #3/#4/#5/#6と update-v3 の重複を整理し、共通の開発土台を確定する。
3. 仕様書の未確定部分と旧状態モデルの13件を整理する。
4. 確定した変更計画から順次実装する。

## 進捗
| 内容 | 状況 |
| --- | --- |
| READMEの本番Render運用への修正 | PR #3 下書き・未マージ |
| 新規予定の生徒検索・複数選択 | PR #4 下書き・未マージ |
| 振替先の開講コマ絞り込み | PR #5 下書き・未マージ |
| 開発資料・AGENTS.md | PR #6 下書き・未マージ |
| update-v3 の15ファイル | 元ZIP未入手、main未反映。PR #4/#5が一部に対応。残件は授業数と生徒トップのエラー色。[変更計画](update-v3-plan.md) |
| 週次バックアップ | 最新実行失敗。原因確認・復旧待ち |
| 教科再編 20260906000100_reorganize_subjects.sql | 本番適用済みか要確認 |
| 要件定義・設計・運用・状態モデル | 初稿/暫定版。旧完全版未入手 |
| 旧 HANDOFF.md の修正 | 未実施 |
| 出欠・振替の不一致 | 方針未確定 |
| 休講2パターン / 年月週日カレンダー / 枠単位の休講・時間変更 | 要件・設計待ち |
| 定員超過時の登録停止 | 未実装 |
| エラー/却下の配色修正 | 一部未実施 |
| 高校生などの授業数制限 / 重複データ整理 | 要検討 |

## update-v3 の引き継ぎ
元の報告はSQLなし、ビルド成功、計算25ケース成功、画面と本番DBは未検証。新しいブランチでの検証結果ではない。
| 機能 | 受入確認 |
| --- | --- |
| 振替先の曜日別絞り込み | 火曜・土曜等で選択肢が変わる。休講日・開講外コマをUIとサーバーで拒否。4フォームの一貫性。 |
| 授業数自動計算 | 80分=2コマ=1。中学生1コマ=0.5は保存拒否。3コマ=1.5は許容。 |
| 生徒検索 | 名前・フリガナ・ID・学校・学年。全選択/全解除、選択維持。PR #4の実装を確認し重複作成しない。 |
| エラー色 | 生徒トップのエラーが欠席色ではなく赤。 |

元の15ファイル（PR #4/#5との重複を含む。現在のPRは元ZIPとファイル構成が完全一致するわけではない）:
- src/app/dashboard/NewEventModal.tsx, StudentPicker.tsx
- src/app/my/CalendarGrid.tsx, page.tsx
- src/app/my/request/makeup/MakeupRegisterForm.tsx, page.tsx
- src/app/students/SpreadsheetStudentEditor.tsx, StudentsView.tsx, actions.ts
- src/lib/data/makeup-availability.ts, slot-conflicts.ts
- src/lib/lesson-count.ts, makeup-periods.ts, schedule-text-parser.ts, student-search.ts

既存PR #4/#5の変更パス・関連実装を確認した。元ZIPの完全な同等性は未確認。[update-v3変更計画](update-v3-plan.md)を管理者確認の上、不足分を再実装する。

## 並行作業
- A: 出欠・振替（src/app/attendance、src/app/my/request、src/app/my/CalendarGrid.tsx、attendance-rules.ts、slot-conflicts.ts、calendar.ts）
- B: カレンダー（src/app/dashboard、src/app/admin-calendar、src/lib/data/calendar*.ts）
- C: 生徒管理（src/app/students、src/lib/data/students.ts、schedules.ts）
- D: 運用・文書（docs、.github）
calendar.ts、CalendarGrid.tsx、attendance/actions.ts、students/actions.ts 等の共有ファイルは順番に反映する。PR単位で担当範囲を決め、最新mainと競合を確認する。

## 変更計画のテンプレート
目的 / 対象要件ID / 現状と変更後 / 対象ファイル・画面 / 影響範囲 / DB・SQLの有無 / 受入テスト / 反映手順 / ロールバック / 未決定事項 / 管理者確認。
