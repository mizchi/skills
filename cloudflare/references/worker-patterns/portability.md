# MoonBit・Rust 間で移植しやすい Worker の設計

同じクライアントと永続データを使い、アプリの処理を MoonBit と Rust の間で付け替えられる構成にする。公開 API、状態の読み書き、認証済みの利用者の意味を先に決める。入口とアプリを同じ Worker に置いて始められる。既存 Void の入口を残す場合や認証を共用する場合は、同じ境界を非公開の Service Binding に置く。 [Void の差し替え条件](../void/references/effect-contracts.md)

```text
ブラウザ / API クライアント / Cloudflare イベント
                       │
      公開入口  URL・認証・キャッシュ・イベント受理
                       │  型付き引数、または Service Binding 上の HTTP
           アプリ処理  MoonBit または Rust
                       │
             D1 / DO / KV / R2 / Queue
```

## 共有するもの

| 契約 | 正本と検証方法 |
| --- | --- |
| 公開 HTTP | OpenAPI に path、method、本文、成功・失敗の status を記述する。ブラウザ用クライアントを生成し、MoonBit・Rust は各言語のルーターと DTO を使う。同じ HTTP テストで両方を照合する。Cookie・redirect・cache の規約も、利用側が依存する場合はテストする。数値の範囲、欠落と `null` の違い、日時の形式を wire 上で明示する。 |
| D1 | Drizzle を採用する場合は Drizzle の schema と migration 履歴を持ち、適用する SQL をコミットする。SQL から始める場合は ordered migration SQL を正本にする。適用者は一つに固定し、適用済みの名前と SQL を維持する。各言語は同じスキーマに prepared statement で接続し、必要な行型をクエリから手書きまたは生成する。 |
| DO・KV・R2 | 既存リソースの ID と、アプリのキーやオブジェクト名を記録する。DO は namespace・class lifecycle・storage key・値の version、KV/R2 はキー・保存形式・metadata・TTL のうち実際に使うものを引き継ぐ。前版が書いた値から新実装を起動して確かめる。 |
| Queue・cron・Workflow | 利用する機能から足す。キュー名と購読先、本文、既存メッセージの解釈、再配信と ack/retry、cron の予定時刻、Workflow の instance/step ID を記録する。同じイベントを二度受け取った場合に、どの更新が一度だけ行われるべきかを処理ごとに決める。 |
| 配布 | `cf` の設定でホスト、Worker 名、binding と実体、シークレット名、compatibility date/flags、trigger の所有者を確認する。移植時はアプリのビルドが指す出力を切り替え、bindings と公開入口を引き継ぐ。 |

実装の中では `incrementCounter(ownerId)` のようなアプリの操作を境界にする。HTTP のパースと認証は入口、所有者条件と原子的な更新はアプリの処理と D1 に置く。永続化のテスト単位は「どの認証済み ID で何を実行し、どのデータがどう変わったか」。複数の処理で DB アクセスを共有し始めたら、アプリに必要なクエリだけをローカルな関数に切り出す。 [MoonBit の実装例](assets/smoke/src/counter.mbt) · [Rust の実装例](assets/smoke/rust/src/lib.rs)

## 入口に残す処理

- **認証**。同居する実装へは検証済みの `UserId` を引数として渡す。別 Worker へは呼び出し元を限定した Service Binding を使う。既存のサンプルでは認証 Worker が Cookie を検証し、外部から供給された identity ヘッダーを上書きしてから転送する。場合によっては Void や Better Auth をそのまま入口に置ける。 [Better Auth の実行例](drizzle-auth.md#worker-boundary)
- **画面とキャッシュ**。CSR は既存フロントから同じ origin の API を呼び、SSR は必要な箇所でデータを受け取って描画する。公開 HTML のキャッシュと無効化は入口で扱い、書き込みの成功後に対象を無効化する。Void Pages のクライアントを残すなら、そのナビゲーションと action の応答は既存の Pages 側で返せる。 [CSR の構成](guide.md#csr-and-browser-helpers) · [HTML キャッシュ](guide.md#html-revalidation) · [Void の Pages と ISR](../void/references/ssr-isr.md)
- **イベントの受理**。移植中は consumer と cron の受け口を一つに保つ。新旧を比較するときは隔離した同じ初期データにリプレイし、本番への書き込みや外部送信はその時点の担当だけが行う。外部副作用を再試行できる処理では、必要に応じて安定したイベント ID や冪等キーを D1/DO に記録する。

## 小さいリポジトリから始める

```text
contracts/openapi.json   ブラウザと API の契約
db/migrations/          適用する SQL の履歴
worker/                 言語固有の Worker 入口とアプリ処理
tests/                  HTTP と永続データのシナリオ
cloudflare.config.ts    リソースとの対応と公開設定
```

最初は実際に使う言語の `worker/` を一つ置く。二つ目の実装を試す段階でアプリだけを別ディレクトリに追加し、同じ契約とテストを使う。共通コードが必要なら用途の狭いヘルパーにする。現行の実行例では HTML キャッシュと DO の状態更新に個別のヘルパーがあり、ルーターと D1 の呼び出しは各ランタイムのコードに置いている。 [HTML ヘルパー](assets/html-swr.mjs) · [DO ヘルパー](assets/versioned-state.mjs) · [OpenAPI の例](assets/smoke/counter.openapi.json)

## 既存 Void からの移植順

1. **一本を移す。** 既存 Void Worker が公開 path とセッション管理を担い、移した API の処理を非公開 Worker に委譲する。最初の対象は読み取り一つと、同じ所有者のレコードを書き換える操作一つ。旧側で作成した session とデータを新側で使う。
2. **切り替えと戻しを試す。** 新旧両方が読める D1/DO の変更を先に用意し、隔離したデータで「旧版で作成 → 新版で更新 → 旧版で再読込」を試す。リトライ時は HTTP 応答と保存結果を照合する。Worker の切り戻しと D1 の復元は手順を分ける。
3. **公開入口を移す。** 自前の Worker で引き受ける Cookie、redirect、HTML キャッシュ、イベント relay を選び、必要な規約だけをチェック表どおりに試す。Void Platform で配布を続ける場合は、artifact と内部 protocol も互換性の対象に含める。 [Void の副作用一覧](../void/references/effect-contracts.md) · [Cloudflare のデプロイと rollback](../workers-cd-rollback/guide.md)

## ローカルで確認した範囲

既存の `just test` は OpenAPI から生成したクライアントを型検査し、MoonBit と Rust を同じアプリのシナリオで実行する。両言語の認証、所有者による分離、D1 の追加 migration、HTML キャッシュと DO の名前指定を確認した。さらに同じ認証 Worker・origin・Cookie・D1 を使うローカル workerd で、アプリ側のビルドだけを MoonBit → Rust → MoonBit と切り替えた。カウンターは `1 → 2 → 3` と進み、途中で追加した列の既定値 `counter` も残った。 [Smoke test](assets/smoke/smoke.test.mjs)

この差し替え試験は既存サンプルの Better Auth と D1 を対象にした。Void 本体のセッションや Pages の JS を継続する移植、外部配送、Cloudflare 本番の切り替えは個別の検証が必要。
