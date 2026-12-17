# 基本設計書（暫定版・2026-12-14）

引き継ぎ書とmainのファイル一覧・一部の共通ロジックを根拠にした初稿。全コード・DB・実画面を突合した詳細設計ではない。

## 1. システム構成
ブラウザ → Next.js (App Router / Render) → Supabase (Postgres / Auth)。既存のCloudflare関連設定は現時点で削除しない。管理者と生徒の認証・認可の境界を維持する。特権キーはサーバー専用。UIの制御だけを認可とみなさない。

## 2. 画面と主な責務
| 画面 | URL | 責務 |
| --- | --- | --- |
| ログイン選択 | / | 生徒・管理者の入口 |
| 管理者ログイン | /admin-login | 管理者認証 |
| 生徒ログイン | /login | 生徒認証 |
| 管理者カレンダー | /dashboard | 月カレンダーと各種予定 |
| 出欠管理 | /attendance | 日別・コマ別の出欠 |
| 生徒一覧 | /students | 生徒情報と定期スケジュール |
| 申請管理 | /requests | 追加申請・欠席振替履歴 |
| 開講枠 | /admin-calendar | 曜日×コマの開講・上限 |
| 教材・料金 | /materials | 教材・料金 |
| 生徒ホーム | /my | 月カレンダー・欠席振替 |
| 振替登録 | /my/request/makeup | 欠席済み授業から振替 |
| 追加申請 | /my/request | 追加申請 |
| 授業履歴 | /my/history | 本人の授業履歴 |
| 教材 | /my/textbooks | 教材一覧 |
| 料金 | /my/pricing | 費用シミュレーション |

## 3. コードの責務
- src/app/: ページ、クライアントUI、サーバーアクション。
- src/lib/data/: Supabaseとのデータ読み書き、データ組み立て。特権操作はサーバー内で完結させる。
- src/lib/attendance-rules.ts: 欠席・振替の時間判定。現コードでは振替先は現在以降かつ振替元の日付から28日後の終端まで。
- src/lib/jst.ts: JSTの日付・時刻変換。サーバーがUTCで動くことを前提にJSTから瞬間に変換する。
- src/lib/schedule-effective.ts: 定期スケジュールの有効期間。開始日・終了日を含む範囲判定。
- src/lib/schedule-rules.ts、schedule-text-parser.ts: コマの組み合わせ・文字列解析。
- src/lib/data/slot-conflicts.ts: 振替先の重複チェック。変更時は管理者・生徒双方の呼び出しを確認する。
- src/lib/data/calendar.ts: カレンダー用データ。出欠状態・休講の影響が複数画面に及ぶため、個別画面のみの修正にしない。

## 4. DB
詳細は [database-schema.md](database-schema.md)、[schema.sql](schema.sql) と ../supabase/migrations/ が参照元。引き継ぎ書記載の18テーブルは次のとおり。
- 生徒/学校/教科: students, schools, subjects
- コマ/定期スケジュール: periods, period_availability, student_schedules
- 出欠/申請: attendance_records, attendance_requests, student_requests
- カレンダー/通知: school_events, calendar_closures, schedule_announcements, notices, admin_todos, calendar_events, calendar_event_students
- 教材/費用: textbooks, pricing_rules

定期スケジュールは effective_from / effective_until により日付ごとの有効行を扱う。DBの列定義・制約・RLSを確認してから変更する。既存DDLの初期スナップショットを上書きせず新規マイグレーションにする。

## 5. 出欠・振替の設計課題
振替元と振替先の関係、表示状態と保存状態、取消・履歴、開講/休講判定、管理者権限の扱いを統一する。既知の不一致を無断で仕様化しない。暫定整理は [attendance-state-model.md](attendance-state-model.md)。

## 6. テスト方針
純粋な時間・日付・授業数・検索・重複判定の境界テストと、架空データでのUI操作を組み合わせる。DB変更はテスト環境で検証し、本番への適用・確認は管理者の許可を得る。変更計画で画面、サーバーアクション、データ層、移行順序、回帰確認を示す。
