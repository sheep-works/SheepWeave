<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick } from 'vue';
import { getVsCodeApi } from './vscode';
import { useShWvStore } from './store/shwv';
import { useI18nStore } from './store/i18n';
import FlowTab from './tabs/FlowTab.vue';
import TranslateTab from './tabs/TranslateTab.vue';
import DebugTab from './tabs/DebugTab.vue';
import SettingsTab from './tabs/SettingsTab.vue';
import SearchTab from './tabs/SearchTab.vue';
import BypassTab from './tabs/BypassTab.vue';
import InfoTab from './tabs/InfoTab.vue';
import LlmTab from './tabs/LlmTab.vue';
import ToolsTab from './tabs/ToolsTab.vue';
import { storeToRefs } from 'pinia';


const i18nStore = useI18nStore();
const { locale } = storeToRefs(i18nStore);
const activeTab = ref('flow');
const searchSubMode = ref<'concordance' | 'filter'>('concordance');
const shwvStore = useShWvStore();
const loading = ref(false);

// VS CodeのAPI (バックエンドとの通信用オブジェクト) は vscode.ts にて一元管理しています。
// 各コンポーネントから直接 acquireVsCodeApi() を呼ぶとエラー（複数回呼び出し不可）になるため、
// 常に getVsCodeApi() を利用してください。
const vscode = getVsCodeApi();

// function setTab(tab: string) {
//     activeTab.value = tab;
// }

// vscode.postMessage() で送信されたメッセージは、
// 拡張機能側の src/commands/openSheepWeavePanel.ts 内で定義されている
// \`panel.webview.onDidReceiveMessage(message => { ... })\` メソッドにて受信・処理される。
// 引数の \`command\` は、message.type として送られ、
// 'init', 'prepare', 'start', 'finish' などの文字列を受け取る。
const config = ref({
    projectName: 'SheepWeaveProject',
    sourceLang: 'en-US',
    targetLang: 'ja-JP',
    fontSize: 14,
    bobbinApiKey: '',
    autoReflectLlmToTm: true,
    termDecorationColor: '#e5c07b',
    termDecorationLineRange: 2,
    showSuffolkMeta: true,
    versionLogs: ''
});

function handleCommand(command: string, payload?: any) {
    if (command === 'navigate-tools-subtab') {
        shwvStore.setToolsSubTab(payload?.subTab || 'batch');
        activeTab.value = 'tools';
        return;
    }
    if (vscode) {
        // DataCloneError回避のためペイロードのProxyを確実に除去
        const rawPayload = payload ? JSON.parse(JSON.stringify(payload)) : undefined;
        vscode.postMessage({ type: command, command, payload: rawPayload });
    } else {
        console.log(`Mock: ${command} command sent:`, payload);
    }
}

function updateConfig(newConfig: any) {
    console.log('[Webview updateConfig]', newConfig);
    if (newConfig.fontSize !== undefined) {
        config.value.fontSize = newConfig.fontSize;
    }
    if (newConfig.bobbinApiKey !== undefined) {
        config.value.bobbinApiKey = newConfig.bobbinApiKey;
    }
    if (newConfig.autoReflectLlmToTm !== undefined) {
        config.value.autoReflectLlmToTm = newConfig.autoReflectLlmToTm;
    }
    if (newConfig.termDecorationColor !== undefined) {
        config.value.termDecorationColor = newConfig.termDecorationColor;
    }
    if (newConfig.termDecorationLineRange !== undefined) {
        config.value.termDecorationLineRange = newConfig.termDecorationLineRange;
    }
    if (newConfig.showSuffolkMeta !== undefined) {
        config.value.showSuffolkMeta = newConfig.showSuffolkMeta;
    }
    if (vscode) {
        vscode.postMessage({ type: 'update-config', payload: newConfig });
    }
}

onMounted(() => {
    document.body.setAttribute('arco-theme', 'dark')
    
    // パネル側でのタブ切り替えショートカット (Alt+1 ~ 8)
    window.addEventListener('keydown', (e) => {
        if (e.altKey && !e.ctrlKey && !e.shiftKey) {
            switch(e.key) {
                case '1': activeTab.value = 'flow'; break;
                case '2': activeTab.value = 'translate'; break;
                case '3': activeTab.value = 'search'; break;
                case '4': activeTab.value = 'bypass'; break;
                case '5': activeTab.value = 'tools'; break;
                case '6': activeTab.value = 'llm'; break;
                case '7': activeTab.value = 'information'; break;
                case '8': activeTab.value = 'settings'; break;
            }
        }

        // Webview上でのコンコーダンス検索ショートカット (Ctrl+K / Cmd+K)
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
            const selectedText = window.getSelection()?.toString().trim();
            if (selectedText) {
                e.preventDefault();
                // Ctrl+Shift+K を Target 検索とする
                const mode = e.shiftKey ? 'target' : 'source';
                activeTab.value = 'search';
                searchSubMode.value = 'concordance';
                handleCommand('manual-concordance', { query: selectedText, mode });
            }
        }
    });

    window.addEventListener('message', event => {
        const message = event.data;
        switch (message.type) {
            case 'INIT':
                console.log('Init message received', message.payload);
                break;
            case 'CONFIG_LOADED':
                if (message.data.sourceLang) config.value.sourceLang = message.data.sourceLang;
                if (message.data.targetLang) config.value.targetLang = message.data.targetLang;
                if (message.data.fontSize) config.value.fontSize = message.data.fontSize;
                if (message.data.bobbinApiKey !== undefined) config.value.bobbinApiKey = message.data.bobbinApiKey;
                if (message.data.autoReflectLlmToTm !== undefined) config.value.autoReflectLlmToTm = message.data.autoReflectLlmToTm;
                if (message.data.termDecorationColor !== undefined) config.value.termDecorationColor = message.data.termDecorationColor;
                if (message.data.termDecorationLineRange !== undefined) config.value.termDecorationLineRange = message.data.termDecorationLineRange;
                if (message.data.showSuffolkMeta !== undefined) config.value.showSuffolkMeta = message.data.showSuffolkMeta;
                if (message.data.versionLogs !== undefined) config.value.versionLogs = message.data.versionLogs;
                break;
            case 'SHWV_DATA_LOADED':
                shwvStore.loadData(message.data);
                if (message.data.projectInfo) {
                    if (message.data.projectInfo.projectName) {
                        config.value.projectName = message.data.projectInfo.projectName;
                    }
                    if (message.data.projectInfo.sourceLanguage) {
                        config.value.sourceLang = message.data.projectInfo.sourceLanguage;
                    }
                    if (message.data.projectInfo.targetLanguage) {
                        config.value.targetLang = message.data.projectInfo.targetLanguage;
                    }
                }
                if (message.data.meta) {
                    if (message.data.meta.projectName) config.value.projectName = message.data.meta.projectName;
                    if (message.data.meta.sourceLang) config.value.sourceLang = message.data.meta.sourceLang;
                    if (message.data.meta.targetLang) config.value.targetLang = message.data.meta.targetLang;
                }
                break;
            case 'UNITS_UPDATED':
                if (message.data.units) shwvStore.updateUnits(message.data.units);
                if (message.data.meta) shwvStore.meta = message.data.meta;
                break;
            case 'TERMS_UPDATED':
                if (message.data?.terms !== undefined) {
                    shwvStore.setTerms(message.data.terms);
                }
                break;
            case 'CURSOR_MOVED':
                if (message.data && typeof message.data.newPos === 'number') {
                    shwvStore.moveCursor(message.data.newPos, message.data.textInOldPos, message.data.status);
                }
                break;
            case 'SET_LOADING':
                loading.value = !!message.data;
                break;
            case 'SELECT_TAB':
                if (message.data) activeTab.value = message.data;
                break;
            case 'OPEN_SUB_EDITOR':
                activeTab.value = 'bypass';
                break;
            case 'CONCORDANCE_SEARCH_RES':
                shwvStore.setConcordanceData(message.data);
                activeTab.value = 'search';
                searchSubMode.value = 'concordance';
                break;
            case 'CONCORDANCE_FILES_UPDATED':
                if (message.data?.concordanceFiles) {
                    shwvStore.setConcordanceFiles(message.data.concordanceFiles);
                }
                break;
            case 'LOAD_LLM_CHUNK':
                if (message.data) {
                    shwvStore.setLlmUnits(message.data.units);
                    shwvStore.setLlmPartialResponse('');
                    activeTab.value = 'llm';
                }
                break;
            case 'LLM_RESPONSE':
                if (message.data) {
                    shwvStore.setLlmPartialResponse(message.data.response);
                    shwvStore.setLlmRequesting(false);
                }
                break;
            case 'LLM_ERROR':
                if (message.data) {
                    shwvStore.setLlmPartialResponse('Error: ' + message.data.error);
                    shwvStore.setLlmRequesting(false);
                }
                break;
            case 'PROMPT_IMPORTED':
                if (message.data?.prompt) {
                    shwvStore.setLlmPrompt(message.data.prompt);
                }
                break;
            case 'LLM_BATCH_PROGRESS':
                if (message.data) {
                    shwvStore.setLlmBatchRunning(true);
                    shwvStore.setLlmBatchProgress(message.data);
                }
                break;
            case 'LLM_BATCH_DONE':
                shwvStore.setLlmBatchRunning(false);
                if (message.data) {
                    shwvStore.setLlmBatchResponse(message.data.result);
                }
                break;
            case 'LLM_BATCH_ERROR':
                shwvStore.setLlmBatchRunning(false);
                if (message.data) {
                    shwvStore.setLlmBatchResponse('Batch Error: ' + message.data.error);
                }
                break;
            case 'LLM_CHAT_RESPONSE':
                if (message.data) {
                    shwvStore.setLlmChatResponse(message.data.response);
                    shwvStore.setLlmChatRequesting(false);
                }
                break;
            case 'LLM_CHAT_ERROR':
                if (message.data) {
                    shwvStore.setLlmChatResponse('Error: ' + message.data.error);
                    shwvStore.setLlmChatRequesting(false);
                }
                break;
        }
    });

    if (vscode) {
        vscode.postMessage({ type: 'READY' });
    }
});
</script>

<template>
    <a-spin :loading="loading" :tip="i18nStore.getText('common', 'loading')" class="app-spin">
        <a-layout class="app-layout">
            <a-tabs :active-key="activeTab" @change="(k: any) => activeTab = k as string" class="main-tabs">
                <a-tab-pane key="flow">
                    <template #title>
                        <a-tooltip content="Shortcut: Alt+1">
                            <span>{{ i18nStore.getText('flowTab', 'title') || 'Flow' }}</span>
                        </a-tooltip>
                    </template>
                    <FlowTab @FlowCommand="handleCommand" :config="config" />
                </a-tab-pane>
                <a-tab-pane key="translate">
                    <template #title>
                        <a-tooltip content="Shortcut: Alt+2">
                            <span>{{ i18nStore.getText('translateTab', 'title') || 'Translate' }}</span>
                        </a-tooltip>
                    </template>
                    <TranslateTab
                        :fontSize="config.fontSize"
                        :showSuffolkMeta="config.showSuffolkMeta"
                        @updateShowSuffolkMeta="(val: boolean) => updateConfig({ showSuffolkMeta: val })"
                    />
                </a-tab-pane>
                <a-tab-pane key="search">
                    <template #title>
                        <a-tooltip content="Shortcut: Alt+3">
                            <span>{{ i18nStore.getText('searchTab', 'title') || 'Search' }}</span>
                        </a-tooltip>
                    </template>
                    <SearchTab v-model:mode="searchSubMode" @SearchCommand="handleCommand" />
                </a-tab-pane>
                <a-tab-pane key="bypass">
                    <template #title>
                        <a-tooltip content="Shortcut: Alt+4">
                            <span>
                                {{ i18nStore.getText('bypassTab', 'title') || 'Sub-Editor' }}
                                <!-- <a-tag size="mini" color="purple" style="margin-left: 4px; font-size: 10px; padding: 0 4px; height: 16px; line-height: 14px;">
                                    {{ i18nStore.getText('bypassTab', 'experimentalBadge') || '実験的' }}
                                </a-tag> -->
                            </span>
                        </a-tooltip>
                    </template>
                    <BypassTab @BypassCommand="handleCommand" />
                </a-tab-pane>
                <a-tab-pane key="tools">
                    <template #title>
                        <a-tooltip content="Shortcut: Alt+5">
                            <span>{{ i18nStore.getText('toolsTab', 'title') || 'Tools' }}</span>
                        </a-tooltip>
                    </template>
                    <ToolsTab />
                </a-tab-pane>
                <a-tab-pane key="llm">
                    <template #title>
                        <a-tooltip content="Shortcut: Alt+6">
                            <span>LLM</span>
                        </a-tooltip>
                    </template>
                    <LlmTab @LlmCommand="handleCommand" :config="config" @updateConfig="updateConfig" />
                </a-tab-pane>
                <a-tab-pane key="information">
                    <template #title>
                        <a-tooltip content="Shortcut: Alt+7">
                            <span>{{ i18nStore.getText('infoTab', 'title') || 'Info' }}</span>
                        </a-tooltip>
                    </template>
                    <InfoTab @InfoCommand="handleCommand" />
                </a-tab-pane>
                <a-tab-pane key="settings">
                    <template #title>
                        <a-tooltip content="Shortcut: Alt+8">
                            <span>{{ i18nStore.getText('settingsTab', 'title') || 'Settings' }}</span>
                        </a-tooltip>
                    </template>
                    <SettingsTab :config="config" @updateConfig="updateConfig" @SettingsCommand="handleCommand" />
                </a-tab-pane>
            </a-tabs>
        </a-layout>
    </a-spin>
</template>

<style scoped>
.app-spin {
    display: block;
    width: 100%;
    height: 100vh;
    overflow: hidden;
}

.app-spin :deep(.arco-spin-children) {
    height: 100%;
    width: 100%;
}

.app-layout {
    height: 100%;
    width: 100%;
    overflow: hidden;
}

:deep(.main-tabs) {
    height: 100%;
    width: 100%;
    display: flex;
    flex-direction: column;
}

/* メインの最上位タブヘッダーを上部に完全固定 */
:deep(.main-tabs > .arco-tabs-nav) {
    position: sticky;
    top: 0;
    z-index: 100;
    flex-shrink: 0;
    background-color: var(--color-bg-2, #232324);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
}

:deep(.main-tabs > .arco-tabs-content) {
    flex: 1;
    min-height: 0;
    height: 100%;
    overflow: hidden;
}

/* ネストされた縦タブ等を含むすべての arco-tabs でアクティブペインの高さを100%にし、縦溢れ時にスクロール可能にする */
:deep(.arco-tabs-content > .arco-tabs-content-list) {
    height: 100%;
}

:deep(.arco-tabs-content > .arco-tabs-content-list > .arco-tabs-content-item.arco-tabs-content-item-active) {
    height: 100%;
    overflow-y: auto;
}

:deep(.arco-tabs-content > .arco-tabs-content-list > .arco-tabs-content-item > .arco-tabs-pane) {
    height: 100%;
}
</style>
