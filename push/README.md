# 暗トレの通知サーバー

教材のシェアとチャットを、アプリを閉じている人の端末に知らせます。Netlify（無料プラン）のプロジェクト `ankutore-push` で動きます。

- `POST /subscribe` 端末を登録、設定を変更
- `POST /unsubscribe` 端末の登録を消す
- `POST /send` 書きこみ済みのチャットかシェアを、グループの人に知らせる
- `GET /key` 通知の公開鍵

`/subscribe` `/unsubscribe` `/send` には Firebase のログイントークンが必要です。グループのメンバーかどうかは、本人のトークンで Firestore を読んで確かめます。通知の文は、送られてきた文字ではなく Firestore に保存された内容から作ります。

署名の鍵は、最初に使うときサーバーが自分で作り、Netlify Blobs に保存します。リポジトリに鍵はありません。`vapid` ストアを消すと、全員が通知を登録しなおすことになります。

テスト: `npm install && npm test`
