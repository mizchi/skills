---
name: ocaml
description: opam と Dune を使った OCaml・OxCaml の開発と検証に使う。switch、Cram、QCheck、CLI や Eio の境界、Wasm_of_ocaml、OxCaml の locality・非ボックス値・Domain 並列を扱う。
---

# OCaml と OxCaml

対象プロジェクトの opam switch や lockfile、`dune-project`、既存のチェック手順から確認する。構文・PPX・バックエンドの問題を調べる前に、実際に使っているコンパイラの版と設定を読む。複数の処理系で使うドメインコードは標準 OCaml で動く範囲に保ち、処理系固有の実装はインターフェースの後ろに置く。呼び出し側に必要な mode は `.mli` に記述する。

新しい実行ファイルを作るときは [最小の Dune プロジェクト](assets/minimal-project/README.md) をコピーする。標準ライブラリだけで動き、出力を確認する Cram テストが付いている。

| 作業 | 手順 |
| --- | --- |
| switch、整形と警告、ビルドキャッシュ、カバレッジ | [ツールチェーンと検査](references/toolchain.md) |
| CLI、Eio サーバー、Wasm、SQLite | [アプリケーションの境界](references/applications.md) |
| locality、割り当て検査、非ボックス値、Domain 並列 | [OxCaml の機能と性能](references/oxcaml.md) |

CLI の出力と終了コード、コンパイラが拒否すべき例には Dune Cram を使う。ドメインの不変条件は QCheck2 で調べ、失敗時の seed を残す。インターフェースや数値の境界を変更したら、対応するバックエンドで同じ入力を確認する。

[英語版](SKILL.md) · [移植元の日本語資料](https://github.com/mizchi/play-oxcaml/tree/687efe34d601faabc13d638f046a8335964a6b46)
