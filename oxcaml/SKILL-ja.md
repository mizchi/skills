---
name: oxcaml
description: OxCaml コンパイラを使った開発と最適化に使う。switch、mode、locality、borrow_、非ボックス表現、zero_alloc、SIMD、probe、Domain 間の共有と Capsule を扱う。
---

# OxCaml

プロジェクトが固定しているコンパイラ、`ocamlopt -config`、ネイティブビルドのフラグを確認する。その処理系で小さな例をコンパイルし、静的な保証に頼る場合は拒否される例も試す。呼び出し側が頼る mode、kind、割り当ての契約は `.mli` に記述する。

| 作業 | 手順 |
| --- | --- |
| コンパイラ、フォーマッタ、対応する PPX のセットアップ | [OxCaml のツールチェーン](references/toolchain.md) |
| locality、借用、スタック割り当て、Domain 並列、Capsule | [OxCaml の機能と性能](references/oxcaml.md) |
| データのレイアウトを選ぶ、シグネチャに表現を残す | [データレイアウトと反復](references/oxcaml_layouts.md) |
| 割り当ての契約、probe、モジュールの合成 | [コンパイラによる検査とモジュールの合成](references/oxcaml_extensions.md) |
| 実際の処理で割り当て、生成コード、レイテンシを測る | [最適化の実測例](references/oxcaml_performance.md) |

ホットパスを比較するときは、利用者から見える振る舞いとデータの所有条件をそろえる。実際の呼び出し経路で測り、スループット、割り当て、メモリの主張には生データを残す。

Dune、テスト、CLI、Eio、Wasm の一般的な手順は [OCaml スキル](https://github.com/mizchi/skills/tree/main/ocaml) を参照する。[英語版](SKILL.md)
