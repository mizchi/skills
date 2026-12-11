---
name: ocaml
description: opam と Dune を使った OCaml の開発と検証に使う。switch、Cram、QCheck、CLI や Eio の境界、Wasm_of_ocaml を扱う。
---

# OCaml

対象プロジェクトの opam switch や lockfile、`dune-project`、既存のチェック手順から確認する。構文・PPX・バックエンドの問題を調べる前に、実際に使っているコンパイラの版と設定を読む。複数の処理系やバックエンドで使うコードでは、処理系固有の実装をインターフェースの後ろに置く。

新しい実行ファイルを作るときは [最小の Dune プロジェクト](assets/minimal-project/README.md) をコピーする。標準ライブラリだけで動き、出力を確認する Cram テストが付いている。

| 作業 | 手順 |
| --- | --- |
| Dune のプロジェクト構成、依存関係に基づく差分テスト、ルール生成 | [Dune projects and incremental tests](references/dune.md) |
| switch、整形と警告、ビルドキャッシュ、カバレッジ | [ツールチェーンと検査](references/toolchain.md) |
| CLI、Eio サーバー、Wasm、SQLite | [アプリケーションの境界](references/applications.md) |

OxCaml のコンパイラ拡張を使う場合は [OxCaml スキル](https://github.com/mizchi/skills/tree/main/oxcaml) を参照する。

CLI の出力と終了コード、コンパイラが拒否すべき例には Dune Cram を使う。ドメインの不変条件は QCheck2 で調べ、失敗時の seed を残す。インターフェースや数値の境界を変更したら、対応するバックエンドで同じ入力を確認する。

差分テストは Dune の依存グラフに任せる。フィクスチャとその import 先を依存として宣言し、サンドボックス内でその入力を読む。全テストを明示的に再実行するには `dune build --force @runtest` を使う。

[英語版](SKILL.md) · [移植元の日本語資料](https://github.com/mizchi/play-oxcaml/tree/687efe34d601faabc13d638f046a8335964a6b46)
