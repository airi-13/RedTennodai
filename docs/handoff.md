# 開発引き継ぎ（Codex用・2026-12-15）

## 資料の位置づけ
2026年12月の引き継ぎ書を元にした公開リポジトリ向けの要約。秘密情報や不要な管理画面識別子は記載しない。2026-12-14に GitHub main が 730e143754db6b11b4e928677728ea671e2b0883 であることを確認した。以下の業務仕様・運用実績のうち、実データで未確認のものは引き継ぎ書に基づく。既存の完全な状態モデル、update-v3 のZIPは未入手。コードと業務仕様を混同しない。

## 目的と構成
個別指導塾 RED教室 天王台の、生徒情報、出欠、欠席・振替、カレンダー、追加申請、教材・費用を管理するWebシステム。従来のGASとスプレッドシート運用を置き換え、事務作業を減らす。管理者は原則1人、生徒は最大50名程度。欠席・振替は原則生徒が承認なしで登録する。
- GitHub: airi-13/RedTennodai（main）
- 本番: Render（https://red-attendance.onrender.com）。引き継ぎ書の申告に基づく。Cloudflareの設定は残存しているが、現在の運用はRenderを正とする。別のホスティングへの移行は今回の範囲外。
- Next.js 16 / React 19 / TypeScript / Tailwind CSS 4 / Supabase (Postgres・認証)。
- DB設計: [database-schema.md](database-schema.md)、初期DDL: [schema.sql](schema.sql)、変更履歴: ../supabase/migrations/。
- ブラウザから利用・運用できることを重視する。

## 現在の機能（引き継ぎ書に基づく）
管理者: ダッシュボードの月カレンダー、出欠管理、生徒一覧の一括編集、追加申請の承認・却下、開講枠・人数上限の設定、教材・料金の確認。
生徒: 月カレンダー、欠席登録/取消、振替登録/変更/取消、授業履歴、追加申請、教材一覧、料金シミュレーション。
定期スケジュールの変更は翌日以降のみ。人数上限は現状、表示・警告のみ。表示色・確定した業務ルールは [requirements.md](requirements.md)。

## 反映待ち・進行中
元の update-v3 は15ファイル、SQLなし。曜日別振替先の絞り込みとサーバー検証、授業数の自動計算と中学生の制限、生徒検索、エラー色修正。元のZIPと試験の成果物は未入手。引き継ぎ書上はビルド成功・計算25ケース成功、実画面と本番DBは未確認。内容は [roadmap.md](roadmap.md) を参照。
2026-12-15のGitHub確認（mainは引き続き730e143）:
- PR #3（codex/update-render-readme、下書き）: READMEの本番Render運用への修正。未マージ。
- PR #4（codex/dashboard-student-picker、下書き）: 生徒検索・複数選択。未マージ。update-v3 の一部と重複するため、別実装を作る前に差分を確認する。
- PR #5（codex/makeup-open-periods、下書き）: 生徒用4フォームの開講コマ絞り込み・保存時の検証。未マージ。ビルド・18ケース等の成功はPR本文による報告であり、独立した再実行結果ではない。
- PR #6: AGENTS.md と開発資料の初稿。未マージ。
- mainに上記PRや update-v3 の追加ファイルは入っていない。#3〜#6の変更ファイルには2026-12-15確認時点で直接の重複がない。統合ビルドは未実施。
- update-v3の残件は授業数の自動計算・中学生の制限と生徒トップのエラー色。既存PRのレビューも含めた[変更計画](update-v3-plan.md)を参照。
- 旧 docs/handoff.md と docs/attendance-state-model.md はmainに未登録だった。今回の状態モデルは旧完全版の代替ではなく暫定メモ。
- 最新の週次バックアップは2026-12-14（JST）に失敗。2026-12-06の実行は成功表示。Supabase接続エラーの原因は未確定。[operations.md](operations.md) を参照。

## 進め方
運用の安全性を先に確保し、update-v3/既存PRを整理して共通土台を作る。その後、確定した要件・設計と変更計画に従って実装する。
[requirements.md](requirements.md) / [design.md](design.md) / [attendance-state-model.md](attendance-state-model.md) / [roadmap.md](roadmap.md) / [operations.md](operations.md) とルートの AGENTS.md を参照。
