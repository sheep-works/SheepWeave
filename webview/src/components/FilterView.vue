<script setup lang="ts">
import { ref, watch, computed } from 'vue';
import {
  IconFilter,
  IconCheckCircle,
  IconUndo,
  IconLeft,
  IconRight,
  IconUnorderedList,
  IconFile,
  IconCheck,
  IconLocation,
  IconEdit
} from '@arco-design/web-vue/es/icon';
import { useShWvStore } from '../store/shwv';
import { useI18nStore } from '../store/i18n';
import type { ShWvUnit } from '../../../src/types/datatype';

const shwvStore = useShWvStore();
const i18nStore = useI18nStore();
const emit = defineEmits(['FilterCommand']);

const srcFilter = ref('');
const tgtFilter = ref('');
const filteredUnits = ref<(ShWvUnit & { ori?: string })[]>([]);

// ページネーション設定
const displayMode = ref<'paged' | 'all'>('paged');
const pageSize = ref(20);
const currentPage = ref(1);

// 全体の訳文バッファと初期状態
const allTargetLines = ref<string[]>([]);
const originalTargetLines = ref<string[]>([]);
const isPropagating = ref(false);

const totalUnits = computed(() => filteredUnits.value.length);
const totalPages = computed(() => Math.ceil(totalUnits.value / pageSize.value) || 1);

const startIndex = computed(() => {
  if (displayMode.value === 'all') return 0;
  return (currentPage.value - 1) * pageSize.value;
});

const endIndex = computed(() => {
  if (displayMode.value === 'all') return totalUnits.value;
  return Math.min(currentPage.value * pageSize.value, totalUnits.value);
});

// 現在表示中のセグメント群
const currentPageUnits = computed(() => {
  return filteredUnits.value.slice(startIndex.value, endIndex.value);
});

const handleFilter = () => {
  isPropagating.value = true;
  emit('FilterCommand', 'save-and-propagate');

  setTimeout(() => {
    if (isPropagating.value) {
      isPropagating.value = false;
      applyFilterLogic();
    }
  }, 1000);
};

watch(() => shwvStore.units, () => {
  if (isPropagating.value) {
    isPropagating.value = false;
    applyFilterLogic();
  }
});

const applyFilterLogic = () => {
  try {
    const rawUnits = shwvStore.getFilteredUnits(srcFilter.value, tgtFilter.value);

    const sorted = [...rawUnits].sort((a, b) => {
      if (a.idx === -1 && b.idx !== -1) return 1;
      if (a.idx !== -1 && b.idx === -1) return -1;
      return (a.idx ?? 0) - (b.idx ?? 0);
    });

    filteredUnits.value = JSON.parse(JSON.stringify(sorted));
    currentPage.value = 1;

    // 全体バッファの初期化
    const initialTgtLines = filteredUnits.value.map(u => u.tgt || '');
    allTargetLines.value = [...initialTgtLines];
    originalTargetLines.value = [...initialTgtLines];
  } catch (err: any) {
    console.error('[FilterView] Filter logic error:', err);
  }
};

// 個別ユニットが変更されているか判定
const isUnitModified = (bufferIdx: number): boolean => {
  const unit = filteredUnits.value[bufferIdx];
  if (!unit || unit.idx < 0) return false;
  return (allTargetLines.value[bufferIdx] ?? '') !== (originalTargetLines.value[bufferIdx] ?? '');
};

// 全体を通した変更箇所の算出
const modifiedUpdates = computed(() => {
  if (filteredUnits.value.length === 0) return [];

  const updates: { idx: number; tgt: string }[] = [];

  for (let i = 0; i < filteredUnits.value.length; i++) {
    const unit = filteredUnits.value[i];
    const currentLine = allTargetLines.value[i] ?? '';
    const origLine = originalTargetLines.value[i] ?? '';

    // TM行（idx === -1）は除外、変更があるプロジェクト行のみ
    if (unit.idx >= 0 && currentLine !== origLine) {
      updates.push({
        idx: unit.idx,
        tgt: currentLine
      });
    }
  }

  return updates;
});

const modifiedCount = computed(() => modifiedUpdates.value.length);

// 現在の表示ページ内での変更箇所の算出
const currentPageModifiedUpdates = computed(() => {
  if (currentPageUnits.value.length === 0) return [];

  const updates: { idx: number; tgt: string }[] = [];

  for (let i = 0; i < currentPageUnits.value.length; i++) {
    const bufferIdx = startIndex.value + i;
    const unit = filteredUnits.value[bufferIdx];
    const currentLine = allTargetLines.value[bufferIdx] ?? '';
    const origLine = originalTargetLines.value[bufferIdx] ?? '';

    if (unit && unit.idx >= 0 && currentLine !== origLine) {
      updates.push({
        idx: unit.idx,
        tgt: currentLine
      });
    }
  }

  return updates;
});

const currentPageModifiedCount = computed(() => currentPageModifiedUpdates.value.length);

// 個別ユニットを元に戻す
const handleResetSingle = (bufferIdx: number) => {
  allTargetLines.value[bufferIdx] = originalTargetLines.value[bufferIdx] ?? '';
};

// 個別ユニットのみ反映
const handleApplySingle = (bufferIdx: number) => {
  const unit = filteredUnits.value[bufferIdx];
  if (!unit || unit.idx < 0) return;

  const currentLine = allTargetLines.value[bufferIdx] ?? '';
  if (currentLine === (originalTargetLines.value[bufferIdx] ?? '')) return;

  emit('FilterCommand', 'update-units', [{ idx: unit.idx, tgt: currentLine }]);
  originalTargetLines.value[bufferIdx] = currentLine;
};

// 個別ユニットを確定
const handleConfirmSingle = (bufferIdx: number) => {
  const unit = filteredUnits.value[bufferIdx];
  if (!unit || unit.idx < 0) return;

  const currentLine = allTargetLines.value[bufferIdx] ?? '';
  emit('FilterCommand', 'confirm-units', [{ idx: unit.idx, tgt: currentLine }]);
  originalTargetLines.value[bufferIdx] = currentLine;
  unit.status = 'confirmed';
};

// 全体の変更を一括適用
const handleApplyAll = () => {
  if (modifiedUpdates.value.length === 0) return;

  const safePayload = JSON.parse(JSON.stringify(modifiedUpdates.value));
  emit('FilterCommand', 'update-units', safePayload);

  // 適用した内容を基準状態として同期
  originalTargetLines.value = [...allTargetLines.value];
};

// 抽出された全セグメントを一括確定
const handleConfirmFiltered = () => {
  if (filteredUnits.value.length === 0) return;

  const confirmItems: { idx: number; tgt?: string }[] = [];
  for (let i = 0; i < filteredUnits.value.length; i++) {
    const unit = filteredUnits.value[i];
    if (unit && unit.idx >= 0) {
      const currentLine = allTargetLines.value[i];
      confirmItems.push({
        idx: unit.idx,
        tgt: currentLine !== undefined ? currentLine : unit.tgt
      });
      unit.status = 'confirmed';
    }
  }

  if (confirmItems.length === 0) return;

  emit('FilterCommand', 'confirm-units', confirmItems);

  // 編集内容も確定したものとして同期
  originalTargetLines.value = [...allTargetLines.value];
};

// 現在表示中のページの内容のみを反映
const handleApplyCurrentPage = () => {
  if (currentPageModifiedUpdates.value.length === 0) return;

  const safePayload = JSON.parse(JSON.stringify(currentPageModifiedUpdates.value));
  emit('FilterCommand', 'update-units', safePayload);

  // 現在ページの範囲のみ基準状態を更新
  for (let i = 0; i < currentPageUnits.value.length; i++) {
    const bufferIdx = startIndex.value + i;
    originalTargetLines.value[bufferIdx] = allTargetLines.value[bufferIdx];
  }
};

const handleResetTarget = () => {
  allTargetLines.value = [...originalTargetLines.value];
};

const handleJumpToLine = (idx: number) => {
  if (idx >= 0) {
    emit('FilterCommand', 'goto-line', { line: idx });
  }
};

const prevPage = () => {
  if (currentPage.value > 1) {
    currentPage.value--;
  }
};

const nextPage = () => {
  if (currentPage.value < totalPages.value) {
    currentPage.value++;
  }
};

// HTMLエスケープ + キーワードハイライト
const escapeHtml = (str: string): string => {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const highlightText = (text: string, query: string): string => {
  const safe = escapeHtml(text || '');
  const trimmed = query.trim();
  if (!trimmed) return safe;

  const escapedQuery = escapeHtml(trimmed).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  try {
    const regex = new RegExp(`(${escapedQuery})`, 'gi');
    return safe.replace(regex, '<mark class="filter-hl">$1</mark>');
  } catch {
    return safe;
  }
};
</script>

<template>
  <div class="filter-view">
    <!-- Input Toolbar Area -->
    <a-row :gutter="10" align="center" class="toolbar-row">
      <a-col :span="6">
        <a-input
          v-model="srcFilter"
          :placeholder="i18nStore.getText('searchTab', 'srcFilterPlaceholder') || '原文フィルタ (Source Filter)'"
          allow-clear
          size="small"
          @press-enter="handleFilter"
        >
          <template #prefix>SRC</template>
        </a-input>
      </a-col>
      <a-col :span="6">
        <a-input
          v-model="tgtFilter"
          :placeholder="i18nStore.getText('searchTab', 'tgtFilterPlaceholder') || '訳文フィルタ (Target Filter)'"
          allow-clear
          size="small"
          @press-enter="handleFilter"
        >
          <template #prefix>TGT</template>
        </a-input>
      </a-col>
      <a-col :span="12">
        <a-space size="small" wrap>
          <a-button type="primary" size="small" @click="handleFilter" :loading="isPropagating">
            <template #icon><icon-filter /></template>
            {{ i18nStore.getText('searchTab', 'filterBtn') || '抽出' }}
          </a-button>

          <!-- 表示中のみ反映ボタン (分割表示時) -->
          <a-button
            v-if="displayMode === 'paged' && totalPages > 1"
            type="primary"
            status="success"
            size="small"
            :disabled="currentPageModifiedCount === 0"
            @click="handleApplyCurrentPage"
            title="現在表示されているページの編集分のみを反映します"
          >
            <template #icon><icon-check /></template>
            {{ i18nStore.getText('searchTab', 'applyCurrentBtn', { count: currentPageModifiedCount }) || `表示中を反映 (${currentPageModifiedCount})` }}
          </a-button>

          <!-- すべて反映ボタン -->
          <a-button
            type="primary"
            :status="displayMode === 'paged' && totalPages > 1 ? 'warning' : 'success'"
            size="small"
            :disabled="modifiedCount === 0"
            @click="handleApplyAll"
            :title="displayMode === 'paged' && totalPages > 1 ? '他ページを含むすべての変更分を一括反映します' : 'すべての変更分を反映します'"
          >
            <template #icon><icon-check-circle /></template>
            <template v-if="displayMode === 'paged' && totalPages > 1">
              {{ i18nStore.getText('searchTab', 'applyAllBtn', { count: modifiedCount }) || `すべて反映 (${modifiedCount})` }}
            </template>
            <template v-else>
              {{ i18nStore.getText('searchTab', 'applyBtn', { count: modifiedCount }) || `反映 (${modifiedCount})` }}
            </template>
          </a-button>

          <!-- 一括確定ボタン -->
          <a-popconfirm
            :content="i18nStore.getText('searchTab', 'confirmFilteredConfirm', { count: totalUnits }) || `抽出された ${totalUnits} 件のセグメントを一括確定しますか？`"
            type="warning"
            :ok-text="i18nStore.getText('common', 'execute') || '実行'"
            :cancel-text="i18nStore.getText('common', 'cancel') || 'キャンセル'"
            @ok="handleConfirmFiltered"
          >
            <a-button
              type="outline"
              status="success"
              size="small"
              :disabled="totalUnits === 0"
              :title="'抽出された全セグメントを一括確定します'"
            >
              <template #icon><icon-check-circle /></template>
              {{ i18nStore.getText('searchTab', 'confirmFilteredBtn', { count: totalUnits }) || `一括確定 (${totalUnits})` }}
            </a-button>
          </a-popconfirm>

          <a-button
            v-if="modifiedCount > 0"
            type="outline"
            status="danger"
            size="small"
            @click="handleResetTarget"
            title="すべての編集内容を元に戻す"
          >
            <template #icon><icon-undo /></template>
          </a-button>
        </a-space>
      </a-col>
    </a-row>

    <!-- Pagination & View Mode Bar (セグメントが存在する場合に表示) -->
    <div v-if="totalUnits > 0" class="pagination-bar">
      <div class="pagination-left">
        <a-radio-group v-model="displayMode" type="button" size="mini">
          <a-radio value="paged">
            <template #icon><icon-file /></template>
            20件分割
          </a-radio>
          <a-radio value="all">
            <template #icon><icon-unordered-list /></template>
            すべて表示 ({{ totalUnits }}件)
          </a-radio>
        </a-radio-group>
      </div>

      <div v-if="displayMode === 'paged' && totalPages > 1" class="pagination-controls">
        <a-button size="mini" :disabled="currentPage <= 1" @click="prevPage">
          <template #icon><icon-left /></template>
          前へ
        </a-button>

        <span class="page-indicator">
          {{ startIndex + 1 }} - {{ endIndex }} / <b>{{ totalUnits }}</b> 件
          <span class="page-num">({{ currentPage }} / {{ totalPages }} ページ)</span>
        </span>

        <a-button size="mini" :disabled="currentPage >= totalPages" @click="nextPage">
          次へ
          <template #icon><icon-right /></template>
        </a-button>
      </div>

      <div v-else class="pagination-info">
        <span class="page-indicator">全 <b>{{ totalUnits }}</b> 件を表示中</span>
      </div>
    </div>

    <!-- Card List Area -->
    <div class="cards-scroll-wrapper">
      <div v-if="totalUnits > 0" class="cards-list">
        <div
          v-for="(unit, localIdx) in currentPageUnits"
          :key="unit.idx === -1 ? `tm-${startIndex + localIdx}` : `unit-${unit.idx}`"
          class="unit-card"
          :class="{
            'is-modified': isUnitModified(startIndex + localIdx),
            'is-tm': unit.idx === -1
          }"
        >
          <!-- Card Header -->
          <div class="unit-card-header">
            <div class="header-left">
              <a-tag
                :color="unit.idx === -1 ? 'orange' : 'arcoblue'"
                size="small"
                :class="{ 'clickable-tag': unit.idx >= 0 }"
                :title="unit.idx >= 0 ? 'クリックしてエディタの該当行へジャンプ' : '参照メモリ (TM)'"
                @click="unit.idx >= 0 && handleJumpToLine(unit.idx)"
              >
                <template v-if="unit.idx >= 0" #icon><icon-location /></template>
                {{ unit.idx === -1 ? 'TM' : `#${unit.idx}` }}
              </a-tag>

              <a-tag
                v-if="unit.idx >= 0"
                :color="unit.status === 'confirmed' ? 'green' : 'gray'"
                size="small"
              >
                {{ unit.status === 'confirmed' ? '確定済み' : '未確定' }}
              </a-tag>

              <a-tag v-if="isUnitModified(startIndex + localIdx)" color="gold" size="small">
                変更あり
              </a-tag>
            </div>

            <div v-if="unit.idx >= 0" class="header-right">
              <a-space size="mini">
                <a-button
                  v-if="isUnitModified(startIndex + localIdx)"
                  size="mini"
                  type="text"
                  status="warning"
                  @click="handleResetSingle(startIndex + localIdx)"
                  title="元の訳文に戻す"
                >
                  <template #icon><icon-undo /></template>
                  戻す
                </a-button>

                <a-button
                  v-if="isUnitModified(startIndex + localIdx)"
                  size="mini"
                  type="primary"
                  status="success"
                  @click="handleApplySingle(startIndex + localIdx)"
                  title="このセグメントのみ反映"
                >
                  <template #icon><icon-check /></template>
                  反映
                </a-button>

                <a-button
                  v-if="unit.status !== 'confirmed' || isUnitModified(startIndex + localIdx)"
                  size="mini"
                  type="outline"
                  status="success"
                  @click="handleConfirmSingle(startIndex + localIdx)"
                  title="このセグメントを確定"
                >
                  <template #icon><icon-check-circle /></template>
                  確定
                </a-button>
              </a-space>
            </div>
          </div>

          <!-- Vertical Content: Source -> Target -> Memo -->
          <div class="unit-card-body">
            <!-- Source (原文) -->
            <div class="segment-block src-block">
              <div class="block-label">
                <span class="dot dot-src"></span>
                <span>原文 (SRC)</span>
              </div>
              <div class="src-text" v-html="highlightText(unit.src || '', srcFilter)"></div>
            </div>

            <!-- Target (訳文) -->
            <div class="segment-block tgt-block">
              <div class="block-label">
                <span class="dot dot-tgt"></span>
                <span>訳文 (TGT)</span>
                <span v-if="unit.idx === -1" class="readonly-hint">(参照TM・読み取り専用)</span>
              </div>
              <a-textarea
                v-model="allTargetLines[startIndex + localIdx]"
                :readonly="unit.idx === -1"
                :auto-size="{ minRows: 1, maxRows: 8 }"
                :placeholder="unit.idx === -1 ? '' : '訳文を入力...'"
                class="tgt-textarea"
              />
            </div>

            <!-- Memo (メモが存在する場合に表示) -->
            <div v-if="unit.memo" class="segment-memo">
              <icon-edit style="font-size: 12px; opacity: 0.7; flex-shrink: 0;" />
              <span class="memo-text">{{ unit.memo }}</span>
            </div>
          </div>
        </div>
      </div>

      <a-empty v-else class="empty-state">
        <template #extra>
          <a-typography-text v-if="srcFilter || tgtFilter">
            {{ i18nStore.getText('searchTab', 'noUnitsMatch', { keyword: srcFilter || tgtFilter }) || `"${srcFilter || tgtFilter}" に一致するセグメントはありません` }}
          </a-typography-text>
          <a-typography-text v-else type="secondary">
            {{ i18nStore.getText('searchTab', 'enterKeywordsPrompt') || 'キーワードを入力してセグメントを抽出し、カード形式で個別に編集できます' }}
          </a-typography-text>
        </template>
      </a-empty>
    </div>
  </div>
</template>

<style scoped>
.filter-view {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.toolbar-row {
  margin-bottom: 8px;
  flex-shrink: 0;
}

.pagination-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px;
  margin-bottom: 8px;
  background-color: var(--vscode-sideBar-background, #1a1d2e);
  border-radius: 6px;
  border: 1px solid var(--vscode-widget-border, rgba(255, 255, 255, 0.08));
  flex-shrink: 0;
}

.pagination-left {
  display: flex;
  align-items: center;
}

.pagination-controls {
  display: flex;
  align-items: center;
  gap: 10px;
}

.pagination-info {
  display: flex;
  align-items: center;
}

.page-indicator {
  font-size: 12px;
  color: var(--vscode-descriptionForeground, rgba(255, 255, 255, 0.7));
}

.page-num {
  opacity: 0.6;
  font-size: 11px;
  margin-left: 4px;
}

.cards-scroll-wrapper {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 4px;
  display: flex;
  flex-direction: column;
}

.cards-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 16px;
}

.unit-card {
  background: var(--vscode-editor-background, #1e1e2e);
  border: 1px solid var(--vscode-widget-border, rgba(255, 255, 255, 0.12));
  border-radius: 6px;
  overflow: hidden;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.unit-card.is-modified {
  border-color: #f59e0b;
  box-shadow: 0 0 0 1px rgba(245, 158, 11, 0.25);
}

.unit-card.is-tm {
  opacity: 0.85;
}

.unit-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  background: var(--vscode-sideBarSectionHeader-background, rgba(255, 255, 255, 0.04));
  border-bottom: 1px solid var(--vscode-widget-border, rgba(255, 255, 255, 0.08));
  gap: 8px;
  flex-wrap: wrap;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 6px;
}

.header-right {
  display: flex;
  align-items: center;
}

.clickable-tag {
  cursor: pointer;
}

.clickable-tag:hover {
  opacity: 0.85;
}

.unit-card-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
}

.segment-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.block-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  color: var(--vscode-descriptionForeground, rgba(255, 255, 255, 0.65));
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  display: inline-block;
}

.dot-src {
  background-color: #60a5fa;
}

.dot-tgt {
  background-color: #34d399;
}

.readonly-hint {
  font-weight: normal;
  opacity: 0.7;
}

.src-text {
  padding: 6px 8px;
  border-radius: 4px;
  background: var(--vscode-textBlockQuote-background, rgba(255, 255, 255, 0.03));
  border: 1px solid var(--vscode-widget-border, rgba(255, 255, 255, 0.06));
  font-size: 13px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
  user-select: text;
}

.src-text :deep(mark.filter-hl) {
  background-color: rgba(250, 204, 21, 0.35);
  color: inherit;
  border-radius: 2px;
  padding: 0 2px;
}

.tgt-textarea {
  font-size: 13px;
  line-height: 1.5;
}

.segment-memo {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 5px 8px;
  border-radius: 4px;
  background: var(--vscode-editor-inactiveSelectionBackground, rgba(255, 255, 255, 0.04));
  border-left: 2px solid var(--vscode-textLink-foreground, #60a5fa);
  font-size: 12px;
  opacity: 0.85;
  white-space: pre-wrap;
  word-break: break-word;
}

.empty-state {
  margin: auto;
}
</style>
