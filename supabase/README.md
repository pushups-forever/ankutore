# 暗トレの利用人数

グループに入って暗トレを開いた端末を、1日1回だけ匿名で数えます。Supabase のプロジェクト `shiokaze-counter` を別のアプリ（潮風）と一緒に使っています。暗トレのものは `ankutore` スキーマ、`ankutore_` で始まる関数、Edge Function `ankutore-visits` だけです。ほかのものには触らないでください。

- `POST /functions/v1/ankutore-visits` 今日使った端末として数える（Firebaseのログイントークンが必要）
- `GET /functions/v1/ankutore-visits` 利用人数（作った本人の合言葉が必要）

残すのはログインIDのハッシュと日付だけです。ログインは端末（ブラウザ）ごとなので、人数は「端末の数」です。

人数は `stats.html#合言葉` で見ます。合言葉を変えるときは、新しい合言葉のSHA-256を `app.js` の `OWNER_HASH` に入れて、Edge Function（JWTの確認はオフ）を公開しなおします。

テスト: `node --test supabase/test/*.test.mjs`
