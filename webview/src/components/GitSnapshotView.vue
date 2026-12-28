<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import {
  IconBranch,
  IconCheckCircle,
  IconDownload,
  IconFolder,
  IconRefresh,
  IconCopy,
  IconHistory
} from '@arco-design/web-vue/es/icon';
import { Message } from '@arco-design/web-vue';
import { useShWvStore } from '../store/shwv';
import { useI18nStore } from '../store/i18n';
import { getVsCodeApi } from '../vscode';

interface GitLogEntry {
  hash: string;
  date: string;
  subject: string;
}

interface GitStageDiffResult {
  manageDir: string;
  jsonlPath: string;
  unitCount: number;
  initializedNow: boolean;
  isInitialCommit: boolean;
  hasChanges: boolean;
  addedLines: number;
  removedLines: number;
  diffText: string;
  isTruncated: boolean;
  totalDiffLines: number;
  recentCommits: GitLogEntry[];
}

const shwvStore = useShWvStore();
const i18nStore = useI18nStore();
const vscode = getVsCodeApi();

const isInitialized = ref(false);
const hasWorkingJsonl = ref(false);
const recentCommits = ref<GitLogEntry[]>([]);
const stagedDiff = ref<GitStageDiffResult | null>(null);
const commitMessage = ref('');
const errorText = ref('');

const hasLoadedProject = computed(() => (shwvStore.units?.length || 0) > 0);

const parsedDiffLines = computed(() => {
  if (!stagedDiff.value?.diffText) return [];
  return stagedDiff.value.diffText.split('\n').map((line, idx) => {
    let type = 'ctx';
    if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('diff ') || line.startsWith('index ')) {
      type = 'meta';
    } else if (line.startsWith('@@')) {
      type = 'hunk';
    } else if (line.startsWith('+')) {
      type = 'add';
    } else if (line.startsWith('-')) {
      type = 'del';
    }
    return { idx, text: line, type };
  });
});

function requestStatus() {
  if (vscode) {
    vscode.postMessage({ type: 'git-status' });
  }
}

function handleExportOnly() {
  errorText.value = '';
  if (vscode) {
    vscode.postMessage({ type: 'export-working-jsonl' });
  }
}

function handleStageAndDiff() {
  errorText.value = '';
  if (vscode) {
    vscode.postMessage({ type: 'git-stage-diff' });
  }
}

function handleCommit() {
  const msg = commitMessage.value.trim();
  if (!msg) return;
  errorText.value = '';
  if (vscode) {
    vscode.postMessage({
      type: 'git-commit',
      payload: { message: msg }
    });
  }
}

function handleCommitKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    if (commitMessage.value.trim() && stagedDiff.value?.hasChanges) {
      e.preventDefault();
      handleCommit();
    }
  }
}

function handleOpenManageDir() {
  if (vscode) {
    vscode.postMessage({
      type: 'open-current',
      payload: { dir: 'Working/99_MANAGE' }
    });
  }
}

async function copyCliCommand(cmd: string) {
  try {
    await navigator.clipboard.writeText(cmd);
    Message.success('コマンドをコピーしました');
  } catch (_) {
    // ignore
  }
}

function onWindowMessage(event: MessageEvent) {
  const message = event.data;
  if (!message || !message.type) return;

  switch (message.type) {
    case 'GIT_STATUS_LOADED': {
      const d = message.data || {};
      isInitialized.value = !!d.isInitialized;
      hasWorkingJsonl.value = !!d.hasWorkingJsonl;
      recentCommits.value = Array.isArray(d.recentCommits) ? d.recentCommits : [];
      break;
    }
    case 'GIT_WORKING_EXPORTED': {
      hasWorkingJsonl.value = true;
      break;
    }
    case 'GIT_DIFF_READY': {
      const d = message.data as GitStageDiffResult;
      stagedDiff.value = d;
      isInitialized.value = true;
      hasWorkingJsonl.value = true;
      if (Array.isArray(d?.recentCommits)) {
        recentCommits.value = d.recentCommits;
      }
      if (d?.isInitialCommit && !commitMessage.value.trim()) {
        commitMessage.value = 'Initial snapshot';
      }
      break;
    }
    case 'GIT_COMMIT_SUCCESS': {
      const d = message.data || {};
      commitMessage.value = '';
      if (stagedDiff.value) {
        stagedDiff.value = {
          ...stagedDiff.value,
          isInitialCommit: false,
          hasChanges: false,
          addedLines: 0,
          removedLines: 0,
          diffText: '',
        };
      }
      if (Array.isArray(d.recentCommits)) {
        recentCommits.value = d.recentCommits;
      }
      break;
    }
    case 'GIT_OPERATION_ERROR': {
      errorText.value = message.data?.error || 'Git 操作中にエラーが発生しました。';
      break;
    }
  }
}

onMounted(() => {
  window.addEventListener('message', onWindowMessage);
  requestStatus();
});

onUnmounted(() => {
  window.removeEventListener('message', onWindowMessage);
});
</script>

<template>
  <div class="git-snapshot-view">
    <!-- 1. 操作パネル -->
    <a-card :bordered="false" class="tools-card">
      <template #title>
        <div class="card-header-row">
          <div style="display: flex; align-items: center; gap: 8px;">
            <icon-branch style="color: var(--color-primary-light-4); font-size: 18px;" />
            <span>{{ i18nStore.getText('toolsTab', 'gitTitle') || '作業中 JSONL 出力 ＆ Git スナップショット管理' }}</span>
          </div>
          <a-space size="small">
            <a-tag :color="isInitialized ? 'green' : 'gray'" size="small">
              {{ isInitialized ? 'Git 初期化済 (99_MANAGE/.git)' : 'Git 未初期化 (初回自動 init)' }}
            </a-tag>
            <a-button size="mini" type="text" @click="requestStatus" title="状態を更新">
              <template #icon><icon-refresh /></template>
            </a-button>
          </a-space>
        </div>
      </template>

      <a-typography-paragraph type="secondary" style="font-size: 13px; margin-bottom: 12px;">
        {{
          i18nStore.getText('toolsTab', 'gitHelp') ||
          'project.json の units（idx, src, tgt, pre, note, memo）を Working/99_MANAGE/working.jsonl に出力し、閉じた Git リポジトリ（99_MANAGE/.git）で修正意図と差分履歴を記録します。'
        }}
      </a-typography-paragraph>

      <div class="action-buttons-row">
        <a-space wrap>
          <a-button
            type="primary"
            :disabled="!hasLoadedProject"
            @click="handleStageAndDiff"
          >
            <template #icon><icon-branch /></template>
            {{ i18nStore.getText('toolsTab', 'gitStageDiffBtn') || '1. JSONL出力 ＆ Git差分を表示 (git add / diff)' }}
          </a-button>

          <a-button
            type="outline"
            :disabled="!hasLoadedProject"
            @click="handleExportOnly"
          >
            <template #icon><icon-download /></template>
            {{ i18nStore.getText('toolsTab', 'gitExportOnlyBtn') || 'working.jsonl のみ出力' }}
          </a-button>

          <a-button
            type="secondary"
            size="medium"
            @click="handleOpenManageDir"
          >
            <template #icon><icon-folder /></template>
            99_MANAGE を開く
          </a-button>
        </a-space>
      </div>

      <div class="cli-hint-bar">
        <span class="cli-hint-label">CLI / AIエージェント参照コマンド:</span>
        <code class="cli-code">git -C Working/99_MANAGE log -p</code>
        <a-button size="mini" type="text" @click="copyCliCommand('git -C Working/99_MANAGE log -p')">
          <template #icon><icon-copy /></template>
        </a-button>
      </div>

      <a-alert v-if="errorText" type="error" style="margin-top: 12px;" closable @close="errorText = ''">
        {{ errorText }}
      </a-alert>
    </a-card>

    <!-- 2. ステージングされた git diff ＆ コミット入力 -->
    <a-card v-if="stagedDiff" :bordered="false" class="tools-card">
      <template #title>
        <div class="card-header-row">
          <span>2. ステージング差分 (<code>git diff --cached working.jsonl</code>)</span>
          <a-space size="small">
            <a-tag v-if="stagedDiff.isInitialCommit && stagedDiff.hasChanges" color="arcoblue" size="small">
              初回スナップショット ({{ stagedDiff.unitCount }} 行)
            </a-tag>
            <template v-else-if="stagedDiff.hasChanges">
              <a-tag color="green" size="small">+{{ stagedDiff.addedLines }}</a-tag>
              <a-tag color="red" size="small">-{{ stagedDiff.removedLines }}</a-tag>
            </template>
            <a-tag v-else color="gray" size="small">差分なし</a-tag>
          </a-space>
        </div>
      </template>

      <div v-if="!stagedDiff.hasChanges" class="clean-banner">
        <icon-check-circle style="color: #52c41a; font-size: 18px; flex-shrink: 0;" />
        <span>前回コミットから <code>working.jsonl</code> に変更はありません（ファイルは最新状態で出力済みです）。</span>
      </div>

      <template v-else>
        <!-- Diff ビューア -->
        <div class="git-diff-box">
          <div
            v-for="line in parsedDiffLines"
            :key="line.idx"
            :class="['diff-line', `diff-${line.type}`]"
          >{{ line.text }}</div>
        </div>

        <!-- コミットメッセージ入力 ＆ Commit ボタン -->
        <div class="commit-form">
          <div class="commit-label">
            3. コミットメッセージ（修正意図・変更メモ）
            <span class="commit-shortcut-hint">Ctrl+Enter でコミット</span>
          </div>
          <a-textarea
            v-model="commitMessage"
            :auto-size="{ minRows: 2, maxRows: 4 }"
            placeholder="例: 用語「〇〇」の訳語変更に伴う一括修正 / 第1章のポストエディット完了"
            @keydown="handleCommitKeydown"
          />
          <div style="display: flex; justify-content: flex-end; margin-top: 10px;">
            <a-button
              type="primary"
              status="success"
              :disabled="!commitMessage.trim()"
              @click="handleCommit"
            >
              <template #icon><icon-check-circle /></template>
              {{ i18nStore.getText('toolsTab', 'gitCommitBtn') || 'Commit 実行' }}
            </a-button>
          </div>
        </div>
      </template>
    </a-card>

    <!-- 3. 直近のコミット履歴 -->
    <a-card :bordered="false" class="tools-card">
      <template #title>
        <div style="display: flex; align-items: center; gap: 8px;">
          <icon-history style="font-size: 16px; color: var(--color-text-2);" />
          <span>直近のコミット履歴 ({{ recentCommits.length }})</span>
        </div>
      </template>

      <div v-if="recentCommits.length === 0" style="padding: 12px 0;">
        <a-empty description="まだコミット履歴はありません" />
      </div>

      <div v-else class="commit-log-list">
        <div v-for="entry in recentCommits" :key="entry.hash" class="commit-log-item">
          <div class="commit-log-main">
            <a-tag size="small" color="arcoblue" style="font-family: monospace;">{{ entry.hash }}</a-tag>
            <span class="commit-subject">{{ entry.subject }}</span>
          </div>
          <div class="commit-log-meta">
            <span class="commit-date">{{ entry.date }}</span>
            <a-button
              size="mini"
              type="text"
              title="このコミットの差分表示コマンドをコピー"
              @click="copyCliCommand(`git -C Working/99_MANAGE show ${entry.hash}`)"
            >
              <template #icon><icon-copy /></template>
            </a-button>
          </div>
        </div>
      </div>
    </a-card>
  </div>
</template>

<style scoped>
.git-snapshot-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 20px;
}

.tools-card {
  background-color: var(--color-bg-2);
  border-radius: 4px;
}

.card-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.action-buttons-row {
  margin-bottom: 12px;
}

.cli-hint-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  background-color: var(--color-fill-2);
  border: 1px solid var(--color-border-2);
  border-radius: 4px;
  padding: 6px 10px;
  font-size: 12px;
}

.cli-hint-label {
  color: var(--color-text-3);
}

.cli-code {
  font-family: monospace;
  color: var(--color-primary-light-4);
  background: var(--color-bg-1);
  padding: 2px 6px;
  border-radius: 3px;
}

.clean-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 6px;
  background-color: rgba(82, 196, 26, 0.08);
  border: 1px solid rgba(82, 196, 26, 0.25);
  font-size: 13px;
}

.git-diff-box {
  max-height: 280px;
  overflow-y: auto;
  background-color: var(--color-bg-1);
  border: 1px solid var(--color-border-2);
  border-radius: 6px;
  padding: 8px 10px;
  font-family: Consolas, 'Courier New', monospace;
  font-size: 12px;
  line-height: 1.5;
}

.diff-line {
  white-space: pre-wrap;
  word-break: break-all;
  padding: 1px 4px;
  border-radius: 2px;
}

.diff-meta {
  color: var(--color-text-3);
}

.diff-hunk {
  color: #38bdf8;
  margin-top: 4px;
}

.diff-add {
  background-color: rgba(52, 211, 153, 0.14);
  color: #6ee7b7;
}

.diff-del {
  background-color: rgba(248, 113, 113, 0.14);
  color: #fca5a5;
}

.commit-form {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--color-border-2);
}

.commit-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-2);
  margin-bottom: 6px;
}

.commit-shortcut-hint {
  font-weight: normal;
  font-size: 11px;
  color: var(--color-text-3);
}

.commit-log-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.commit-log-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  background-color: var(--color-fill-2);
  border: 1px solid var(--color-border-2);
  border-radius: 4px;
}

.commit-log-main {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.commit-subject {
  font-size: 13px;
  color: var(--color-text-1);
  word-break: break-all;
}

.commit-log-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.commit-date {
  font-size: 11px;
  color: var(--color-text-3);
  font-family: monospace;
}
</style>
