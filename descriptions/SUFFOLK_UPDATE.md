# Suffolk (WASM) アップデート手順書 (SUFFOLK_UPDATE.md)

SheepWeave は、Java 不要の高速フィルター・セグメンテーション・マージエンジンとして **Suffolk**（Rust製）を WASM（WebAssembly）経由で採用しています。
Suffolk は現在開発が活発に行われており、セグメンテーションルールや対応フォーマットの更新が頻繁に発生します。
本書は、Suffolk の更新から SheepWeave への反映、検証、トラブルシューティングまでの標準手順をまとめた運用マニュアルです。

---

## 1. 全体構造と依存関係フロー

Suffolk の WASM バイナリおよび JS バインディングが SheepWeave に組み込まれるまでの流れは以下の通りです。

```mermaid
flowchart TD
    subgraph Suffolk Repo ["Suffolk リポジトリ (crates/suffolk-wasm)"]
        RustSrc["Rust ソースコード\n(crates/suffolk-*)"]
        BuildScript["build-wasm.ps1 / wasm-pack"]
        PkgNode["pkg/node/\n・suffolk_wasm.js\n・suffolk_wasm_bg.wasm\n・suffolk_wasm.d.ts"]
        PkgWeb["pkg/web/\n(ブラウザ用)"]
        
        RustSrc -->|wasm-pack build| PkgNode
        RustSrc -->|wasm-pack build| PkgWeb
    end

    subgraph SheepWeave Submodule ["SheepWeave (modules/Suffolk)"]
        SubmodulePkg["modules/Suffolk/pkg/node/"]
    end

    subgraph SheepWeave Runtime ["SheepWeave 実行環境"]
        NodeModules["node_modules/suffolk-wasm/"]
        DistWasm["dist/suffolk_wasm_bg.wasm"]
        DistExt["dist/extension.js"]
    end

    PkgNode -->|git pull / コピー| SubmodulePkg
    SubmodulePkg -->|npm link または Copy-Item| NodeModules
    SubmodulePkg -->|webpack (CopyWebpackPlugin)| DistWasm
    NodeModules -->|webpack compile| DistExt
```

### 主要パス一覧
| 役割 | パス | 備考 |
| :--- | :--- | :--- |
| **Suffolk ソース** | `../Suffolk` または `modules/Suffolk` | Rust 実装本体 |
| **Suffolk WASM ビルド出力** | `../Suffolk/pkg/node/` | `wasm-pack --target nodejs` の出力先 |
| **SheepWeave サブモジュール** | `modules/Suffolk` | Git サブモジュール |
| **ローカル npm パッケージ** | `node_modules/suffolk-wasm/` | `package.json` の `file:modules/Suffolk/pkg/node` 参照先 |
| **拡張機能バンドル先** | `dist/suffolk_wasm_bg.wasm` | Webpack ビルド時に `dist/` に直接コピー |

---

## 2. 標準アップデート手順 (3ステップ)

Suffolk を更新する際、通常は以下の 3 ステップ（ビルド ➔ 反映 ➔ 検証）で完了します。

### ステップ 1: Suffolk リポジトリで WASM をビルドする

Suffolk リポジトリで変更を行った後、WASM（Node.js向けおよびWeb向け）をビルドします。

```powershell
# Suffolk リポジトリに移動してビルドスクリプトを実行
Push-Location "..\Suffolk"
powershell -ExecutionPolicy Bypass -File .\build-wasm.ps1
Pop-Location
```

> **手動で wasm-pack を実行する場合（Node.js用のみ）**:
> ```powershell
> cd ..\Suffolk
> wasm-pack build crates/suffolk-wasm --target nodejs --out-dir ../../pkg/node --release
> ```

---

### ステップ 2: SheepWeave への反映（サブモジュール更新 & ビルド）

Suffolk のコミットがリモートにプッシュされている場合はサブモジュールを更新し、生成された `pkg/node` を同期して Webpack を実行します。

#### パターン A: リモートの最新 Suffolk を取り込む場合 (推奨)
```powershell
# 1. サブモジュールをリモートの最新 main に更新
git submodule update --remote modules/Suffolk

# 2. 最新の WASM 生成物を modules/Suffolk および node_modules に同期
Copy-Item -Path "..\Suffolk\pkg\node\*" -Destination "modules\Suffolk\pkg\node\" -Recurse -Force
Copy-Item -Path "..\Suffolk\pkg\node\*" -Destination "node_modules\suffolk-wasm\" -Recurse -Force

# 3. SheepWeave のビルド (Webview + Webpack)
npm run compile
```

#### パターン B: ローカルで試作中の Suffolk を即時検証する場合
コミットやプッシュを行わずにローカルの最新ビルドをすぐ試したい場合：
```powershell
# Suffolk から直接 node_modules と modules/Suffolk にコピーして webpack
Copy-Item -Path "..\Suffolk\pkg\node\*" -Destination "modules\Suffolk\pkg\node\" -Recurse -Force
Copy-Item -Path "..\Suffolk\pkg\node\*" -Destination "node_modules\suffolk-wasm\" -Recurse -Force
npx webpack
```

---

### ステップ 3: 動作検証 (Smoke Test)

ビルド完了後、Node.js ワンライナーで最新機能が正常に動作するか確認します。

#### ① バージョンとモジュールロード確認
```powershell
node -e "const wasm = require('./modules/Suffolk/pkg/node/suffolk_wasm.js'); console.log('Suffolk Version:', wasm.suffolk_version());"
```

#### ② 連続約物（！？、？！、！！、？？）のセグメンテーション確認
```powershell
node -e "const wasm = require('./modules/Suffolk/pkg/node/suffolk_wasm.js'); console.log(wasm.suffolk_vscode_segment_text('本当ですか！？それはすごいですね？！信じられない！！何だって？？'));"
```
**期待される結果**:
```json
[ "本当ですか！？", "それはすごいですね？！", "信じられない！！", "何だって？？" ]
```
※ 各約物の前後で不当に分断されず、1文として保持されていること。

#### ③ タグ検証機能の確認
```powershell
node -e "const wasm = require('./modules/Suffolk/pkg/node/suffolk_wasm.js'); console.log(wasm.suffolk_vscode_validate_tags('Test {@0} string {@1}', 'テスト {@0} 文字列 {@1}'));"
```
**期待される結果**:
```json
{ "extra": [], "missing": [], "valid": true }
```

---

## 3. トラブルシューティング & 注意点

### Q1. `git submodule update` が `Permission denied` で失敗する
- **原因**: Windows のサンドボックス環境や権限分離により、`.git/modules` へのアクセスが遮断されることがあります。
- **対処法**:
  - 管理者権限または通常の PowerShell ターミナルから直接実行する。
  - AI エージェント等のサンドボックス実行時は `BypassSandbox: true` を指定する。

### Q2. Suffolk を更新したのに SheepWeave 側で挙動が変わらない
- **原因**: 以下のいずれかで古いキャッシュが参照されています。
  1. `node_modules/suffolk-wasm/` に古いファイルが残っている。
  2. `dist/suffolk_wasm_bg.wasm` が再ビルド（Webpack）されていない。
- **対処法**:
  ```powershell
  # 強制上書き同期と再コンパイル
  Copy-Item -Path "..\Suffolk\pkg\node\*" -Destination "node_modules\suffolk-wasm\" -Recurse -Force
  Copy-Item -Path "..\Suffolk\pkg\node\*" -Destination "modules\Suffolk\pkg\node\" -Recurse -Force
  npm run compile
  ```

### Q3. `suffolk_version()` のバージョン番号が上がらない
- **原因**: Suffolk 側の `crates/suffolk-wasm/Cargo.toml` またはルート `Cargo.toml` の `version = "x.y.z"` が更新されていない場合、`CARGO_PKG_VERSION` は旧バージョンのまま出力されます。
- **対処法**: Suffolk 側の `Cargo.toml` のバージョン表記を確認・更新して再ビルドしてください。

---

## 4. サブモジュールのコミットとプッシュ

SheepWeave 側でサブモジュールの参照コミットを確定してコミットする場合：

```powershell
# サブモジュールの変更（ポインタ更新）をステージング
git add modules/Suffolk

# コミット
git commit -m "chore: update Suffolk submodule to latest version"
```
