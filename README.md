# RED教室 出欠管理システム

Next.js + Supabase製。DBスキーマの詳細は、設計の説明が `docs/database-schema.md`、DDLが `docs/schema.sql`(初期スナップショット)と `supabase/migrations/`(以降の変更)にあります。

本番は [Render の red-attendance](https://red-attendance.onrender.com/) で運用しています。

## 構成

```
src/
├── lib/
│   ├── supabase.ts        管理画面用クライアント(サーバー専用、service role key)
│   ├── supabase-anon.ts   生徒ログイン用クライアント(publishable key、RLS経由)
│   ├── admin-auth.ts      管理画面の簡易パスワード認証
│   ├── types.ts           DBスキーマに対応する型定義
│   └── data/               データ層(テーブルごとの読み書き関数)
├── app/
│   ├── dashboard/          管理者トップページ(カレンダー全体。予定の登録・編集・一括削除)
│   ├── attendance/         出欠入力
│   ├── students/           生徒管理
│   ├── admin-calendar/     開講枠(曜日×コマ)と受付人数の管理
│   ├── materials/          教材・料金設定
│   ├── requests/           生徒の欠席・振替 履歴
│   ├── login/ my/          生徒ログイン後の画面一式
│   └── admin-login/        管理画面ログイン
└── middleware.ts           管理者・生徒それぞれの認証ガード
```

データ層(`lib/data/*`)と画面・Server Actions(`app/*`)を分離しているので、将来Supabase以外に切り替える場合は`lib/data/`の中身だけ差し替えればよい設計。

## ローカル開発

```bash
npm install
cp .dev.vars.example .env.local
```

`.env.local` に開発用の値を設定してから `npm run dev` を実行し、`http://localhost:3000` を開きます。

## 本番デプロイ

Render の Node Web Service `red-attendance` は GitHub の `main` と連携しています。

| 設定 | 値 |
| --- | --- |
| Build Command | `npm run build` |
| Start Command | `npm run start` |

Render の Environment に以下の環境変数を設定します。値は GitHub にコミットしないでください。

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_PASSWORD`

アプリが新しい DB スキーマを必要とする変更では、対応する `supabase/migrations/` の SQL を先に Supabase の SQL Editor で実行します。`main` に反映したら、Render の Deploys で該当コミットが Live になったことを確認します。この README の変更に SQL の実行は不要です。

Cloudflare Workers 向けの設定は `wrangler.jsonc` と `open-next.config.ts` にあります。
