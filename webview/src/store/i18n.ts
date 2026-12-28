import { defineStore } from 'pinia';

export type validLocale = 'en' | 'ja' | 'zh';
export type validTab = 'common' | 'flowTab' | 'translateTab' | 'searchTab' | 'bypassTab' | 'toolsTab' | 'llmTab' | 'infoTab' | 'settingsTab';

interface tabStrings {
    [key: string]: Record<validLocale, string>;
}

export const useI18nStore = defineStore('i18n', {
    state: () => ({
        locale: 'ja' as validLocale,
        tabs: {
            common: {
                execute: { en: "EXECUTE", ja: "実行", zh: "执行" },
                cancel: { en: "CANCEL", ja: "キャンセル", zh: "取消" },
                save: { en: "SAVE", ja: "保存", zh: "保存" },
                clear: { en: "CLEAR", ja: "クリア", zh: "清除" },
                copy: { en: "COPY", ja: "コピー", zh: "复制" },
                loading: { en: "Processing...", ja: "処理中...", zh: "处理中..." },
                nodata: { en: "No Data", ja: "データがありません", zh: "暂无数据" },
            },
            flowTab: {
                title: { en: "Workflow", ja: "ワークフロー", zh: "流程" },
                typography: { en: "Project Workflow Processing", ja: "ワークフロー処理", zh: "流程流转" },
                btnText: { en: "EXECUTE", ja: "実行", zh: "执行" },
                initTitle: { en: 'INITIALIZE', ja: "初期化", zh: "初始化" },
                initDesc: { en: '🧵 Initialize Project, set some designated directories', ja: "🧵 プロジェクトの初期化とフォルダ構造生成", zh: "🧵 初始化项目，生成指定的目录结构" },
                openDesc: { en: "📂 Open the current directory in Explorer", ja: "📂 エクスプローラーで現在のフォルダを開く", zh: "📂 在资源管理器中打开当前目录" },
                initFromProjectJsonDesc: { en: "📄 Start project from project.json in this folder", ja: "📄 このフォルダにある project.json から開始", zh: "📄 从当前文件夹的 project.json 开始项目" },
                openWorkflowDesc: { en: "⚠️ Open advanced settings (workflow.ini)", ja: "⚠️ 上級設定（workflow.ini）", zh: "⚠️ 打开高级设置（workflow.ini）" },
                prepareTitle: { en: 'PREPARATION', ja: "準備", zh: "准备" },
                prepareDesc: { en: '📨 Prepare Project, copy data to working directory', ja: "📨 作業フォルダへコピー＆XLIFF変換", zh: "📨 准备项目，将数据复制到工作目录" },
                useFprmFilter: { en: "Use fprm filter", ja: "fprmフィルタを使用", zh: "使用 fprm 过滤器" },
                useFprmFilterTooltip: { en: "Extract using custom filters created with tools like Rainbow", ja: "Rainbow などで作成したカスタムフィルタを用いて抽出します", zh: "使用像 Rainbow 等工具创建的自定义过滤器进行提取" },
                btnStartPrepare: { en: "Start Preparation & Parse", ja: "準備と解析を開始", zh: "开始准备与解析" },
                engineHint: {
                    en: "💡 Extraction Engine: Suffolk (fast, pure Rust, no Java required) is used by default. To use Tikal, press Ctrl + , to open Settings and change (sheepWeave.filterEngine), or check 'Use fprm filter' above.",
                    ja: "💡 抽出エンジン: デフォルトで高速な Suffolk (Java不要) を使用します。Tikal を使用する場合は Ctrl + , で設定を開き (sheepWeave.filterEngine) を変更するか、上記の「fprmフィルタを使用」を指定してください。",
                    zh: "💡 提取引擎：默认使用高效的 Suffolk（无需 Java）。如需使用 Tikal，请按 Ctrl + , 打开设置并更改 (sheepWeave.filterEngine)，或启用上方的“使用 fprm 过滤器”。"
                },
                createDesc: { en: '🐑 Create project files', ja: "🐑 プロジェクトファイルの作成と解析", zh: "🐑 创建项目文件" },
                advanceWorkflowDesc: { en: "⏭️ Advance to next workflow step (Export & Shift to pre)", ja: "⏭️ 次のワークフローステップへ移行（現訳文エクスポート＆preへ移行）", zh: "⏭️ 进入下一个工作流步骤（导出当前译文并移至pre）" },
                advanceWorkflowConfirm: { en: "Are you sure you want to advance to the next workflow step?\n- Current target translations will be exported as Workflow-X.txt.\n- Target (tgt) will be shifted to previous (pre) and cleared.", ja: "次のワークフローステップに進みますか？\n・現在の訳文は Workflow-X.txt としてエクスポートされます\n・現在の訳文が pre（前工程訳）へ移行し、エディタの訳文欄（tgt）がクリアされます", zh: "确定要进入下一个工作流步骤吗？\n・当前译文将导出为 Workflow-X.txt\n・当前译文将移至 pre（前置译文），编辑器中的译文（tgt）将被清空" },
                advanceWorkflowBtn: { en: "Next Step", ja: "次のステップへ", zh: "下一步" },
                onWorkingTitle: { en: "On Working", ja: "作業中", zh: "进行中" },
                loadDesc: { en: "📟 load the existing data", ja: "📟 プロジェクトファイルを読み込み", zh: "📟 加载现有数据" },
                reanalyzeDesc: { en: "📈 Re-analyze project & sync TM/TB references", ja: "📈 参考資料(TM/TB)の再反映とプロジェクト再分析", zh: "📈 重新反映参考资料(TM/TB)并重新分析项目" },
                addFilesDesc: { en: "🧶 Add newly placed source files in Working/02_SOURCE to the project", ja: "🧶 原文ファイルの追加 (Working/02_SOURCE の新規ファイルを取り込み)", zh: "🧶 原文文件追加 (将 Working/02_SOURCE 中新增的文件导入项目)" },
                addOrSyncFilesDesc: { en: "➕ Add files or sync references", ja: "➕ ファイルの追加・参考資料の反映", zh: "➕ 添加文件或同步参考资料" },
                addOrSyncBtn: { en: "Add / Sync Files", ja: "ファイル追加・反映", zh: "添加/同步文件" },
                addSourceTitle: { en: "Add Source Files (SOURCE)", ja: "原文ファイルの追加", zh: "添加原文文件" },
                addSourceSub: { en: "Import new source files from Working/02_SOURCE", ja: "Working/02_SOURCE の新規ファイルを取り込み", zh: "从 Working/02_SOURCE 导入新增原文文件" },
                reanalyzeRefTitle: { en: "Re-analyze TM/TB References (REF)", ja: "参考資料(TM/TB)の再反映", zh: "重新反映参考资料(TM/TB)" },
                reanalyzeRefSub: { en: "Re-scan Working/01_REF and update match rates", ja: "Working/01_REF のTM/TBを再スキャンし一致率を更新", zh: "重新扫描 Working/01_REF 的TM/TB并更新匹配率" },
                addConcordanceRefTitle: { en: "Rebuild Concordance Index (REF)", ja: "コンコーダンスの再構築（01_REF）", zh: "重建语境检索索引 (REF)" },
                addConcordanceRefSub: { en: "Load TM/TB in Working/01_REF to Concordance (no project re-analysis)", ja: "Working/01_REF のTM/TBをコンコーダンスに反映（再分析は行いません）", zh: "将 Working/01_REF 中的TM/TB加载到语境检索（不重新分析项目）" },
                openBatchToolsDesc: { en: "⚡ Bulk apply Translation Memory (TM) & batch tools", ja: "⚡ TM（翻訳メモリ）の一括適用・一括処理", zh: "⚡ 批量应用翻译记忆（TM）与批处理" },
                openBatchToolsBtn: { en: "Open Tools > Batch ➔", ja: "ツール ＞ 一括処理を開く ➔", zh: "打开 工具 ＞ 批处理 ➔" },
                completeTitle: { en: 'COMPLETE', ja: "完了", zh: "完成" },
                exportPatchTitle: { en: "EXPORT PATCH", ja: "パッチ出力", zh: "导出补丁" },
                exportPatchDesc: { en: "📦 Export scoped translation units as a patch file (JSON)", ja: "📦 担当範囲の翻訳ユニットをパッチファイル（JSON）として出力", zh: "📦 将当前范围的翻译分句导出为补丁文件（JSON）" },
                exportPatchBtn: { en: "Export Scoped Patch", ja: "担当パッチを出力", zh: "导出当前补丁" },
                mergePatchTitle: { en: "MERGE PATCH", ja: "パッチマージ", zh: "合并补丁" },
                mergePatchDesc: { en: "🧩 Merge an external patch file into the master project", ja: "🧩 外部パッチファイル（JSON）をプロジェクト本体へマージ", zh: "🧩 将外部补丁文件（JSON）合并至项目主体" },
                mergePatchBtn: { en: "Select Patch & Merge", ja: "パッチを選択してマージ", zh: "选择补丁并合并" },
                completeDesc: { en: '🎉 Complete translation, and compile the translated file', ja: "🎉 翻訳完了", zh: "🎉 完成翻译，生成翻译完成的文件" },
                packageDesc: { en: '📦 Compile native files from translated XLIFF', ja: "📦 翻訳完了ファイルから元ファイルへ組み戻し", zh: "📦 从翻译完成的XLF生成本地文件（译文）" },
                archiveDesc: { en: '💼 Archive the current working folder', ja: "💼 アーカイブ化", zh: "💼 归档当前工作目录（Working）" },
                trialTitle: { en: 'TRIAL', ja: "体験", zh: "体验" },
                trialDesc: { en: '🔰 Generate a sample project from demo file', ja: "🔰 サンプルファイル（JSON）からサンプルプロジェクトを作成", zh: "🔰 从演示文件生成示例项目" },
                sampleLink: { en: 'Click here for sample files', ja: "サンプルファイルはこちら", zh: "示例文件请点击此处" },
                troubleshootTitle: {
                    en: "Troubleshooting & Alternative Extraction Methods",
                    ja: "うまく変換できないときは（代替手段）",
                    zh: "转换失败或异常时的备选方案"
                },
                troubleshootIntro: {
                    en: "If document extraction fails or layout issues occur with the default engine, you can use these alternative workflows:",
                    ja: "デフォルトの抽出でエラーが出たり、レイアウト崩れ・抽出漏れ等が発生した場合は、以下の代替ルートをお試しください：",
                    zh: "如果默认引擎提取失败或出现排版异常，可以尝试以下备选方案："
                },
                troubleshootOpt1Title: {
                    en: "① Use Suffolk Web Browser (WASM GUI)",
                    ja: "① ブラウザ版 Suffolk Web を使用する",
                    zh: "① 使用浏览器版 Suffolk Web"
                },
                troubleshootOpt1Desc: {
                    en: "Open the online GUI tool to convert Office files directly into project.json in your browser. Download and place project.json directly in your workspace folder to start.",
                    ja: "ブラウザ上で Office 文書を直接 project.json に変換してダウンロードできます。ダウンロードした project.json をワークスペース直下に置けばすぐに作業を開始できます。",
                    zh: "在浏览器中直接将 Office 文档转换为 project.json 并下载。将下载的 project.json 放置于工作区根目录下即可立刻开始。"
                },
                troubleshootOpt2Title: {
                    en: "② Extract using Okapi Tikal (CLI / fprm custom filters)",
                    ja: "② Okapi Tikal を使用する（fprmカスタムフィルタ等）",
                    zh: "② 使用 Okapi Tikal（fprm自定义过滤器等）"
                },
                troubleshootOpt2Desc: {
                    en: "Use Okapi Tikal (requires Java). You can force Tikal extraction once, switch the engine in Settings, or use custom .fprm filter definitions.",
                    ja: "Okapi Tikal（Java必要）を使用して抽出します。ここから今回のみTikalで強制実行できるほか、設定でのデフォルト切り替えやカスタム .fprm フィルタの指定も可能です。",
                    zh: "使用 Okapi Tikal（需 Java 环境）进行提取。可在此强制使用 Tikal 执行本次提取，或在设置中更改默认引擎，以及指定自定义 .fprm 过滤器。"
                },
                troubleshootOpt2Btn: {
                    en: "Force Extract with Tikal",
                    ja: "Tikal で強制抽出＆解析",
                    zh: "强制使用 Tikal 提取与解析"
                },
                troubleshootOpt2OpenSettings: {
                    en: "Open Engine Settings",
                    ja: "設定でエンジンを変更",
                    zh: "在设置中更改引擎"
                },
                troubleshootOpt3Title: {
                    en: "③ Import XLIFF created with Okapi Rainbow",
                    ja: "③ Okapi Framework (Rainbow) で作成した XLIFF を使用する",
                    zh: "③ 使用由 Okapi Rainbow 生成的 XLIFF"
                },
                troubleshootOpt3Desc: {
                    en: "If you have already created XLIFF (.xlf / .sdlxliff / etc.) using Okapi Rainbow or other CAT tools, place the XLIFF file in Working/02_SOURCE and start preparation. It will be imported directly without extraction.",
                    ja: "Okapi Rainbow などのデスクトップツールで事前に作成した XLIFF (.xlf / .sdlxliff 等) がある場合は、Working/02_SOURCE フォルダに配置して「準備と解析を開始」を実行してください。再抽出を行わず直接取り込まれます。",
                    zh: "如果您已使用 Okapi Rainbow 或其他 CAT 工具生成了 XLIFF（.xlf / .sdlxliff 等），请将其放置在 Working/02_SOURCE 文件夹中并运行“开始准备与解析”。系统将跳过提取直接导入。"
                },
                troubleshootOpt3OpenFolder: {
                    en: "Open Working/02_SOURCE Folder",
                    ja: "Working/02_SOURCE フォルダを開く",
                    zh: "打开 Working/02_SOURCE 文件夹"
                },
                suffolkWebTitle: {
                    en: "Suffolk Web App (WASM GUI)",
                    ja: "Suffolk Web アプリ (WASM版 GUI)",
                    zh: "Suffolk Web 应用（WASM 版 GUI）"
                },
                suffolkWebPrepareDesc: {
                    en: "Convert Office documents directly into project.json in your browser. Ideal for verifying WASM parsing, previewing complex layouts, and finding edge cases. Simply place the downloaded project.json in your workspace root to begin.",
                    ja: "ブラウザ上で Office 文書を直接 project.json に変換・ダウンロードできます。WASMの構文解析検証や複雑な文書のプレビュー、エッジケースの確認などにご活用ください。ダウンロードした project.json をワークスペース直下に置けばすぐに作業を開始できます。",
                    zh: "可以在浏览器中直接将 Office 文档转换为 project.json 并下载。适用于验证 WASM 解析行为、预览复杂文档和排查异常用例。只需将下载的 project.json 放置于工作区根目录即可立刻开始。"
                },
                suffolkWebInitDesc: {
                    en: "🌐 Generate project.json online with Suffolk Web (WASM):",
                    ja: "🌐 Web版 Suffolk (WASM) で文書から project.json を生成:",
                    zh: "🌐 使用 Suffolk Web (WASM) 在线生成 project.json："
                },
                suffolkWebCompleteDesc: {
                    en: "🌐 Verify merging / compile back to native files with Suffolk Web:",
                    ja: "🌐 Web版 Suffolk (WASM) で文書のマージ・組み戻しを検証:",
                    zh: "🌐 使用 Suffolk Web 验证文档合并与还原："
                },
            },
            translateTab: {
                title: { en: "Translate", ja: "翻訳", zh: "翻译" },
                titleCurrent: { en: 'CURRENT', ja: "現在", zh: "当前" },
                idRatio: { en: "ID / Ratio", ja: "ID / 類似度", zh: "ID / 匹配率" },
                source: { en: "Source", ja: "原文", zh: "原文" },
                target: { en: "Target", ja: "訳文", zh: "译文" },
                confirmed: { en: "Confirmed", ja: "確定済み", zh: "已确认" },
                draft: { en: "Draft", ja: "下書き", zh: "草稿" },
                unconfirmed: { en: "Unconfirmed", ja: "未確定", zh: "未确认" },
                memo: { en: "Memo", ja: "メモ", zh: "备注" },
                memoPlaceholder: { en: "Enter memo or remarks...", ja: "メモ・備考を入力...", zh: "输入备注信息..." },
                toggleSuffolkMetaTooltip: { en: "Toggle Suffolk Metadata (@sf)", ja: "Suffolk 復元メタ情報 (@sf) の表示切替", zh: "切换显示 Suffolk 还原元数据 (@sf)" },
                forbidden: { en: "Forbidden", ja: "禁止", zh: "禁用" },
                applyTmTooltip: { en: "Press Ctrl+Shift+{num} to apply this TM", ja: "Ctrl+Shift+{num} を押してこの訳文を適用", zh: "按 Ctrl+Shift+{num} 应用此译文" }
            },
            searchTab: {
                title: { en: "Search", ja: "検索", zh: "检索" },
                typography: { en: "Search & Filter", ja: "検索＆フィルタ", zh: "检索与筛选" },
                placeholder: { en: "Enter search keyword...", ja: "検索キーワードを入力...", zh: "输入检索关键词..." },
                modeSource: { en: "Source", ja: "原文", zh: "原文" },
                modeTarget: { en: "Target", ja: "訳文", zh: "译文" },
                modeConcordance: { en: "Concordance", ja: "コンコーダンス", zh: "语境" },
                modeFilter: { en: "Filter", ja: "フィルタ", zh: "筛选" },
                modeAll: { en: "All", ja: "全体", zh: "全部" },
                searchBtn: { en: "Search", ja: "検索", zh: "检索" },
                tooltipShortcut: { en: "Shortcut: Ctrl+K (Source) / Ctrl+Shift+K (Target)", ja: "ショートカット: Ctrl+K (原文) / Ctrl+Shift+K (訳文)", zh: "快捷键: Ctrl+K (原文) / Ctrl+Shift+K (译文)" },
                srcFilterPlaceholder: { en: "Source Filter", ja: "原文フィルタ", zh: "原文筛选" },
                tgtFilterPlaceholder: { en: "Target Filter", ja: "訳文フィルタ", zh: "译文筛选" },
                filterBtn: { en: "Filter", ja: "抽出", zh: "筛选" },
                applyBtn: { en: "Apply ({count})", ja: "適用 ({count})", zh: "应用 ({count})" },
                applyCurrentBtn: { en: "Apply Current ({count})", ja: "表示中を反映 ({count})", zh: "反映当前 ({count})" },
                applyAllBtn: { en: "Apply All ({count})", ja: "すべて反映 ({count})", zh: "反映全部 ({count})" },
                foundSegments: { en: "Found {count} segments", ja: "{count} 件のセグメントが見つかりました", zh: "找到 {count} 个分句" },
                resetBtn: { en: "Reset", ja: "リセット", zh: "重置" },
                readOnlyTm: { en: "(Read-only TM)", ja: "(読み取り専用 TM)", zh: "(只读 TM)" },
                enterTranslation: { en: "Enter translation...", ja: "訳文を入力...", zh: "输入译文..." },
                noUnitsMatch: { en: "No units match \"{keyword}\"", ja: "「{keyword}」に一致するセグメントはありません", zh: "没有匹配“{keyword}”的分句" },
                enterKeywordsPrompt: { en: "Enter keywords to filter and bulk-edit segments", ja: "キーワードを入力してセグメントを抽出・一括編集できます", zh: "输入关键词以筛选和批量編集分句" },
                confirmFilteredBtn: { en: "Confirm Filtered ({count})", ja: "一括確定 ({count})", zh: "批量确认 ({count})" },
                confirmFilteredConfirm: {
                    en: "Are you sure you want to confirm all {count} filtered segments?",
                    ja: "抽出された {count} 件のセグメントを一括確定しますか？",
                    zh: "确定要批量确认筛选出的 {count} 个分句吗？"
                }
            },
            bypassTab: {
                title: { en: "Sub-Editor", ja: "サブエディタ", zh: "副编辑器" },
                experimentalBadge: { en: "Experimental", ja: "実験的機能", zh: "实验性功能" },
                modeBypass: { en: "🔀 Bypass Translation (Diff)", ja: "🔀 バイパス翻訳 (Diff)", zh: "🔀 旁路翻译 (Diff)" },
                modeFree: { en: "📝 Free Editor", ja: "📝 フリーエディタ", zh: "📝 自由编辑器" },
                applyAllBtn: { en: "Apply All ({count})", ja: "一括反映 ({count})", zh: "批量反映 ({count})" },
                emptyPrompt: { en: "No segments loaded for sub-editing", ja: "編集対象のセグメントが読み込まれていません", zh: "未加载待编辑分句" }
            },
            llmTab: {
                title: { en: "AI / LLM Assistant", ja: "AI / LLM 連携", zh: "AI 助手" },
                partialTabTitle: { en: "Partial Processing", ja: "部分処理", zh: "局部处理" },
                batchTabTitle: { en: "Batch Processing", ja: "一括処理", zh: "批量处理" },
                pinnedTabTitle: { en: "Pinned PE Refs", ja: "ピン留め (PE)", zh: "固定 PE 参考" },
                pinnedCard: { en: "Pinned Segments for Advanced PE", ja: "Advanced PE 用ピン留め一覧", zh: "Advanced PE 固定分句列表" },
                pinnedHelp: { en: "Segments pinned here are automatically provided as high-priority reference examples during Advanced PE mode.", ja: "ここでピン留めされたセグメントは、Advanced PE モード実行時にAIへ最優先の修正手本（PE参照例）として提示されます。", zh: "此处固定的分句将在 Advanced PE 模式下作为最高优先级的修改示例提供给 AI。" },
                noPinnedSegments: { en: "No pinned segments. Pin segments from the Translate tab or editor to use them as Advanced PE references.", ja: "ピン留めされたセグメントはありません。翻訳タブやエディタでピンアイコンをクリックして登録できます。", zh: "暂无固定的分句。在翻译标签页或编辑器中点击固定图标即可添加。" },
                unpinBtn: { en: "Unpin", ja: "ピン解除", zh: "取消固定" },
                jumpToLine: { en: "Jump to Line", ja: "エディタで移動", zh: "在编辑器中跳转" },
                promptTabTitle: { en: "Prompt & Schema", ja: "プロンプトとスキーマ", zh: "提示词与 Schema" },
                bobbinTabTitle: { en: "Bobbin Config", ja: "Bobbin 設定", zh: "Bobbin 设置" },
                executionCard: { en: "Execution", ja: "実行", zh: "执行" },
                modeNormal: { en: "Normal", ja: "通常", zh: "普通" },
                modeAdvanced: { en: "Advanced (PE)", ja: "高度 (PE)", zh: "高级 (PE)" },
                cancelBatch: { en: "Cancel Batch", ja: "一括処理をキャンセル", zh: "取消批量" },
                runSelected: { en: "Run Selected Range", ja: "選択範囲を実行", zh: "运行选中范围" },
                batchRun: { en: "Run Full Document Batch", ja: "全文章の一括翻訳を実行", zh: "运行全文批量翻译" },
                batchRunRange: { en: "Run Batch (Lines {start} - {end})", ja: "指定範囲の一括翻訳を実行 (Line {start} - {end})", zh: "运行指定范围批量翻译 (Line {start} - {end})" },
                batchRunTooltip: { en: "Automatically process unconfirmed segments with AI (Auto-backup is saved before run)", ja: "未確定の行をAIで一括翻訳します（実行前に自動で直前バックアップが作成されます）", zh: "使用 AI 自动批量翻译未确认行（运行前自动创建备份）" },
                lineRangeLabel: { en: "Line Range", ja: "処理範囲 (行番号)", zh: "处理范围 (行号)" },
                lineRangeTooltip: { en: "Specify 1-indexed line numbers in VS Code. Leave blank to process from start / to end.", ja: "VS Codeの表示行番号（1始まり）で指定します。空欄の場合は先頭/末尾まで処理します。", zh: "指定 VS Code 中的显示行号（从1开始）。留空则处理至开头/末尾。" },
                lineRangeNote: { en: "※ Specify 1-indexed line numbers (Line 1 = idx 1)", ja: "※ VS Code上の行番号（1始まり、Line 1 = idx 1）で指定します", zh: "※ 请使用 VS Code 中的行号指定（从1开始，Line 1 = idx 1）" },
                resetRangeTooltip: { en: "Reset to full range", ja: "全範囲にリセット", zh: "重置为全范围" },
                rangeAlert: { en: "Selection too large. Keep under 4000 chars. (Current: {len} chars)", ja: "選択範囲が広すぎます。4000文字以下にしてください。（現在のサイズ: {len}文字）", zh: "选择范围过大。请保持在4000字以内。（当前大小: {len}字）" },
                selectedChunkCard: { en: "Selected Chunk Preview (JSONL)", ja: "選択範囲のプレビュー (JSONL)", zh: "选中块预览 (JSONL)" },
                noRangeSelected: { en: "No range selected. Select a range in .shwvt editor and press Ctrl+Q to load.", ja: "範囲が選択されていません。.shwvt エディタで選択し Ctrl+Q を押すと読み込まれます。", zh: "未选择范围。在 .shwvt 编辑器中选择并按 Ctrl+Q 加载。" },
                responseCard: { en: "Response & Results", ja: "AIからの応答・結果", zh: "AI响应与结果" },
                batchResponseCard: { en: "Batch Results", ja: "一括処理の結果", zh: "批量处理结果" },
                applyToProject: { en: "Apply to Project", ja: "プロジェクトへ適用", zh: "应用到项目" },
                applyPartialDirect: { en: "Apply to Selection", ja: "選択行へ直接適用", zh: "直接应用到选中行" },
                applyToPreLabel: { en: "Also reflect to pre (draft)", ja: "下訳 (pre) にも反映", zh: "同时反映至下译 (pre)" },
                callingLlmTip: { en: "Calling LLM via SheepBobbin...", ja: "SheepBobbin 経由で LLM を呼び出しています...", zh: "正在通过 SheepBobbin 调用 LLM..." },
                noResponseYet: { en: "No response yet. Run selected range to view results here.", ja: "応答はまだありません。選択範囲を実行すると結果が表示されます。", zh: "尚无响应。运行选中范围以在此查看结果。" },
                noBatchResponseYet: { en: "No batch response yet. Run batch process to view results here.", ja: "一括処理の応答はまだありません。一括翻訳を実行すると結果が表示されます。", zh: "尚无批量响应。运行批量翻译以在此查看结果。" },
                idxZeroNote: { en: "Note: Line numbers (idx) match the 1-indexed editor line numbers.", ja: "※ 行番号 (idx) は 1 始まりのため、エディタの行番号と一致します。", zh: "※ 行号 (idx) 从 1 开始，与编辑器的行号一致。" },
                outputKeysCard: { en: "Output Keys (JSONL Schema)", ja: "出力キー指定 (JSONL Schema)", zh: "输出键指定 (JSONL Schema)" },
                schemaIdxNote: { en: "Note: idx is always included.", ja: "※ idx は常に自動で含まれます。", zh: "注意：idx は常に自動で含まれます。", zh_CN: "注意：idx 总是包含在内。" },
                systemPromptCard: { en: "System Prompt", ja: "システムプロンプト", zh: "系统提示词" },
                useLocalPrompt: { en: "Use Local Prompt", ja: "ローカルプロンプトを使用", zh: "使用本地提示词" },
                useLocalPromptTooltip: { en: "Load system prompt from a local markdown file (applies to both Partial and Batch)", ja: "ローカルのマークダウンファイルからプロンプトを読み込みます（部分処理・一括処理の両方に適用）", zh: "从本地 Markdown 文件加载提示词（同时应用于局部和批量处理）" },
                chunkSizeLabel: { en: "Chunk Size (chars)", ja: "チャンクサイズ (文字数)", zh: "分块大小 (字符数)" },
                chunkSizeTooltip: { en: "Maximum character length per chunk for batch processing (Default: 3500)", ja: "一括処理で1回のリクエストに含める最大文字数（デフォルト: 3500）", zh: "批量处理时每个分块的最大字符长度（默认：3500）" },
                exportPrompt: { en: "Export prompt.md", ja: "prompt.md を書き出し", zh: "导出 prompt.md" },
                importPrompt: { en: "Import prompt.md", ja: "prompt.md を読み込み", zh: "导入 prompt.md" },
                resetPrompt: { en: "Reset", ja: "リセット", zh: "重置" },
                promptPlaceholder: { en: "Enter system prompt here...", ja: "システムプロンプトを入力してください...", zh: "在此输入系统提示词..." },
                bobbinConnectionCard: { en: "SheepBobbin Connection", ja: "SheepBobbin 接続設定", zh: "SheepBobbin 连接设置" },
                apiKeyLabel: { en: "API Key", ja: "API キー", zh: "API 密钥" },
                apiKeyPlaceholder: { en: "Enter SheepBobbin API Key", ja: "SheepBobbin API キーを入力してください", zh: "输入 SheepBobbin API 密钥" },
                autoReflectLabel: { en: "Reflect LLM output to refs.tm", ja: "refs.tm に LLM 結果を自動反映", zh: "自动将 LLM 结果反映至 refs.tm" },
                autoReflectHelp: { en: "Automatically record LLM translation output as TM candidates in refs.tm", ja: "LLM の出力結果を翻訳メモリ候補 (refs.tm) に自動登録します", zh: "自动将 LLM 翻译输出作为 TM 候选记录在 refs.tm 中" },
                chatCardTitle: { en: "AI Chat & Refinement", ja: "AIとの対話・追加指示", zh: "AI 对话与追加指令" },
                includeContextLabel: { en: "Include recent context (Source & Result)", ja: "直前の原文・訳文を文脈に含める", zh: "包含最近的原文与译文上下文" },
                quoteContextBtn: { en: "Quote Context", ja: "直前の結果を引用", zh: "引用上下文" },
                chatInputPlaceholder: { en: "Ask a question or provide refinement instructions... (e.g. Why did you translate idx 2 this way? / Change idx 3 tone to polite)", ja: "質問や追加指示を入力...（例: idx2の訳文の根拠は？ / idx3の口調を丁寧に修正して）", zh: "输入问题或追加指令...（例：idx2这样翻译的依据是？ / 将idx3语气修改为敬语）" },
                sendChatBtn: { en: "Send Question", ja: "質問を送信", zh: "发送提问" },
                chatResponseTitle: { en: "AI Answer / Explanation", ja: "AIからの回答・解説", zh: "AI 回答与解释" },
                copyChatResponseBtn: { en: "Copy Answer", ja: "回答をコピー", zh: "复制回答" },
                chatCopiedTip: { en: "Copied to clipboard!", ja: "クリップボードにコピーしました！", zh: "已复制到剪贴板！" },
                resetTabTitle: { en: "Reset LLM Results", ja: "LLM 結果のリセット", zh: "重置 LLM 结果" },
                resetCardTitle: { en: "Reset LLM Translation Memory", ja: "LLM 翻訳メモリの一括削除", zh: "批量删除 LLM 翻译记忆" },
                resetDescription: { en: "Bulk remove all LLM-originated translation memory entries (file: 'LLM') from project segments.", ja: "プロジェクト内の各文に保持されている LLM 起源の翻訳メモリ候補 (file: 'LLM') を一括で削除します。", zh: "批量删除项目分句中保留的所有源自 LLM 的翻译记忆候选（file: 'LLM'）。" },
                resetBtn: { en: "Clear LLM TMs", ja: "LLM 翻訳メモリを一括削除", zh: "一括删除 LLM 翻译记忆" },
                resetConfirmTitle: { en: "Are you sure you want to delete all LLM translation memories?", ja: "本当に LLM 翻訳メモリを一括削除しますか？", zh: "确定要批量删除所有 LLM 翻译记忆吗？" },
                agentRulesCardTitle: { en: "AI Agent Skills & Rules", ja: "AI エージェント用スキル・ルール配置", zh: "AI 智能体技能与规则配置" },
                agentRulesDescription: { en: "Deploy or update AI assistant rule files (SHEEPWEAVE_RULES.md, .cursorrules, etc.) in the project root, useful when starting from project.json.", ja: "project.json から開始した場合などに、AI エージェント用ルール（SHEEPWEAVE_RULES.md、.cursorrules 等）をプロジェクトルートへ配置・更新します。", zh: "在从 project.json 启动项目等情况下，将 AI 助手规则文件（SHEEPWEAVE_RULES.md、.cursorrules 等）部署或更新至项目根目录。" },
                setupAgentRulesBtn: { en: "Deploy AI Agent Rules", ja: "LLM用スキルを配置", zh: "部署 LLM 技能规则" }
            },
            infoTab: {
                title: { en: "Project Info", ja: "プロジェクト情報", zh: "项目信息" },
                infoSubtab: { en: "Information", ja: "基本情報", zh: "基本信息" },
                statsSubtab: { en: "Statistics", ja: "統計情報", zh: "统计信息" },
                exportSubtab: { en: "Export & Backup", ja: "出力・バックアップ", zh: "导出与备份" },
                shuttleSubtab: { en: "Shuttle Tools", ja: "Shuttle ツール", zh: "Shuttle 工具" },
                debugSubtab: { en: "Debug", ja: "デバッグ", zh: "调试" },
                aboutCard: { en: "About SheepWeave", ja: "SheepWeave について", zh: "关于 SheepWeave" },
                version: { en: "Version", ja: "バージョン", zh: "版本" },
                developer: { en: "Developer", ja: "開発元", zh: "开发者" },
                developerValue: { en: "開発：合同会社ランベージ＆ひつじの翻訳室", ja: "開発：合同会社ランベージ＆ひつじの翻訳室", zh: "开发：合同会社ランベージ＆ひつじの翻訳室" },
                metaCard: { en: "Project Metadata", ja: "プロジェクト メタデータ", zh: "项目元数据" },
                projectName: { en: "Project Name", ja: "プロジェクト名", zh: "项目名称" },
                sourceLang: { en: "Source Language", ja: "原言語", zh: "源语言" },
                targetLang: { en: "Target Language", ja: "標的言語", zh: "目标语言" },
                sourceFilesCard: { en: "Source Files", ja: "原文ファイル一覧", zh: "源文件列表" },
                tmFilesCard: { en: "TM Files", ja: "TMファイル一覧", zh: "TM文件列表" },
                tbFilesCard: { en: "TB Files", ja: "TBファイル一覧", zh: "TB文件列表" },
                concordanceFilesCard: { en: "Concordance Target Files", ja: "コンコーダンス対象ファイル", zh: "语境检索对象文件" },
                noConcordanceFiles: { en: "No concordance files indexed yet. (Place files in Working/01_REF and click 'Rebuild Concordance Index')", ja: "コンコーダンス対象ファイルはまだ読み込まれていません（Working/01_REF にファイルを配置し、「ファイル追加・反映 ＞ コンコーダンスの再構築」を実行してください）", zh: "尚未加载语境检索对象文件。（请将文件放入 Working/01_REF 并点击“重建语境检索索引”）" },
                copyStoreBtn: { en: "Copy Store State", ja: "ストア状態をコピー", zh: "复制 Store 状态" },
                backupCard: { en: "Project Backup & Restore", ja: "プロジェクトのバックアップと復元", zh: "项目备份与还原" },
                backupHelp: { en: "Snapshots of Target.txt, Source.txt, and project.json are saved into Working/04_SHWV/Backup/.", ja: "Working/04_SHWV/Backup/ フォルダ内に Target.txt と project.json をペアで安全に保存・復元します。", zh: "将 Target.txt、Source.txt 和 project.json 作为快照保存至 Working/04_SHWV/Backup/ 中。" },
                createBackupBtn: { en: "Create Backup Now", ja: "今すぐバックアップを作成", zh: "立即创建备份" },
                openBackupFolderBtn: { en: "Open Backup Folder", ja: "バックアップフォルダを開く", zh: "打开备份文件夹" },
                backupListTitle: { en: "Backup History", ja: "バックアップ履歴", zh: "备份历史记录" },
                noBackups: { en: "No backups created yet.", ja: "バックアップはまだありません。", zh: "暂无备份。" },
                colBackupName: { en: "Backup Name / Timestamp", ja: "バックアップ名 / 作成日時", zh: "备份名称 / 时间戳" },
                colBackupContents: { en: "Contents", ja: "含まれるファイル", zh: "包含文件" },
                colAction: { en: "Action", ja: "操作", zh: "操作" },
                restoreBtn: { en: "Restore", ja: "復元", zh: "还原" },
                restoreConfirmTitle: { en: "Restore this backup?", ja: "このバックアップから復元しますか？", zh: "确定从此备份还原吗？" },
                restoreConfirmContent: { en: "Current Target.shwvt and project.json will be overwritten with this snapshot.", ja: "現在の Target.shwvt と project.json がこのスナップショットの内容で上書きされます。", zh: "当前的 Target.shwvt 和 project.json 将被此快照的内容覆盖。" },
                backupCreatedSuccess: { en: "Backup created successfully!", ja: "バックアップを作成しました！", zh: "备份创建成功！" },
                backupRestoredSuccess: { en: "Project restored successfully from backup!", ja: "バックアップからプロジェクトを復元しました！", zh: "项目已成功从备份还原！" },
                statsRangeLabel: { en: "Line Range (1-based)", ja: "集計範囲 (行番号)", zh: "统计范围 (行号)" },
                resetStatsRangeTooltip: { en: "Reset to full range", ja: "全範囲にリセット", zh: "重置为全范围" },
                statsAppliedAll: { en: "Scope: All (Line {start} - {end})", ja: "集計対象: 全範囲 (Line {start} - {end})", zh: "统计范围: 全文 (Line {start} - {end})" },
                statsAppliedRange: { en: "Scope: Line {start} - {end}", ja: "集計対象: Line {start} - {end}", zh: "统计范围: Line {start} - {end}" }
            },
            toolsTab: {
                title: { en: "Tools", ja: "ツール", zh: "工具" },
                diffSubtab: { en: "Diff", ja: "差分", zh: "差异" },
                reviewSubtab: { en: "Review", ja: "レビュー", zh: "审校" },
                exportReviewHtmlCard: { en: "Review HTML Export", ja: "レビュー用HTML出力", zh: "审校 HTML 导出" },
                exportReviewHtmlHelp: { en: "Export a standalone HTML reader (Review_Terms.html) with registered terms highlighted and paragraph restructuring. Ideal for proofreading and reading flow review.", ja: "登録用語がハイライトされ段落が再構成された静的HTML (Review_Terms.html) を出力します。ブラウザで安全に全件レビューや印刷が可能です。", zh: "导出带有术语高亮和段落重构的独立静态 HTML (Review_Terms.html)。便于在浏览器中进行全文审校与打印。" },
                exportReviewHtmlBtn: { en: "Export Review HTML", ja: "レビュー用HTMLを出力", zh: "导出审校 HTML" },
                qaSubtab: { en: "QA", ja: "QA", zh: "QA" },
                qaTitle: { en: "Quality Assurance (QA)", ja: "QA (品質チェック)", zh: "质量保证 (QA)" },
                qaHelp: { en: "Run automated quality checks across all segments (Numbers, Tags, Terminology, Consistency, Unmodified PE).", ja: "全セグメントの品質チェック（数字、タグ、用語集、整合性、PE修正漏れ）を一括実行します。", zh: "批量运行全部分句的质量检查（数字、标签、术语、一致性、未修改PE）。" },
                qaRunBtn: { en: "Run QA Check", ja: "QAチェック実行", zh: "运行 QA 检查" },
                qaExportReportBtn: { en: "Export QA Report", ja: "QAレポート出力", zh: "导出 QA 报告" },
                qaExportReportCsvBtn: { en: "QA Report (CSV)", ja: "QAレポート (CSV)", zh: "QA 报告 (CSV)" },
                qaExportReportJsonBtn: { en: "QA Report (JSON)", ja: "QAレポート (JSON)", zh: "QA 报告 (JSON)" },
                qaCheckNumbers: { en: "Number Mismatch", ja: "数字不一致", zh: "数字不一致" },
                qaCheckTags: { en: "Tags / Placeholders", ja: "タグ / プレースホルダー", zh: "标签 / 占位符" },
                qaCheckTerms: { en: "Termbase Compliance & Forbidden Terms", ja: "用語集 (TB) 含有 / 禁止用語", zh: "术语表 (TB) 包含 / 禁用术语" },
                qaChipForbidden: { en: "Forbidden", ja: "禁止用語", zh: "禁用术语" },
                qaChipTerm: { en: "Terms", ja: "用語", zh: "术语" },
                qaCheckConsistency: { en: "Consistency (100% Matches)", ja: "整合性 (100%一致行)", zh: "一致性 (100%匹配行)" },
                qaCheckUnmodifiedPe: { en: "Unmodified PE Leakage", ja: "PE修正漏れ (未編集の下訳)", zh: "PE遗漏 (未修改的草稿)" },
                qaPassTitle: { en: "All Checks Passed!", ja: "すべてチェックをクリアしました！", zh: "全部检查通过！" },
                qaPassDesc: { en: "No issues detected for numbers, tags, terminology, consistency, or PE leakage.", ja: "数字、タグ、用語集、100%一致行の整合性、PE修正漏れに問題は見つかりませんでした。", zh: "未发现数字、标签、术语、一致性或PE遗漏等问题。" },
                qaEmptyPrompt: { en: "Click 'Run QA Check' to inspect all segments for potential issues.", ja: "「QAチェック実行」ボタンをクリックすると、全セグメントの検証結果がここに表示されます。", zh: "点击“运行 QA 检查”按钮即可在此查看所有分句的验证结果。" },
                qaTotalIssues: { en: "Total Issues: {count}", ja: "検出件数: {count} 件", zh: "检测问题：{count} 项" },
                qaJumpToLine: { en: "Jump to Line", ja: "この行を表示", zh: "跳转至该行" },
                subeditorSubtab: { en: "Sub-editor", ja: "サブエディタ", zh: "副编辑器" },
                scopeSubtab: { en: "Scope Dispatch", ja: "スコープ分担", zh: "范围分工" },
                scopeTitle: { en: "Virtual Scope Dispatch (Worker Package Generation)", ja: "仮想スコープ分担（担当者パッケージ出力）", zh: "虚拟范围分工（项目分发包生成）" },
                scopeHelp: { en: "Divide the master project into multiple worker packages (Working/99_MANAGE/<name>/) with scoped workflows without breaking global project.json structure.", ja: "本体 project.json の構造を壊すことなく、担当者ごとにスコープ（行範囲やファイル）を割り当てた配布用パッケージ（Working/99_MANAGE/<担当者名>/）を一括出力します。", zh: "在不破坏项目主体 project.json 结构的前提下，为每位译者生成分配了工作范围的分发包（Working/99_MANAGE/<译者名>/）。" },
                scopeAddBtn: { en: "Add Worker", ja: "担当者を追加", zh: "添加译者" },
                scopeSplitEvenBtn: { en: "Split Evenly ({n} parts)", ja: "{n}人で均等分割", zh: "{n}人均分" },
                scopeSplitByFileBtn: { en: "Split by File", ja: "ファイルごとに分割", zh: "按文件分割" },
                scopeGenerateBtn: { en: "Generate Packages (Working/99_MANAGE)", ja: "担当者パッケージを出力", zh: "生成分工包 (Working/99_MANAGE)" },
                scopeColName: { en: "Worker Name", ja: "担当者名", zh: "译者名称" },
                scopeColRole: { en: "Role", ja: "ロール", zh: "角色" },
                scopeColType: { en: "Type", ja: "種別", zh: "类型" },
                scopeColTarget: { en: "Scope (Range / Files)", ja: "担当範囲 (行範囲 / ファイル)", zh: "分工范围 (行范围 / 文件)" },
                scopeTypeRange: { en: "Range (Line / idx)", ja: "行範囲 (range)", zh: "行范围 (range)" },
                scopeTypeFiles: { en: "Files", ja: "ファイル指定 (files)", zh: "文件指定 (files)" },
                mergeSubtab: { en: "Merge", ja: "マージ", zh: "合并" },
                mergeTitle: { en: "Virtual Merge (Patch Integration)", ja: "仮想マージ（成果物パッチ統合）", zh: "虚拟合并（成果物补丁集成）" },
                mergeHelp: { en: "Safely merge partial/scoped translation results from external translators or subprocesses into the master project.json based on unit idx.", ja: "他の作業者や外部から受け取った担当範囲のパッチファイル（JSON）を、idx に基づいて本体 project.json へ安全かつ高速にマージします。", zh: "根据分句 idx 将来自其他译者或外部流程的局部补丁文件（JSON）安全高效地合并至项目主体 project.json。" },
                mergeSelectBtn: { en: "Select Patch File (.json)", ja: "パッチファイルを選択 (.json)", zh: "选择补丁文件 (.json)" },
                mergeDropPrompt: { en: "Drag & drop a patch JSON file here, or click above to select.", ja: "ここにパッチファイル (JSON) をドラッグ＆ドロップ、または上のボタンから選択してください", zh: "将补丁 JSON 文件拖拽至此处，或点击上方按钮进行选择。" },
                mergePreviewTitle: { en: "Patch Preview ({count} units)", ja: "パッチプレビュー ({count} 件)", zh: "补丁预览 ({count} 个分句)" },
                mergeExecuteBtn: { en: "Execute Merge", ja: "マージを実行", zh: "执行合并" },
                mergeClearBtn: { en: "Clear", ja: "クリア", zh: "清除" },
                underConstruction: { en: "Under Construction", ja: "作成中", zh: "建设中" },
                autoReplaceSubtab: { en: "Auto Replace", ja: "自動置換", zh: "自动替换" },
                autoReplaceCard: { en: "Auto Replacement (Log-based)", ja: "自動置換 (ログ適用)", zh: "自动替换（基于日志）" },
                autoReplaceHelp: {
                    en: "Applies the auto_replace_log.jsonl to the current target translations (tgt) sequentially.",
                    ja: "Working/01_REF/auto_replace_log.jsonl に記録された置換ルールを現在の翻訳対象（tgt）へ一括適用します。",
                    zh: "将 Working/01_REF/auto_replace_log.jsonl 中记录的替换规则按顺序批量应用于当前译文（tgt）。"
                },
                autoReplaceBtn: { en: "Apply Auto Replace Log", ja: "自動置換ログを適用", zh: "应用自动替换日志" },
                termsSubtab: { en: "Terms", ja: "用語管理", zh: "术语管理" },
                gitSubtab: { en: "Git History", ja: "Git管理", zh: "Git管理" },
                gitTitle: { en: "Working JSONL Export & Git Snapshot", ja: "作業中 JSONL 出力 ＆ Git スナップショット管理", zh: "作业中 JSONL 导出与 Git 快照管理" },
                gitHelp: {
                    en: "Export project.json units (idx, src, tgt, pre, note, memo) to Working/99_MANAGE/working.jsonl and record translation revision intent via an isolated Git repository (99_MANAGE/.git).",
                    ja: "project.json の units（idx, src, tgt, pre, note, memo）を Working/99_MANAGE/working.jsonl に出力し、閉じた Git リポジトリ（99_MANAGE/.git）で修正意図と差分履歴を記録します。",
                    zh: "将 project.json 的 units（idx, src, tgt, pre, note, memo）导出至 Working/99_MANAGE/working.jsonl，并通过独立的 Git 仓库（99_MANAGE/.git）记录修改意图与差异历史。"
                },
                gitStageDiffBtn: { en: "1. Export JSONL & Show Git Diff", ja: "1. JSONL出力 ＆ Git差分を表示 (git add / diff)", zh: "1. 导出 JSONL 并查看 Git 差异" },
                gitExportOnlyBtn: { en: "Export working.jsonl Only", ja: "working.jsonl のみ出力", zh: "仅导出 working.jsonl" },
                gitCommitBtn: { en: "Commit", ja: "Commit 実行", zh: "执行 Commit" },
                batchSubtab: { en: "Batch", ja: "一括処理", zh: "批处理" },
                bulkTmTitle: { en: "Bulk Apply Translation Memory (TM)", ja: "TM（翻訳メモリ）の一括適用", zh: "批量应用翻译记忆（TM）" },
                bulkTmHelp: {
                    en: "Saves and temporarily closes Target.shwvt, pastes the top matching TM candidate (above threshold, excluding LLM entries) into pre, and regenerates Target.shwvt (creates an automatic backup beforehand).",
                    ja: "開いている Target.shwvt を保存して一旦閉じ、各セグメントの ref.tms（LLM候補を除く）から閾値以上の最上位TM訳文を下訳（pre）へ一括ペーストした上で Target.shwvt を再生成します（実行直前に自動バックアップが作成されます）。",
                    zh: "保存并暂时关闭 Target.shwvt，从各分句的 ref.tms（排除 LLM 候选）中将高于阈值的最佳 TM 译文批量填入下译（pre），并重新生成 Target.shwvt（执行前自动创建备份）。"
                },
                bulkTmThresholdLabel: { en: "Similarity Threshold", ja: "適用する類似度の閾値", zh: "应用的相似度阈值" },
                bulkTmProtectLabel: { en: "Protect existing translations & confirmed lines (apply to untouched lines only)", ja: "既存の訳文・確定行を保護する（未着手の行のみに適用）", zh: "保护现有译文与已确认行（仅应用于未着手行）" },
                bulkTmAutoConfirm100Label: { en: "Auto-confirm 100% matched segments (advance workflow status)", ja: "100% 一致のセグメントはステータスを進めて確定状態にする", zh: "自动确认 100% 匹配的分句（推进确认状态）" },
                bulkTmRunBtn: { en: "Bulk Apply TM & Regenerate Target.shwvt", ja: "TMを一括適用して Target.shwvt を再生成", zh: "批量应用 TM 并重新生成 Target.shwvt" }
            },
            settingsTab: {
                title: { en: "Settings", ja: "設定", zh: "设置" },
                editorSubtab: { en: "Panel Display", ja: "パネル表示", zh: "面板显示" },
                autocompleteSubtab: { en: "Auto-Completion", ja: "自動補完", zh: "自动补全" },
                aboutSubtab: { en: "About", ja: "このソフトについて", zh: "关于本软件" },
                versionLogsCard: { en: "Version Logs", ja: "バージョン履歴", zh: "版本日志" },
                noVersionLogs: { en: "No version logs available.", ja: "バージョン履歴がありません。", zh: "暂无版本日志。" },
                editorHelp: {
                    en: "Customize your experience in SheepWeave Panel.",
                    ja: "SheepWeave パネルの表示をカスタマイズします。",
                    zh: "自定义 SheepWeave 面板的显示。"
                },
                displayCard: { en: "Translation Display", ja: "翻訳関連表示", zh: "翻译相关显示" },
                fontSize: { en: "Font Size", ja: "フォントサイズ", zh: "字体大小" },
                fontSizeTooltip: { en: "Adjust font size in Translate tab", ja: "翻訳タブの表示文字サイズを調整します", zh: "调整翻译标签页的字号" },
                termLineRange: { en: "Term Highlight Range (Lines)", ja: "用語ハイライト範囲（前後行数）", zh: "术语高亮范围（前后行数）" },
                termLineRangeTooltip: { en: "Number of lines before and after active line to highlight terms (0: current line only)", ja: "カーソル行を中心としたハイライト対象の行範囲（0: 現在行のみ、2: 前後2行）", zh: "以光标行为中心的术语高亮范围（0: 仅当前行、2: 前后2行）" },
                termColor: { en: "Term Highlight Color", ja: "用語ハイライトの文字色", zh: "术语高亮颜色" },
                termColorTooltip: { en: "Font color used for highlighting registered terms", ja: "登録用語のハイライト表示に使用する文字色", zh: "注册术语高亮显示的字体颜色" },
                showSuffolkMeta: { en: "Show Suffolk Metadata (@sf)", ja: "Suffolk 復元メタ情報 (@sf) の表示", zh: "显示 Suffolk 还原元信息 (@sf)" },
                showSuffolkMetaTooltip: { en: "Show or hide restoration metadata generated by Suffolk (@sf[...]) in the Translate Tab", ja: "翻訳タブで Suffolk が付与した復元メタ情報（@sf[...]）を表示するかどうかを切り替えます", zh: "切换在翻译标签页中是否显示 Suffolk 生成的还原元信息 (@sf[...])" },
                language: { en: "Language", ja: "言語", zh: "语言" },
                languageTooltip: { en: "Switch UI language (Japanese / English / Chinese)", ja: "パネルの表示言語を切り替えます", zh: "切换面板语言" },
                phrasesCard: { en: "IntelliSense Phrases (phrase.json)", ja: "補完用フレーズ (phrase.json)", zh: "补全短语 (phrase.json)" },
                savePhrasesBtn: { en: "Save to phrase.json", ja: "phrase.json に保存", zh: "保存到 phrase.json" },
                phrasesHelp: { en: "Define shortcuts to quickly insert common phrases in the editor.", ja: "エディタでよく使うフレーズをすばやく入力するためのショートカットを定義します。", zh: "定义快捷方式以在编辑器中快速插入常用短语。" },
                colInput: { en: "Input (Shortcut)", ja: "入力 (ショートカット)", zh: "输入 (快捷键)" },
                colPhrase: { en: "Phrase (Expansion)", ja: "展開フレーズ", zh: "展开短语" },
                colAction: { en: "Action", ja: "操作", zh: "操作" },
                addPhraseBtn: { en: "Add New Phrase", ja: "新規フレーズを追加", zh: "添加新短语" },
                samplesCard: { en: "Sample Resources", ja: "サンプルデータ", zh: "示例资源" },
                recommendedEditorCard: { en: "Recommended Editor Settings", ja: "おすすめエディタ設定", zh: "推荐编辑器设置" },
                recommendedEditorHelp: {
                    en: "Applies recommended editor settings for translation (fontSize: 18, lineHeight: 2, minimap: disabled) to workspace .vscode/settings.json.",
                    ja: "翻訳作業に適したエディタ設定（文字サイズ: 18px、行間: 2、ミニマップ非表示）を .vscode/settings.json に適用します。",
                    zh: "将适合翻译的推荐编辑器设置（字号: 18px，行高: 2，关闭迷你地图）应用到工作区 .vscode/settings.json。"
                },
                applyRecommendedEditorBtn: { en: "Apply Recommended Editor Settings", ja: "おすすめエディタ設定を使用する", zh: "使用推荐编辑器设置" },
                recommendedSettingsApplied: { en: "Recommended editor settings applied successfully to .vscode/settings.json.", ja: "おすすめエディタ設定を .vscode/settings.json に適用しました。", zh: "已成功将推荐编辑器设置应用到 .vscode/settings.json。" },
                samplesHelp: { en: "Download official sample filter definitions (.fprm) and prompts (.md) into your project (filters/ and prompts/). Existing files will not be overwritten.", ja: "公式のフィルター定義 (.fprm) およびサンプルプロンプト (.md) をダウンロードしてプロジェクト（filters / prompts）に配置します。（既存ファイルはスキップされます）", zh: "下载官方示例过滤器定义 (.fprm) 与提示词 (.md) 至项目中（filters 与 prompts 目录）。（不会覆盖已有文件）" },
                fetchSamplesBtn: { en: "Download Sample Prompts & Filters", ja: "サンプルプロンプトとフィルターを取得", zh: "获取示例提示词与过滤器" },
                fetchSamplesSuccess: { en: "Sample prompts and filters downloaded successfully!", ja: "サンプルプロンプトとフィルターを取得しました！", zh: "已成功获取示例提示词与过滤器！" }
            }
        }
    }),
    getters: {
        getText: (state) => {
            return (tab: validTab, key: string, params?: Record<string, string | number>): string => {
                const tabData = state.tabs[tab] as Record<string, Record<validLocale, string>> | undefined;
                if (!tabData || !tabData[key]) return '';
                let text = tabData[key][state.locale as validLocale] || '';
                if (params) {
                    Object.keys(params).forEach(k => {
                        text = text.replace(`{${k}}`, String(params[k]));
                    });
                }
                return text;
            };
        }
    },
    actions: {
        setLocale(locale: validLocale) {
            this.locale = locale;
        }
    }
});