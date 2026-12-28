<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import {
  IconPlus,
  IconDelete,
  IconUndo,
  IconCheckCircle,
  IconSearch,
  IconRefresh
} from '@arco-design/web-vue/es/icon';
import { useShWvStore } from '../store/shwv';
import { getVsCodeApi } from '../vscode';
import {
  createTermEditItems,
  isTermItemModified,
  buildTermPatch,
  type TermEditItem
} from '../../../src/utils/termPatch';

const shwvStore = useShWvStore();

const searchQuery = ref('');
const editItems = ref<TermEditItem[]>([]);
let newItemCounter = 0;

// ストアの terms が更新されたら編集バッファを再構築
const syncFromStore = () => {
  editItems.value = createTermEditItems(shwvStore.terms || []);
};

watch(() => shwvStore.terms, () => {
  syncFromStore();
}, { immediate: true, deep: true });

// フィルタされたカード一覧
const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return editItems.value;
  return editItems.value.filter(item => {
    const curSrc = (item.changedInto?.src ?? item.src).toLowerCase();
    const curTgt = (item.changedInto?.tgt ?? item.tgt).toLowerCase();
    return (
      curSrc.includes(q) ||
      curTgt.includes(q) ||
      item.src.toLowerCase().includes(q) ||
      item.tgt.toLowerCase().includes(q)
    );
  });
});

// 変更サマリー
const currentPatch = computed(() => buildTermPatch(editItems.value));
const pendingChangeCount = computed(() => {
  const p = currentPatch.value;
  return p.added.length + p.updated.length + p.deleted.length;
});

const getItemSrc = (item: TermEditItem) => item.changedInto?.src ?? item.src;
const getItemTgt = (item: TermEditItem) => item.changedInto?.tgt ?? item.tgt;

const updateItemSrc = (item: TermEditItem, val: string) => {
  const curTgt = getItemTgt(item);
  if (!item.isNew && val === item.src && curTgt === item.tgt) {
    item.changedInto = undefined;
  } else {
    item.changedInto = { src: val, tgt: curTgt };
  }
};

const updateItemTgt = (item: TermEditItem, val: string) => {
  const curSrc = getItemSrc(item);
  if (!item.isNew && curSrc === item.src && val === item.tgt) {
    item.changedInto = undefined;
  } else {
    item.changedInto = { src: curSrc, tgt: val };
  }
};

const handleAddTerm = () => {
  newItemCounter++;
  editItems.value.unshift({
    id: `new-term-${Date.now()}-${newItemCounter}`,
    src: '',
    tgt: '',
    isNew: true,
    isDeleted: false,
    changedInto: { src: '', tgt: '' }
  });
};

const handleToggleDelete = (item: TermEditItem) => {
  if (item.isNew) {
    editItems.value = editItems.value.filter(i => i.id !== item.id);
    return;
  }
  item.isDeleted = !item.isDeleted;
};

const handleResetItem = (item: TermEditItem) => {
  item.isDeleted = false;
  item.changedInto = undefined;
};

const handleDiscardAll = () => {
  syncFromStore();
};

const handleApplyChanges = () => {
  const patch = buildTermPatch(editItems.value);
  const total = patch.added.length + patch.updated.length + patch.deleted.length;
  if (total === 0) return;

  const vscode = getVsCodeApi();
  if (vscode) {
    vscode.postMessage({
      type: 'apply-term-changes',
      payload: JSON.parse(JSON.stringify(patch))
    });
  }
};
</script>

<template>
  <div class="term-editor-view">
    <div class="term-toolbar">
      <div class="toolbar-left">
        <a-input
          v-model="searchQuery"
          placeholder="用語を検索 (原文 / 訳文)..."
          allow-clear
          size="small"
          style="width: 240px;"
        >
          <template #prefix><icon-search /></template>
        </a-input>

        <a-button size="small" type="outline" @click="handleAddTerm">
          <template #icon><icon-plus /></template>
          用語を追加
        </a-button>
      </div>

      <div class="toolbar-right">
        <a-space size="small">
          <a-button
            v-if="pendingChangeCount > 0"
            size="small"
            type="outline"
            status="warning"
            @click="handleDiscardAll"
          >
            <template #icon><icon-undo /></template>
            変更を破棄
          </a-button>

          <a-button
            size="small"
            type="primary"
            status="success"
            :disabled="pendingChangeCount === 0"
            @click="handleApplyChanges"
          >
            <template #icon><icon-check-circle /></template>
            変更を反映 ({{ pendingChangeCount }})
          </a-button>
        </a-space>
      </div>
    </div>

    <div class="term-summary-bar">
      <span class="summary-total">進行中の用語: <b>{{ shwvStore.terms.length }}</b> 件</span>
      <span class="summary-note">※ project.json のみに保存され、01_REF の外部ファイルは変更されません</span>
      <div v-if="pendingChangeCount > 0" class="summary-badges">
        <a-tag v-if="currentPatch.added.length > 0" color="arcoblue" size="small">
          追加: +{{ currentPatch.added.length }}
        </a-tag>
        <a-tag v-if="currentPatch.updated.length > 0" color="gold" size="small">
          変更: {{ currentPatch.updated.length }}
        </a-tag>
        <a-tag v-if="currentPatch.deleted.length > 0" color="red" size="small">
          削除: -{{ currentPatch.deleted.length }}
        </a-tag>
      </div>
    </div>

    <div class="term-cards-scroll">
      <div v-if="filteredItems.length > 0" class="term-cards-list">
        <div
          v-for="(item, idx) in filteredItems"
          :key="item.id"
          class="term-card"
          :class="{
            'is-deleted': item.isDeleted,
            'is-new': item.isNew,
            'is-modified': !item.isDeleted && !item.isNew && isTermItemModified(item)
          }"
        >
          <div class="term-card-header">
            <div class="header-left">
              <a-tag v-if="item.isNew" color="arcoblue" size="small">新規</a-tag>
              <a-tag v-else size="small" color="gray">#{{ idx + 1 }}</a-tag>

              <a-tag v-if="item.isDeleted" color="red" size="small">削除予定</a-tag>
              <a-tag v-else-if="!item.isNew && isTermItemModified(item)" color="gold" size="small">変更あり</a-tag>
            </div>

            <div class="header-right">
              <a-space size="mini">
                <a-button
                  v-if="!item.isNew && (item.isDeleted || isTermItemModified(item))"
                  size="mini"
                  type="text"
                  status="warning"
                  @click="handleResetItem(item)"
                  title="この用語の変更を元に戻す"
                >
                  <template #icon><icon-undo /></template>
                  戻す
                </a-button>

                <a-button
                  size="mini"
                  :type="item.isDeleted ? 'outline' : 'text'"
                  :status="item.isDeleted ? 'normal' : 'danger'"
                  @click="handleToggleDelete(item)"
                  :title="item.isNew ? '新規追加を取り消す' : (item.isDeleted ? '削除を取り消す' : '削除フラグを付ける')"
                >
                  <template #icon>
                    <icon-refresh v-if="item.isDeleted" />
                    <icon-delete v-else />
                  </template>
                  {{ item.isNew ? '取消' : (item.isDeleted ? '削除取消' : '削除') }}
                </a-button>
              </a-space>
            </div>
          </div>

          <div class="term-card-body">
            <div class="field-block">
              <div class="field-label">
                <span class="dot dot-src"></span>
                <span>原文 (SRC)</span>
                <span v-if="!item.isNew && item.changedInto && item.changedInto.src !== item.src" class="orig-hint">
                  (元: {{ item.src }})
                </span>
              </div>
              <a-textarea
                :model-value="getItemSrc(item)"
                :disabled="item.isDeleted"
                :auto-size="{ minRows: 1, maxRows: 3 }"
                placeholder="原文の用語を入力..."
                @update:model-value="updateItemSrc(item, $event)"
              />
            </div>

            <div class="field-block">
              <div class="field-label">
                <span class="dot dot-tgt"></span>
                <span>訳文 (TGT)</span>
                <span v-if="!item.isNew && item.changedInto && item.changedInto.tgt !== item.tgt" class="orig-hint">
                  (元: {{ item.tgt }})
                </span>
              </div>
              <a-textarea
                :model-value="getItemTgt(item)"
                :disabled="item.isDeleted"
                :auto-size="{ minRows: 1, maxRows: 3 }"
                placeholder="訳文の用語を入力..."
                @update:model-value="updateItemTgt(item, $event)"
              />
            </div>
          </div>
        </div>
      </div>

      <a-empty v-else class="empty-state">
        <template #extra>
          <a-typography-text type="secondary">
            {{ searchQuery ? `"${searchQuery}" に一致する用語はありません` : 'project.json に登録されている進行中の用語はありません。「用語を追加」から登録できます。' }}
          </a-typography-text>
        </template>
      </a-empty>
    </div>
  </div>
</template>

<style scoped>
.term-editor-view {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow: hidden;
}

.term-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  flex-shrink: 0;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.term-summary-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 6px 10px;
  border-radius: 6px;
  background: var(--vscode-sideBar-background, rgba(255, 255, 255, 0.03));
  border: 1px solid var(--vscode-widget-border, rgba(255, 255, 255, 0.08));
  font-size: 12px;
  flex-shrink: 0;
}

.summary-note {
  color: var(--vscode-descriptionForeground, rgba(255, 255, 255, 0.6));
  font-size: 11px;
}

.summary-badges {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}

.term-cards-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 4px;
  display: flex;
  flex-direction: column;
}

.term-cards-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 16px;
}

.term-card {
  background: var(--vscode-editor-background, #1e1e2e);
  border: 1px solid var(--vscode-widget-border, rgba(255, 255, 255, 0.12));
  border-radius: 6px;
  overflow: hidden;
  transition: border-color 0.2s ease, opacity 0.2s ease;
}

.term-card.is-new {
  border-color: #3b82f6;
}

.term-card.is-modified {
  border-color: #f59e0b;
}

.term-card.is-deleted {
  border-color: #ef4444;
  opacity: 0.65;
}

.term-card.is-deleted .term-card-body {
  text-decoration: line-through;
}

.term-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  background: var(--vscode-sideBarSectionHeader-background, rgba(255, 255, 255, 0.04));
  border-bottom: 1px solid var(--vscode-widget-border, rgba(255, 255, 255, 0.08));
}

.header-left,
.header-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.term-card-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
}

.field-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field-label {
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

.orig-hint {
  font-weight: normal;
  opacity: 0.7;
  font-size: 11px;
}

.empty-state {
  margin: auto;
}
</style>
