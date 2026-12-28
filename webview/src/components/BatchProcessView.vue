<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import {
  IconThunderbolt,
  IconCheckCircle,
  IconSafe
} from '@arco-design/web-vue/es/icon';
import { useShWvStore } from '../store/shwv';
import { useI18nStore } from '../store/i18n';
import { getVsCodeApi } from '../vscode';

interface BulkTmApplyResult {
  appliedPreCount: number;
  autoConfirmedCount: number;
  skippedProtectedCount: number;
  noMatchCount: number;
  totalScopedCount: number;
}

const shwvStore = useShWvStore();
const i18nStore = useI18nStore();
const vscode = getVsCodeApi();

const minRatio = ref<number>(80);
const protectExisting = ref<boolean>(true);
const autoConfirm100 = ref<boolean>(true);
const lastResult = ref<BulkTmApplyResult | null>(null);

const hasLoadedProject = computed(() => (shwvStore.units?.length || 0) > 0);

// 現在のメモリ上データに基づく事前プレビュー集計
const previewCounts = computed(() => {
  const units = shwvStore.units || [];
  const currentWorkflowIndex = shwvStore.meta?.workflow?.index ?? 1;
  const unitByIdx = new Map<number, any>();
  for (const u of units) {
    unitByIdx.set(u.idx, u);
  }

  let willApply = 0;
  let willAutoConfirm = 0;
  let protectedSkip = 0;

  for (const unit of units) {
    const isConfirmed = (unit.status || 0) >= currentWorkflowIndex;
    const hasEditedDraft = Boolean(
      unit.tgt &&
      unit.tgt.trim() !== '' &&
      unit.tgt !== unit.src &&
      (!unit.pre || unit.tgt !== unit.pre)
    );

    if (protectExisting.value && (isConfirmed || hasEditedDraft)) {
      protectedSkip++;
      continue;
    }

    const tms = unit.ref?.tms || [];
    let bestRatio = -1;
    let found = false;

    for (const tm of tms) {
      if (!tm || tm.file === 'LLM') continue;
      if (!tm.tgt || tm.tgt.trim() === '') continue;

      if (typeof tm.idx === 'number' && tm.idx > 0) {
        const refUnit = unitByIdx.get(tm.idx);
        if (refUnit) {
          const refConfirmed = (refUnit.status || 0) >= currentWorkflowIndex;
          const refText = refUnit.tgt || refUnit.pre || '';
          if (!refText.trim() || (!refConfirmed && refText === refUnit.src)) {
            continue;
          }
        } else if (tm.tgt === tm.src) {
          continue;
        }
      }

      const ratio = typeof tm.ratio === 'number' ? tm.ratio : 0;
      if (ratio >= minRatio.value && ratio > bestRatio) {
        bestRatio = ratio;
        found = true;
      }
    }

    if (found) {
      willApply++;
      if (autoConfirm100.value && bestRatio >= 100) {
        willAutoConfirm++;
      }
    }
  }

  return {
    willApply,
    willAutoConfirm,
    protectedSkip,
    total: units.length,
  };
});

function executeBulkTmApply() {
  if (!vscode) return;
  vscode.postMessage({
    type: 'apply-bulk-tm',
    payload: {
      minRatio: minRatio.value,
      protectExisting: protectExisting.value,
      autoConfirm100: autoConfirm100.value,
    }
  });
}

function onWindowMessage(event: MessageEvent) {
  const message = event.data;
  if (message?.type === 'BULK_TM_APPLIED') {
    lastResult.value = message.data as BulkTmApplyResult;
  }
}

onMounted(() => {
  window.addEventListener('message', onWindowMessage);
});

onUnmounted(() => {
  window.removeEventListener('message', onWindowMessage);
});
</script>

<template>
  <div class="batch-process-view">
    <a-card :bordered="false" class="tools-card">
      <template #title>
        <div style="display: flex; align-items: center; gap: 8px;">
          <icon-thunderbolt style="color: var(--color-primary-light-4); font-size: 18px;" />
          <span>{{ i18nStore.getText('toolsTab', 'bulkTmTitle') || 'TM（翻訳メモリ）の一括適用' }}</span>
        </div>
      </template>

      <a-typography-paragraph type="secondary" style="font-size: 13px; margin-bottom: 16px;">
        {{
          i18nStore.getText('toolsTab', 'bulkTmHelp') ||
          '開いている Target.shwvt を保存して一旦閉じ、各セグメントの ref.tms（LLM候補を除く）から閾値以上の最上位TM訳文を下訳（pre）へ一括ペーストした上で Target.shwvt を再生成します（実行直前に自動バックアップが作成されます）。'
        }}
      </a-typography-paragraph>

      <div class="controls-panel">
        <!-- 1. 閾値スライダー -->
        <div class="control-block">
          <div class="control-label-row">
            <span>{{ i18nStore.getText('toolsTab', 'bulkTmThresholdLabel') || '適用する類似度の閾値' }}</span>
            <a-tag color="arcoblue" size="small" style="font-weight: bold;">{{ minRatio }}% 以上</a-tag>
          </div>
          <div class="slider-wrapper">
            <a-slider
              v-model="minRatio"
              :min="60"
              :max="100"
              :step="1"
              show-input
            />
          </div>
        </div>

        <!-- 2. チェックボックス群 -->
        <div class="checkbox-group">
          <a-checkbox v-model="protectExisting">
            {{
              i18nStore.getText('toolsTab', 'bulkTmProtectLabel') ||
              '既存の訳文・確定行を保護する（未着手の行のみに適用）'
            }}
          </a-checkbox>

          <a-checkbox v-model="autoConfirm100">
            {{
              i18nStore.getText('toolsTab', 'bulkTmAutoConfirm100Label') ||
              '100% 一致のセグメントはステータスを進めて確定状態にする'
            }}
          </a-checkbox>
        </div>

        <!-- 3. 対象見込みプレビュー -->
        <div v-if="hasLoadedProject" class="preview-summary-bar">
          <icon-safe style="color: var(--color-text-3); flex-shrink: 0;" />
          <span>
            適用見込み: <strong>{{ previewCounts.willApply }}</strong> 件
            <template v-if="autoConfirm100">
              （うち 100% 自動確定: <strong style="color: #52c41a;">{{ previewCounts.willAutoConfirm }}</strong> 件）
            </template>
            ／ 保護スキップ: <strong>{{ previewCounts.protectedSkip }}</strong> 件
            <span style="color: var(--color-text-3); font-size: 11px; margin-left: 4px;">
              ※エディタ未保存分は実行時に自動反映されます
            </span>
          </span>
        </div>
      </div>

      <div style="margin-top: 18px;">
        <a-popconfirm
          v-if="!protectExisting"
          content="「既存の訳文・確定行を保護する」がオフになっています。条件に一致する行の既存訳文がTMで上書きされますが、実行しますか？（直前に自動バックアップが作成されます）"
          type="warning"
          :ok-text="i18nStore.getText('common', 'execute') || '実行'"
          :cancel-text="i18nStore.getText('common', 'cancel') || 'キャンセル'"
          @ok="executeBulkTmApply"
        >
          <a-button type="primary" status="warning" size="large" :disabled="!hasLoadedProject">
            <template #icon><icon-thunderbolt /></template>
            {{ i18nStore.getText('toolsTab', 'bulkTmRunBtn') || 'TMを一括適用して Target.shwvt を再生成' }}
          </a-button>
        </a-popconfirm>

        <a-button
          v-else
          type="primary"
          status="success"
          size="large"
          :disabled="!hasLoadedProject"
          @click="executeBulkTmApply"
        >
          <template #icon><icon-thunderbolt /></template>
          {{ i18nStore.getText('toolsTab', 'bulkTmRunBtn') || 'TMを一括適用して Target.shwvt を再生成' }}
        </a-button>
      </div>

      <!-- 直近の実行結果表示 -->
      <div v-if="lastResult" class="result-banner">
        <icon-check-circle style="color: #52c41a; font-size: 18px; flex-shrink: 0;" />
        <div>
          <div style="font-weight: 600;">一括適用を実行しました（全 {{ lastResult.totalScopedCount }} 行中）</div>
          <div style="font-size: 12px; color: var(--color-text-2); margin-top: 2px;">
            下訳 (<code>pre</code>) 適用: <b>{{ lastResult.appliedPreCount }}</b> 件 ／
            100% 自動確定: <b>{{ lastResult.autoConfirmedCount }}</b> 件 ／
            保護スキップ: <b>{{ lastResult.skippedProtectedCount }}</b> 件 ／
            該当TMなし: <b>{{ lastResult.noMatchCount }}</b> 件
          </div>
        </div>
      </div>
    </a-card>
  </div>
</template>

<style scoped>
.batch-process-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 20px;
}

.tools-card {
  background-color: var(--color-bg-2);
  border-radius: 4px;
}

.controls-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  background-color: var(--color-fill-2);
  border: 1px solid var(--color-border-2);
  border-radius: 6px;
  padding: 14px 16px;
}

.control-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.control-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-1);
}

.slider-wrapper {
  padding: 0 4px;
}

.checkbox-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 4px;
  border-top: 1px solid var(--color-border-1);
}

.preview-summary-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  background-color: var(--color-bg-1);
  border: 1px solid var(--color-border-2);
  border-radius: 4px;
  padding: 8px 12px;
  font-size: 12px;
  color: var(--color-text-2);
}

.result-banner {
  margin-top: 16px;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 6px;
  background-color: rgba(82, 196, 26, 0.08);
  border: 1px solid rgba(82, 196, 26, 0.25);
  font-size: 13px;
}
</style>
