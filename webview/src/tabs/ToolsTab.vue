<script setup lang="ts">
import { ref, computed } from 'vue';
import { useShWvStore } from '../store/shwv';
import { useI18nStore } from '../store/i18n';
import { DiffUtils, type DiffResult } from '../utils/diffUtils';
import { getVsCodeApi } from '../vscode';
import TermEditorView from '../components/TermEditorView.vue';
import GitSnapshotView from '../components/GitSnapshotView.vue';
import BatchProcessView from '../components/BatchProcessView.vue';
import {
  IconTool,
  IconPlayArrow,
  IconDelete,
  IconImport,
  IconLeft,
  IconRight,
  IconExclamationCircle,
  IconFile,
  IconFilter,
  IconSafe,
  IconCheckCircle,
  IconDownload,
  IconLocation,
  IconRefresh
} from '@arco-design/web-vue/es/icon';
import {
  checkAllUnits,
  restorePlaceholders,
} from '../../../modules/SheepComb/packages/core/src/qa/qaChecker';
import type { QaConfig, QaIssue, QaIssueType } from '../../../src/types/datatype';

const shwvStore = useShWvStore();
const i18nStore = useI18nStore();

const activeTab = ref('diff');
const diffMode = ref<'segment' | 'manual'>('segment');

function handleExportReviewHtml() {
  const vscode = getVsCodeApi();
  if (vscode) {
    vscode.postMessage({ type: 'shuttle-export-review-html' });
  }
}

function handleAutoReplace() {
  const vscode = getVsCodeApi();
  if (vscode) {
    vscode.postMessage({ type: 'shuttle-auto-replace' });
  }
}

// ==================== Virtual Merge Mode ====================
const droppedPatchUnits = ref<any[]>([]);
const droppedPatchTerms = ref<{ src: string; tgt: string }[]>([]);
const patchFileName = ref('');
const isDragging = ref(false);

function handleOpenMergeDialog() {
  const vscode = getVsCodeApi();
  if (vscode) {
    vscode.postMessage({ type: 'merge-patch-dialog' });
  }
}

function handleFileDrop(e: DragEvent) {
  isDragging.value = false;
  if (!e.dataTransfer || !e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
  const file = e.dataTransfer.files[0];
  if (!file.name.toLowerCase().endsWith('.json') && !file.name.toLowerCase().endsWith('.jsonl')) {
    return;
  }
  patchFileName.value = file.name;
  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const content = event.target?.result as string;
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) {
        droppedPatchUnits.value = parsed;
        droppedPatchTerms.value = [];
      } else if (parsed && typeof parsed === 'object') {
        if (parsed.body && (Array.isArray(parsed.body.units) || Array.isArray(parsed.body.terms))) {
          droppedPatchUnits.value = Array.isArray(parsed.body.units) ? parsed.body.units : [];
          droppedPatchTerms.value = Array.isArray(parsed.body.terms) ? parsed.body.terms : [];
        } else if (Array.isArray(parsed.units) || Array.isArray(parsed.terms)) {
          droppedPatchUnits.value = Array.isArray(parsed.units) ? parsed.units : [];
          droppedPatchTerms.value = Array.isArray(parsed.terms) ? parsed.terms : [];
        }
      }
    } catch (err) {
      console.error('Failed to parse dropped patch JSON', err);
    }
  };
  reader.readAsText(file);
}

function executeDroppedMerge() {
  if (droppedPatchUnits.value.length === 0 && droppedPatchTerms.value.length === 0) return;
  const vscode = getVsCodeApi();
  if (vscode) {
    vscode.postMessage({
      type: 'merge-patch-content',
      data: {
        units: JSON.parse(JSON.stringify(droppedPatchUnits.value)),
        terms: JSON.parse(JSON.stringify(droppedPatchTerms.value))
      }
    });
    droppedPatchUnits.value = [];
    droppedPatchTerms.value = [];
    patchFileName.value = '';
  }
}

function clearDroppedPatch() {
  droppedPatchUnits.value = [];
  droppedPatchTerms.value = [];
  patchFileName.value = '';
}

// ==================== Virtual Scope Dispatch Mode ====================
interface WorkerScopeItem {
  name: string;
  role: string;
  type: 'range' | 'files';
  range: string;
  files: string;
}

const workerList = ref<WorkerScopeItem[]>([
  { name: 'Translator_A', role: 'Translation', type: 'range', range: '0-50', files: '' },
  { name: 'Translator_B', role: 'Translation', type: 'range', range: '51-100', files: '' },
]);

function addWorker() {
  const nextNum = workerList.value.length + 1;
  workerList.value.push({
    name: `Translator_${String.fromCharCode(64 + nextNum)}`,
    role: 'Translation',
    type: 'range',
    range: '',
    files: ''
  });
}

function removeWorker(index: number) {
  workerList.value.splice(index, 1);
}

function splitEvenly(parts: number) {
  const total = shwvStore.units.length;
  if (total === 0 || parts <= 0) return;
  const chunkSize = Math.ceil(total / parts);
  const newWorkers: WorkerScopeItem[] = [];

  for (let i = 0; i < parts; i++) {
    const start = i * chunkSize;
    const end = Math.min((i + 1) * chunkSize - 1, total - 1);
    if (start >= total) break;
    newWorkers.push({
      name: `Translator_${String.fromCharCode(65 + i)}`,
      role: 'Translation',
      type: 'range',
      range: `${start}-${end}`,
      files: ''
    });
  }
  workerList.value = newWorkers;
}

function splitByFile() {
  const files = shwvStore.meta?.files || [];
  if (files.length === 0) return;
  const newWorkers: WorkerScopeItem[] = [];

  files.forEach((f, idx) => {
    const baseName = f.name.replace(/\.[^.]+$/, '');
    newWorkers.push({
      name: `Translator_${baseName || String.fromCharCode(65 + idx)}`,
      role: 'Translation',
      type: 'files',
      range: '',
      files: f.name
    });
  });
  workerList.value = newWorkers;
}

function executeGeneratePackages() {
  const assignments = workerList.value.map(w => ({
    name: w.name,
    role: w.role,
    range: w.type === 'range' ? w.range : undefined,
    files: w.type === 'files' ? w.files : undefined,
  }));
  const vscode = getVsCodeApi();
  if (vscode) {
    vscode.postMessage({
      type: 'generate-scoped-projects',
      data: { assignments }
    });
  }
}

// ==================== Global QA Checker Mode ====================
const qaConfig = ref<QaConfig>({
  check_numbers: true,
  check_tags: true,
  check_terms: true,
  check_consistency: true,
  check_unmodified_pe: true,
});
const qaIssues = ref<QaIssue[]>([]);
const hasRunQa = ref(false);
const selectedIssueFilter = ref<QaIssueType | 'Forbidden' | 'ALL'>('ALL');

function isForbiddenIssue(issue: QaIssue): boolean {
  return issue.issue_type === 'Term' && issue.message.startsWith('Forbidden term used');
}

function doRunQa() {
  if (!shwvStore.units || shwvStore.units.length === 0) return;
  qaIssues.value = checkAllUnits(shwvStore.units, qaConfig.value);
  hasRunQa.value = true;
}

function escapeCsv(val: string | number | undefined | null): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function doExportQaReportCsv() {
  if (qaIssues.value.length === 0) return;
  const headers = ['Line', 'IssueType', 'Message', 'Source', 'Target'];
  const rows = qaIssues.value.map(issue => {
    const preview = getQaUnitPreview(issue.idx);
    return [
      escapeCsv(issue.idx),
      escapeCsv(issue.issue_type),
      escapeCsv(issue.message),
      escapeCsv(preview?.src || ''),
      escapeCsv(preview?.tgt || '')
    ].join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'qa_issues.csv';
  a.click();
  URL.revokeObjectURL(url);
}

function doExportQaReportJson() {
  if (qaIssues.value.length === 0) return;
  const jsonStr = JSON.stringify(qaIssues.value, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'qa_issues.json';
  a.click();
  URL.revokeObjectURL(url);
}

const qaCounts = computed(() => {
  const counts: Record<string, number> = { Number: 0, Tag: 0, Term: 0, Forbidden: 0, Consistency: 0, UnmodifiedPe: 0 };
  for (const issue of qaIssues.value) {
    if (isForbiddenIssue(issue)) {
      counts.Forbidden++;
    }
    counts[issue.issue_type] = (counts[issue.issue_type] || 0) + 1;
  }
  return counts;
});

const filteredQaIssues = computed(() => {
  if (selectedIssueFilter.value === 'ALL') {
    return qaIssues.value;
  }
  if (selectedIssueFilter.value === 'Forbidden') {
    return qaIssues.value.filter(isForbiddenIssue);
  }
  return qaIssues.value.filter(issue => issue.issue_type === selectedIssueFilter.value);
});

function getQaUnitPreview(idx: number) {
  const u = shwvStore.units.find(unit => unit.idx === idx);
  if (!u) return null;
  return {
    src: restorePlaceholders(u.src, u.placeholders),
    tgt: restorePlaceholders(u.tgt, u.placeholders),
  };
}

function jumpToQaSegment(idx: number) {
  shwvStore.crtPos = idx;
  if (vscode) {
    vscode.postMessage({ type: 'goto-line', data: { line: idx } });
  }
}

// ==================== Segment TM Target Diff Mode ====================
const currentUnit = computed(() => shwvStore.crtUnit);
const currentUnitIdx = computed(() => currentUnit.value?.idx ?? shwvStore.crtPos);

const currentTargetText = computed(() => {
  if (!currentUnit.value) return '';
  return currentUnit.value.tgt || '';
});

function prevSegment() {
  if (shwvStore.crtPos > 1) {
    shwvStore.crtPos--;
    if (vscode) vscode.postMessage({ type: 'goto-line', data: { line: shwvStore.crtPos } });
  }
}

function nextSegment() {
  if (shwvStore.crtPos < shwvStore.units.length) {
    shwvStore.crtPos++;
    if (vscode) vscode.postMessage({ type: 'goto-line', data: { line: shwvStore.crtPos } });
  }
}

interface TmDiffItem {
  idx: number;
  file?: string;
  sourceRatio: number;
  sourceText: string;
  sourceDiffHtml: string;
  tmTarget: string;
  targetRatio: number;
  targetDiffHtml: string;
  isRatioMismatch: boolean;
}

const tmDiffList = computed<TmDiffItem[]>(() => {
  const unit = currentUnit.value;
  if (!unit || !unit.ref || !unit.ref.tms || unit.ref.tms.length === 0) {
    return [];
  }
  const curTgt = currentTargetText.value;

  return unit.ref.tms.map(tm => {
    const srcRatio = tm.ratio || 0;
    const tmTgt = tm.tgt || '';
    // 訳文同士（TM訳文 vs 現在の訳文）の類似度と差分を計算
    const tgtRatio = DiffUtils.getRatio(tmTgt, curTgt);
    const tgtDiffHtml = DiffUtils.getDiffHtml(tmTgt, curTgt);
    // 原文一致率が高率 (>=80%) なのに 訳文一致率が低い (<60%) 場合の警告判定
    const isRatioMismatch = srcRatio >= 80 && tgtRatio < 60;
    // 原文差分 (翻訳タブ同様に tm.diff を優先し、なければ DiffUtils で生成)
    const srcDiff = tm.diff || (unit.src && tm.src ? DiffUtils.getDiffHtml(tm.src, unit.src) : (tm.src || ''));

    return {
      idx: tm.idx,
      file: tm.file || 'TM',
      sourceRatio: srcRatio,
      sourceText: tm.src,
      sourceDiffHtml: srcDiff,
      tmTarget: tmTgt,
      targetRatio: tgtRatio,
      targetDiffHtml: tgtDiffHtml,
      isRatioMismatch
    };
  });
});

// 初期訳文 (pre) と現在の訳文 (tgt) の比較 (preが原文srcと同一でない場合のみ)
const preTargetDiff = computed(() => {
  const unit = currentUnit.value;
  if (!unit || !unit.pre || unit.pre === unit.src) return null;
  const curTgt = currentTargetText.value;
  if (unit.pre === curTgt) return null;

  return {
    preText: unit.pre,
    curText: curTgt,
    targetRatio: DiffUtils.getRatio(unit.pre, curTgt),
    targetDiffHtml: DiffUtils.getDiffHtml(unit.pre, curTgt)
  };
});

function getRatioTagColor(ratio: number): string {
  if (ratio >= 90) return 'green';
  if (ratio >= 70) return 'orange';
  return 'red';
}

// ==================== Manual Target Text Diff Mode ====================
const oldText = ref('');
const newText = ref('');
const batchDiff = ref<DiffResult[]>([]);
const isChecked = ref(false);
const showOnlyDiff = ref(false);

function runLineDiff() {
  const olds = oldText.value.split('\n');
  const news = newText.value.split('\n');
  const maxLines = Math.max(olds.length, news.length);
  const results: DiffResult[] = [];

  for (let i = 0; i < maxLines; i++) {
    const s = olds[i] || '';
    const t = news[i] || '';
    const hasDiff = s !== t;
    const d = DiffUtils.getDiffHtml(s, t);
    const ratio = DiffUtils.getRatio(s, t);

    results.push({
      lineNo: i + 1,
      s,
      t,
      d,
      ratio,
      hasDiff
    });
  }
  batchDiff.value = results;
  isChecked.value = true;
}

function runBlockDiff() {
  const s = oldText.value;
  const t = newText.value;
  const hasDiff = s !== t;
  const d = DiffUtils.getDiffHtml(s, t);
  const ratio = DiffUtils.getRatio(s, t);

  batchDiff.value = [
    {
      lineNo: 1,
      s,
      t,
      d,
      ratio,
      hasDiff
    }
  ];
  isChecked.value = true;
}

function importFromDocument() {
  if (!shwvStore.units || shwvStore.units.length === 0) return;

  oldText.value = shwvStore.units.map(u => {
    const tmTgt = u.ref?.tms?.[0]?.tgt;
    if (tmTgt) return tmTgt;
    if (u.pre && u.pre !== u.src) return u.pre;
    return '';
  }).join('\n');

  newText.value = shwvStore.units.map(u => u.tgt || '').join('\n');
}

function clearManualDiff() {
  oldText.value = '';
  newText.value = '';
  batchDiff.value = [];
  isChecked.value = false;
}

const filteredBatchDiff = computed(() => {
  if (showOnlyDiff.value) {
    return batchDiff.value.filter(item => item.hasDiff);
  }
  return batchDiff.value;
});
</script>

<template>
  <div id="tools-tab">
    <div class="header">
      <a-space align="center">
        <icon-tool :style="{ fontSize: '24px', marginRight: '8px' }" />
        <a-typography-title :heading="4" style="margin: 0">
          {{ i18nStore.getText('toolsTab', 'title') || 'ツール' }}
        </a-typography-title>
      </a-space>
    </div>

    <a-divider style="margin: 16px 0;" />

    <a-tabs
      position="left"
      :active-key="shwvStore.toolsSubTab"
      @change="(k: any) => shwvStore.setToolsSubTab(String(k))"
      style="flex: 1; min-height: 0;"
    >
      <!-- 1. Diff Subtab (訳文差分検証) -->
      <a-tab-pane key="diff" :title="i18nStore.getText('toolsTab', 'diffSubtab') || '差分'">
        <div class="pane-content">
          <div style="margin-bottom: 16px;">
            <a-radio-group v-model="diffMode" type="button" size="medium">
              <a-radio value="segment">セグメント訳文 vs TM訳文 差分検証</a-radio>
              <a-radio value="manual">手動訳文テキスト差分</a-radio>
            </a-radio-group>
          </div>

          <!-- Mode A: Segment TM Target Diff & Ratio -->
          <div v-if="diffMode === 'segment'" class="segment-diff-container">
            <a-card :bordered="false" class="tools-card" style="margin-bottom: 16px;">
              <template #title>
                <div class="segment-header-title">
                  <a-tag color="arcoblue">Segment #{{ currentUnitIdx }} / {{ shwvStore.units.length }}</a-tag>
                  <span v-if="currentUnit?.idx !== undefined" style="margin-left: 8px; font-size: 12px; color: var(--color-text-3);">
                    (ID: {{ currentUnit.idx }})
                  </span>
                </div>
              </template>
              <template #extra>
                <a-button-group size="small">
                  <a-button :disabled="shwvStore.crtPos <= 1" @click="prevSegment">
                    <template #icon><icon-left /></template> 前の行
                  </a-button>
                  <a-button :disabled="shwvStore.crtPos >= shwvStore.units.length" @click="nextSegment">
                    次の行 <template #icon><icon-right /></template>
                  </a-button>
                </a-button-group>
              </template>

              <div v-if="currentUnit" class="current-segment-info">
                <div class="info-row">
                  <span class="info-label">原文 (Source):</span>
                  <span class="info-text">{{ currentUnit.src || '(なし)' }}</span>
                </div>
                <div class="info-row" style="margin-top: 8px;">
                  <span class="info-label">現在の訳文 (Target):</span>
                  <span class="info-text highlight-target">{{ currentTargetText || '(未入力)' }}</span>
                </div>
              </div>
              <a-empty v-else description="データが読み込まれていません" />
            </a-card>

            <!-- 初期訳文 (pre) との差分表示（存在する時のみ） -->
            <a-card v-if="preTargetDiff" title="初期適用訳文 (pre) と現在の訳文の差分" :bordered="false" class="tools-card" style="margin-bottom: 16px;">
              <div style="font-size: 13px; margin-bottom: 8px;">
                訳文一致率: <a-tag size="small" :color="getRatioTagColor(preTargetDiff.targetRatio)">{{ preTargetDiff.targetRatio }}%</a-tag>
              </div>
              <div class="diff-html" v-html="preTargetDiff.targetDiffHtml"></div>
            </a-card>

            <!-- 各TM訳文との訳文差分比較 (縦並びカード形式) -->
            <a-card title="TM訳文との差分・類似度比較 (TM Target Diff & Target Ratio)" :bordered="false" class="tools-card">
              <div v-if="tmDiffList.length === 0" style="padding: 16px; text-align: center;">
                <a-empty description="このセグメントに該当するTM参照データ（ref.tms）がありません" />
              </div>

              <!-- サイドバー等のナロー画面に対応した3行1セットのリスト構造 -->
              <div v-else class="tm-diff-list">
                <div v-for="(record, index) in tmDiffList" :key="index" class="tm-diff-item">
                  <!-- 行1: 参照相手のIDX/ファイル情報 & 原文一致率 vs 訳文一致率 -->
                  <div class="item-header">
                    <span class="item-title">
                      <icon-file /> <strong>{{ record.file }}</strong> (TM #{{ record.idx }})
                    </span>
                    <span class="item-ratios">
                      原文一致率: <a-tag size="small" :color="getRatioTagColor(record.sourceRatio)">{{ record.sourceRatio }}%</a-tag>
                      <span class="ratio-vs">vs</span>
                      訳文一致率: <a-tag size="small" :color="getRatioTagColor(record.targetRatio)" style="font-weight: bold;">{{ record.targetRatio }}%</a-tag>
                      <a-tag v-if="record.isRatioMismatch" color="red" size="small" style="margin-left: 4px;">
                        <template #icon><icon-exclamation-circle /></template> 要点検
                      </a-tag>
                    </span>
                  </div>

                  <!-- 行: 原文差分 (TM Source Diff) -->
                  <div class="item-row">
                    <span class="row-label">原文差分 (TM Source):</span>
                    <div class="row-value diff-html" v-html="record.sourceDiffHtml || record.sourceText"></div>
                  </div>

                  <!-- 行2: 参照訳 (TM Target Text) -->
                  <div class="item-row" style="margin-top: 6px;">
                    <span class="row-label">参照訳 (TM Target):</span>
                    <div class="row-value text-preview">{{ record.tmTarget }}</div>
                  </div>

                  <!-- 行3: 参照訳との差分 (Diff with TM Target Text) -->
                  <div class="item-row" style="margin-top: 6px;">
                    <span class="row-label">参照訳との差分:</span>
                    <div class="row-value diff-html" v-html="record.targetDiffHtml"></div>
                  </div>
                </div>
              </div>
            </a-card>
          </div>

          <!-- Mode B: Manual Target Text Diff -->
          <div v-else class="manual-diff-container">
            <a-card title="訳文テキスト入力差分比較" :bordered="false" class="tools-card" style="margin-bottom: 16px;">
              <a-row :gutter="[16, 16]">
                <a-col :xs="24" :sm="12">
                  <div style="font-weight: 600; margin-bottom: 8px;">比較元訳文 (旧訳文 / TM訳文):</div>
                  <a-textarea v-model="oldText" placeholder="比較元の訳文テキストを入力..." :auto-size="{ minRows: 4, maxRows: 8 }" />
                </a-col>
                <a-col :xs="24" :sm="12">
                  <div style="font-weight: 600; margin-bottom: 8px;">比較先訳文 (現在の訳文 / 修正後):</div>
                  <a-textarea v-model="newText" placeholder="比較先の訳文テキストを入力..." :auto-size="{ minRows: 4, maxRows: 8 }" />
                </a-col>
              </a-row>

              <div style="margin-top: 16px;" class="action-bar">
                <a-space wrap>
                  <a-button type="primary" @click="runLineDiff">
                    <template #icon><icon-play-arrow /></template> 行単位訳文チェック
                  </a-button>
                  <a-button type="outline" @click="runBlockDiff">
                    <template #icon><icon-play-arrow /></template> 全体ブロック訳文チェック
                  </a-button>
                  <a-button type="secondary" @click="importFromDocument">
                    <template #icon><icon-import /></template> 現在の文書から訳文を読み込み
                  </a-button>
                  <a-button type="outline" status="danger" @click="clearManualDiff">
                    <template #icon><icon-delete /></template> クリア
                  </a-button>
                </a-space>
              </div>
            </a-card>

            <a-card v-if="isChecked" title="訳文差分・類似度 (Target Ratio) 結果" :bordered="false" class="tools-card">
              <template #extra>
                <a-checkbox v-model="showOnlyDiff">
                  <template #icon><icon-filter /></template> 差分ありのみ表示 ({{ batchDiff.filter(i => i.hasDiff).length }} / {{ batchDiff.length }})
                </a-checkbox>
              </template>

              <!-- ナロー画面でも読みやすいリストカード表示 -->
              <div class="manual-diff-list">
                <div v-for="record in filteredBatchDiff" :key="record.lineNo" class="manual-diff-item">
                  <div class="item-header">
                    <span class="item-title"># 行 {{ record.lineNo }}</span>
                    <span class="item-ratios">
                      訳文一致率: <a-tag size="small" :color="getRatioTagColor(record.ratio)">{{ record.ratio }}%</a-tag>
                    </span>
                  </div>
                  <div class="item-row">
                    <span class="row-label">比較元 (旧訳文):</span>
                    <div class="row-value text-preview">{{ record.s }}</div>
                  </div>
                  <div class="item-row" style="margin-top: 4px;">
                    <span class="row-label">比較先 (新訳文):</span>
                    <div class="row-value text-preview">{{ record.t }}</div>
                  </div>
                  <div class="item-row" style="margin-top: 6px;">
                    <span class="row-label">訳文差分:</span>
                    <div class="row-value diff-html" v-html="record.d"></div>
                  </div>
                </div>
              </div>
            </a-card>
          </div>
        </div>
      </a-tab-pane>

      <!-- 2. Review HTML Export Subtab -->
      <a-tab-pane key="review" :title="i18nStore.getText('toolsTab', 'reviewSubtab') || 'レビュー'">
        <div class="pane-content">
          <a-card :title="i18nStore.getText('toolsTab', 'exportReviewHtmlCard') || 'レビュー用HTML出力'" :bordered="false" class="tools-card">
            <a-typography-paragraph type="secondary" style="font-size: 13px; margin-bottom: 16px;">
              {{ i18nStore.getText('toolsTab', 'exportReviewHtmlHelp') || '登録用語がハイライトされ段落が再構成された静的HTML (Review_Terms.html) を出力します。ブラウザで安全に全件レビューや印刷が可能です。' }}
            </a-typography-paragraph>
            <a-button type="primary" status="success" size="large" @click="handleExportReviewHtml">
              <template #icon><icon-file /></template>
              {{ i18nStore.getText('toolsTab', 'exportReviewHtmlBtn') || 'レビュー用HTMLを出力' }}
            </a-button>
          </a-card>
        </div>
      </a-tab-pane>

      <!-- 3. QA Subtab (QA 品質チェック) -->
      <a-tab-pane key="qa" :title="i18nStore.getText('toolsTab', 'qaSubtab') || 'QA'">
        <div class="pane-content">
          <!-- Configuration Card -->
          <a-card :bordered="false" class="tools-card" style="margin-bottom: 16px;">
            <template #title>
              <div style="display: flex; align-items: center; gap: 8px;">
                <icon-safe style="color: var(--color-primary-light-4); font-size: 18px;" />
                <span>{{ i18nStore.getText('toolsTab', 'qaTitle') || 'QA (品質チェック)' }}</span>
              </div>
            </template>

            <a-typography-paragraph type="secondary" style="font-size: 13px; margin-bottom: 16px;">
              {{ i18nStore.getText('toolsTab', 'qaHelp') || '全セグメントの品質チェック（数字、タグ、用語集、整合性、PE修正漏れ）を一括実行します。' }}
            </a-typography-paragraph>

            <div class="qa-config-grid">
              <a-checkbox v-model="qaConfig.check_numbers">
                {{ i18nStore.getText('toolsTab', 'qaCheckNumbers') || '数字不一致' }}
              </a-checkbox>
              <a-checkbox v-model="qaConfig.check_tags">
                {{ i18nStore.getText('toolsTab', 'qaCheckTags') || 'タグ / プレースホルダー' }}
              </a-checkbox>
              <a-checkbox v-model="qaConfig.check_terms">
                {{ i18nStore.getText('toolsTab', 'qaCheckTerms') || '用語集 (TB) 含有 / 禁止用語' }}
              </a-checkbox>
              <a-checkbox v-model="qaConfig.check_consistency">
                {{ i18nStore.getText('toolsTab', 'qaCheckConsistency') || '整合性 (100%一致行)' }}
              </a-checkbox>
              <a-checkbox v-model="qaConfig.check_unmodified_pe">
                {{ i18nStore.getText('toolsTab', 'qaCheckUnmodifiedPe') || 'PE修正漏れ (未編集の下訳)' }}
              </a-checkbox>
            </div>

            <div style="margin-top: 16px;">
              <a-space wrap>
                <a-button type="primary" :disabled="!shwvStore.units || shwvStore.units.length === 0" @click="doRunQa">
                  <template #icon><icon-safe /></template>
                  {{ i18nStore.getText('toolsTab', 'qaRunBtn') || 'QAチェック実行' }}
                </a-button>
                <a-button v-if="qaIssues.length > 0" type="outline" status="success" @click="doExportQaReportCsv">
                  <template #icon><icon-download /></template>
                  {{ i18nStore.getText('toolsTab', 'qaExportReportCsvBtn') || 'QAレポート (CSV)' }}
                </a-button>
                <a-button v-if="qaIssues.length > 0" type="outline" @click="doExportQaReportJson">
                  <template #icon><icon-download /></template>
                  {{ i18nStore.getText('toolsTab', 'qaExportReportJsonBtn') || 'QAレポート (JSON)' }}
                </a-button>
              </a-space>
            </div>
          </a-card>

          <!-- Results Card -->
          <a-card :bordered="false" class="tools-card">
            <template #title>
              <div style="display: flex; align-items: center; justify-content: space-between;">
                <span>QA 検証結果</span>
                <a-tag v-if="hasRunQa" :color="qaIssues.length > 0 ? 'orange' : 'green'" size="small">
                  {{ qaIssues.length > 0 ? `${qaIssues.length} 件の問題` : 'パス (0 件)' }}
                </a-tag>
              </div>
            </template>

            <!-- State 1: Before Run -->
            <div v-if="!hasRunQa" style="padding: 24px 0; text-align: center;">
              <a-empty :description="i18nStore.getText('toolsTab', 'qaEmptyPrompt') || '「QAチェック実行」ボタンをクリックすると、全セグメントの検証結果がここに表示されます。'" />
            </div>

            <!-- State 2: Passed with 0 errors -->
            <div v-else-if="qaIssues.length === 0" class="qa-pass-banner">
              <icon-check-circle style="font-size: 32px; color: #52c41a; margin-right: 12px; flex-shrink: 0;" />
              <div>
                <div style="font-weight: 700; font-size: 15px; color: #52c41a;">
                  {{ i18nStore.getText('toolsTab', 'qaPassTitle') || 'すべてチェックをクリアしました！' }}
                </div>
                <div style="font-size: 13px; color: var(--color-text-3); margin-top: 4px;">
                  {{ i18nStore.getText('toolsTab', 'qaPassDesc') || '数字、タグ、用語集、100%一致行の整合性、PE修正漏れに問題は見つかりませんでした。' }}
                </div>
              </div>
            </div>

            <!-- State 3: Issues Found -->
            <div v-else class="qa-results-container">
              <!-- Summary Filter Chips -->
              <div class="qa-summary-chips">
                <div class="qa-chip" :class="{ active: selectedIssueFilter === 'ALL' }" @click="selectedIssueFilter = 'ALL'">
                  <span>合計</span>
                  <strong>{{ qaIssues.length }}</strong>
                </div>
                <div class="qa-chip chip-number" :class="{ active: selectedIssueFilter === 'Number' }" @click="selectedIssueFilter = 'Number'">
                  <span>数字</span>
                  <strong>{{ qaCounts.Number }}</strong>
                </div>
                <div class="qa-chip chip-tag" :class="{ active: selectedIssueFilter === 'Tag' }" @click="selectedIssueFilter = 'Tag'">
                  <span>タグ</span>
                  <strong>{{ qaCounts.Tag }}</strong>
                </div>
                <div class="qa-chip chip-term" :class="{ active: selectedIssueFilter === 'Term' }" @click="selectedIssueFilter = 'Term'">
                  <span>{{ i18nStore.getText('toolsTab', 'qaChipTerm') || '用語' }}</span>
                  <strong>{{ qaCounts.Term }}</strong>
                </div>
                <div class="qa-chip chip-forbidden" :class="{ active: selectedIssueFilter === 'Forbidden' }" @click="selectedIssueFilter = 'Forbidden'">
                  <span>{{ i18nStore.getText('toolsTab', 'qaChipForbidden') || '禁止用語' }}</span>
                  <strong>{{ qaCounts.Forbidden }}</strong>
                </div>
                <div class="qa-chip chip-consistency" :class="{ active: selectedIssueFilter === 'Consistency' }" @click="selectedIssueFilter = 'Consistency'">
                  <span>整合性</span>
                  <strong>{{ qaCounts.Consistency }}</strong>
                </div>
                <div class="qa-chip chip-unmodifiedpe" :class="{ active: selectedIssueFilter === 'UnmodifiedPe' }" @click="selectedIssueFilter = 'UnmodifiedPe'">
                  <span>PE修正漏れ</span>
                  <strong>{{ qaCounts.UnmodifiedPe }}</strong>
                </div>
              </div>

              <!-- Issue Items List -->
              <div class="qa-issue-list">
                <div v-for="(issue, idx) in filteredQaIssues" :key="idx" class="qa-issue-item">
                  <div class="qa-item-header">
                    <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                      <a-tag color="gray" size="small" style="font-family: monospace; font-weight: bold;">
                        #{{ issue.idx }}
                      </a-tag>
                      <span v-if="isForbiddenIssue(issue)" class="qa-type-badge forbidden">Forbidden</span>
                      <span v-else :class="['qa-type-badge', issue.issue_type.toLowerCase()]">{{ issue.issue_type }}</span>
                      <span :class="['qa-item-msg', { 'forbidden-msg': isForbiddenIssue(issue) }]">{{ issue.message }}</span>
                    </div>
                    <a-button size="mini" type="text" @click="jumpToQaSegment(issue.idx)">
                      <template #icon><icon-location /></template>
                      {{ i18nStore.getText('toolsTab', 'qaJumpToLine') || 'この行を表示' }}
                    </a-button>
                  </div>

                  <!-- Source & Target Segment Previews -->
                  <div v-if="getQaUnitPreview(issue.idx)" class="qa-item-preview">
                    <div class="preview-row">
                      <span class="preview-label">原文:</span>
                      <span class="preview-val">{{ getQaUnitPreview(issue.idx)?.src }}</span>
                    </div>
                    <div class="preview-row" style="margin-top: 4px;">
                      <span class="preview-label">訳文:</span>
                      <span class="preview-val preview-target">{{ getQaUnitPreview(issue.idx)?.tgt || '(未入力)' }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </a-card>
        </div>
      </a-tab-pane>

      <!-- 4. Batch Processing Subtab (一括処理 / TM一括適用) -->
      <a-tab-pane key="batch" :title="i18nStore.getText('toolsTab', 'batchSubtab') || '一括処理'">
        <div class="pane-content">
          <BatchProcessView />
        </div>
      </a-tab-pane>

      <!-- 5. Auto Replacement Subtab (自動置換) -->
      <a-tab-pane key="replace" :title="i18nStore.getText('toolsTab', 'autoReplaceSubtab') || '自動置換'">
        <div class="pane-content">
          <a-card :bordered="false" class="tools-card" style="margin-bottom: 16px;">
            <template #title>
              <div style="display: flex; align-items: center; gap: 8px;">
                <icon-refresh style="color: var(--color-primary-light-4); font-size: 18px;" />
                <span>{{ i18nStore.getText('toolsTab', 'autoReplaceCard') || '自動置換 (ログ適用)' }}</span>
              </div>
            </template>
            <a-typography-paragraph type="secondary" style="font-size: 13px; margin-bottom: 16px;">
              {{ i18nStore.getText('toolsTab', 'autoReplaceHelp') || 'Working/01_REF/auto_replace_log.jsonl に記録された置換ルールを現在の翻訳対象（tgt）へ一括適用します。' }}
            </a-typography-paragraph>
            <a-button type="primary" status="success" @click="handleAutoReplace">
              <template #icon><icon-refresh /></template>
              {{ i18nStore.getText('toolsTab', 'autoReplaceBtn') || '自動置換ログを適用' }}
            </a-button>
          </a-card>
        </div>
      </a-tab-pane>

      <!-- 5. Virtual Scope Dispatch Subtab (仮想スコープ分担設定・配布出力) -->
      <a-tab-pane key="scope" :title="i18nStore.getText('toolsTab', 'scopeSubtab') || 'スコープ分担'">
        <div class="pane-content">
          <a-card :bordered="false" class="tools-card" style="margin-bottom: 16px;">
            <template #title>
              <div style="display: flex; align-items: center; gap: 8px;">
                <icon-tool style="color: var(--color-primary-light-4); font-size: 18px;" />
                <span>{{ i18nStore.getText('toolsTab', 'scopeTitle') || '仮想スコープ分担（担当者パッケージ出力）' }}</span>
              </div>
            </template>

            <a-typography-paragraph type="secondary" style="font-size: 13px; margin-bottom: 16px;">
              {{ i18nStore.getText('toolsTab', 'scopeHelp') || '本体 project.json の構造を壊すことなく、担当者ごとにスコープ（行範囲やファイル）を割り当てた配布用パッケージ（Working/99_MANAGE/<担当者名>/）を一括出力します。' }}
            </a-typography-paragraph>

            <!-- Quick Auto-Split Buttons -->
            <div style="margin-bottom: 16px;">
              <a-space wrap>
                <a-button type="outline" size="small" @click="splitEvenly(2)">
                  {{ i18nStore.getText('toolsTab', 'scopeSplitEvenBtn', { n: 2 }) || '2人で均等分割' }}
                </a-button>
                <a-button type="outline" size="small" @click="splitEvenly(3)">
                  {{ i18nStore.getText('toolsTab', 'scopeSplitEvenBtn', { n: 3 }) || '3人で均等分割' }}
                </a-button>
                <a-button type="outline" size="small" @click="splitEvenly(4)">
                  {{ i18nStore.getText('toolsTab', 'scopeSplitEvenBtn', { n: 4 }) || '4人で均等分割' }}
                </a-button>
                <a-button type="outline" size="small" :disabled="!shwvStore.meta?.files || shwvStore.meta.files.length === 0" @click="splitByFile">
                  <template #icon><icon-file /></template>
                  {{ i18nStore.getText('toolsTab', 'scopeSplitByFileBtn') || 'ファイルごとに分割' }}
                </a-button>
                <a-button type="secondary" size="small" @click="addWorker">
                  <template #icon><icon-import /></template>
                  {{ i18nStore.getText('toolsTab', 'scopeAddBtn') || '担当者を追加' }}
                </a-button>
              </a-space>
            </div>

            <!-- Worker List Table -->
            <div class="worker-table-container">
              <table class="worker-table">
                <thead>
                  <tr>
                    <th style="width: 25%;">{{ i18nStore.getText('toolsTab', 'scopeColName') || '担当者名' }}</th>
                    <th style="width: 20%;">{{ i18nStore.getText('toolsTab', 'scopeColRole') || 'ロール' }}</th>
                    <th style="width: 20%;">{{ i18nStore.getText('toolsTab', 'scopeColType') || '種別' }}</th>
                    <th style="width: 25%;">{{ i18nStore.getText('toolsTab', 'scopeColTarget') || '担当範囲' }}</th>
                    <th style="width: 10%; text-align: center;">操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(worker, idx) in workerList" :key="idx">
                    <td>
                      <a-input v-model="worker.name" size="small" placeholder="Translator_A" />
                    </td>
                    <td>
                      <a-select v-model="worker.role" size="small" :options="['Translation', 'Review', 'Proofread', 'Extract']" allow-create />
                    </td>
                    <td>
                      <a-select v-model="worker.type" size="small">
                        <a-option value="range">{{ i18nStore.getText('toolsTab', 'scopeTypeRange') || '行範囲' }}</a-option>
                        <a-option value="files">{{ i18nStore.getText('toolsTab', 'scopeTypeFiles') || 'ファイル' }}</a-option>
                      </a-select>
                    </td>
                    <td>
                      <a-input v-if="worker.type === 'range'" v-model="worker.range" size="small" placeholder="例: 0-50, 80-100" />
                      <a-input v-else v-model="worker.files" size="small" placeholder="例: Chapter1.xlsx" />
                    </td>
                    <td style="text-align: center;">
                      <a-button size="mini" status="danger" type="text" @click="removeWorker(idx)">
                        <template #icon><icon-delete /></template>
                      </a-button>
                    </td>
                  </tr>
                  <tr v-if="workerList.length === 0">
                    <td colspan="5" style="text-align: center; color: var(--color-text-3); padding: 16px;">
                      担当者が設定されていません。「担当者を追加」または「均等分割」をクリックしてください。
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div style="margin-top: 20px;">
              <a-button type="primary" status="success" size="large" :disabled="workerList.length === 0" @click="executeGeneratePackages">
                <template #icon><icon-download /></template>
                {{ i18nStore.getText('toolsTab', 'scopeGenerateBtn') || '担当者パッケージを出力 (Working/99_MANAGE)' }}
              </a-button>
            </div>
          </a-card>
        </div>
      </a-tab-pane>

      <!-- 5. Virtual Merge Subtab (仮想マージ・成果物統合) -->
      <a-tab-pane key="merge" :title="i18nStore.getText('toolsTab', 'mergeSubtab') || 'マージ'">
        <div class="pane-content">
          <a-card :bordered="false" class="tools-card" style="margin-bottom: 16px;">
            <template #title>
              <div style="display: flex; align-items: center; gap: 8px;">
                <icon-import style="color: var(--color-primary-light-4); font-size: 18px;" />
                <span>{{ i18nStore.getText('toolsTab', 'mergeTitle') || '仮想マージ（成果物パッチ統合）' }}</span>
              </div>
            </template>

            <a-typography-paragraph type="secondary" style="font-size: 13px; margin-bottom: 16px;">
              {{ i18nStore.getText('toolsTab', 'mergeHelp') || '他の作業者や外部から受け取った担当範囲のパッチファイル（JSON）を、idx に基づいて本体 project.json へ安全かつ高速にマージします。' }}
            </a-typography-paragraph>

            <div style="margin-bottom: 16px;">
              <a-button type="primary" size="medium" @click="handleOpenMergeDialog">
                <template #icon><icon-import /></template>
                {{ i18nStore.getText('toolsTab', 'mergeSelectBtn') || 'パッチファイルを選択 (.json)' }}
              </a-button>
            </div>

            <!-- Drag & Drop Zone -->
            <div
              class="drop-zone"
              :class="{ 'drop-zone-active': isDragging }"
              @dragover.prevent="isDragging = true"
              @dragleave.prevent="isDragging = false"
              @drop.prevent="handleFileDrop"
            >
              <div style="text-align: center; padding: 24px 16px;">
                <icon-file style="font-size: 32px; color: var(--color-text-3); margin-bottom: 8px;" />
                <div style="font-size: 13px; color: var(--color-text-2);">
                  {{ i18nStore.getText('toolsTab', 'mergeDropPrompt') || 'ここにパッチファイル (JSON) をドラッグ＆ドロップ、または上のボタンから選択してください' }}
                </div>
              </div>
            </div>
          </a-card>

          <!-- Dropped Patch Preview Card -->
          <a-card v-if="droppedPatchUnits.length > 0 || droppedPatchTerms.length > 0" :bordered="false" class="tools-card">
            <template #title>
              <div style="display: flex; align-items: center; justify-content: space-between;">
                <span>{{ patchFileName }} - パッチプレビュー (セグメント: {{ droppedPatchUnits.length }} 件 / 用語: {{ droppedPatchTerms.length }} 件)</span>
                <a-space>
                  <a-button type="primary" status="success" size="small" @click="executeDroppedMerge">
                    <template #icon><icon-check-circle /></template>
                    {{ i18nStore.getText('toolsTab', 'mergeExecuteBtn') || 'マージを実行' }}
                  </a-button>
                  <a-button size="small" status="danger" @click="clearDroppedPatch">
                    <template #icon><icon-delete /></template>
                    {{ i18nStore.getText('toolsTab', 'mergeClearBtn') || 'クリア' }}
                  </a-button>
                </a-space>
              </div>
            </template>

            <div class="patch-preview-list">
              <div v-for="(unit, idx) in droppedPatchUnits.slice(0, 10)" :key="idx" class="patch-preview-item">
                <div style="font-weight: bold; font-family: monospace; margin-bottom: 4px;">
                  idx: {{ unit.idx }} <span v-if="unit.status !== undefined" style="font-size: 11px; color: var(--color-text-3); font-weight: normal;">(status: {{ unit.status }})</span>
                </div>
                <div v-if="unit.src" style="font-size: 12px; color: var(--color-text-3);">原文: {{ unit.src }}</div>
                <div style="font-size: 13px; color: var(--color-primary-light-4); font-weight: 500;">訳文: {{ unit.tgt || '(空)' }}</div>
              </div>
              <div v-if="droppedPatchUnits.length > 10" style="text-align: center; color: var(--color-text-3); font-size: 12px; margin-top: 8px;">
                ... 他 {{ droppedPatchUnits.length - 10 }} 件
              </div>
            </div>
          </a-card>
        </div>
      </a-tab-pane>

      <!-- 7. Terms Subtab (進行中の用語管理) -->
      <a-tab-pane key="terms" :title="i18nStore.getText('toolsTab', 'termsSubtab') || '用語管理'">
        <div class="pane-content" style="display: flex; flex-direction: column; overflow: hidden;">
          <TermEditorView />
        </div>
      </a-tab-pane>

      <!-- 8. Git Management Subtab (JSONLバックアップ & Git履歴管理) -->
      <a-tab-pane key="git" :title="i18nStore.getText('toolsTab', 'gitSubtab') || 'Git管理'">
        <div class="pane-content">
          <GitSnapshotView />
        </div>
      </a-tab-pane>
    </a-tabs>
  </div>
</template>

<style scoped>
#tools-tab {
  width: 100%;
  height: 100%;
  padding: 16px;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

.header {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.pane-content {
  padding: 0 16px;
  overflow-y: auto;
  height: 100%;
}

.tools-card {
  background-color: var(--color-bg-2);
  border-radius: 4px;
}

.segment-header-title {
  display: flex;
  align-items: center;
}

.current-segment-info {
  background-color: var(--color-fill-2);
  padding: 12px;
  border-radius: 4px;
}

.info-row {
  display: flex;
  font-size: 13px;
}

.info-label {
  width: 140px;
  font-weight: 600;
  color: var(--color-text-2);
  flex-shrink: 0;
}

.info-text {
  flex: 1;
  word-break: break-all;
}

.highlight-target {
  color: var(--color-primary-light-4);
  font-weight: 500;
}

/* TM Diff Vertical Card List Styling */
.tm-diff-list, .manual-diff-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tm-diff-item, .manual-diff-item {
  background-color: var(--color-fill-2);
  border: 1px solid var(--color-border-2);
  border-radius: 6px;
  padding: 12px;
}

.item-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--color-border-1);
  margin-bottom: 8px;
}

.item-title {
  font-size: 13px;
  color: var(--color-text-1);
}

.item-ratios {
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 4px;
}

.ratio-vs {
  color: var(--color-text-3);
  font-weight: bold;
}

.item-row {
  display: flex;
  flex-direction: column;
  font-size: 13px;
  gap: 2px;
}

.row-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--color-text-3);
}

.row-value {
  word-break: break-all;
  line-height: 1.5;
}

.text-preview {
  color: var(--color-text-2);
  background-color: var(--color-bg-1);
  padding: 6px 8px;
  border-radius: 4px;
}

.diff-html {
  background-color: var(--color-bg-1);
  padding: 6px 8px;
  border-radius: 4px;
}

.diff-html :deep(ins) {
  background-color: rgba(56, 189, 248, 0.25);
  color: #38bdf8;
  font-weight: 600;
  text-decoration: underline;
  padding: 1px 4px;
  border-radius: 3px;
}

.diff-html :deep(del) {
  background-color: rgba(239, 68, 68, 0.25);
  color: #f87171;
  text-decoration: line-through;
  padding: 1px 4px;
  border-radius: 3px;
}

.action-bar {
  display: flex;
  align-items: center;
}

/* QA Subtab Styles */
.qa-config-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  background-color: var(--color-fill-2);
  padding: 12px 16px;
  border-radius: 4px;
}

.qa-pass-banner {
  display: flex;
  align-items: center;
  background-color: rgba(82, 196, 26, 0.1);
  border: 1px solid rgba(82, 196, 26, 0.3);
  padding: 16px 20px;
  border-radius: 6px;
}

.qa-results-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.qa-summary-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--color-border-2);
}

.qa-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  background-color: var(--color-fill-2);
  border: 1px solid var(--color-border-2);
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  color: var(--color-text-2);
}

.qa-chip:hover {
  border-color: var(--color-primary-light-3);
}

.qa-chip.active {
  background-color: var(--color-primary-light-1);
  border-color: var(--color-primary-light-4);
  color: var(--color-primary-light-4);
}

.qa-chip strong {
  font-weight: bold;
}

.qa-chip.chip-number strong { color: #60a5fa; }
.qa-chip.chip-tag strong { color: #f59e0b; }
.qa-chip.chip-term strong { color: #a78bfa; }
.qa-chip.chip-forbidden strong { color: #f87171; }
.qa-chip.chip-consistency strong { color: #ec4899; }
.qa-chip.chip-unmodifiedpe strong { color: #f97316; }

.qa-issue-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.qa-issue-item {
  background-color: var(--color-fill-2);
  border: 1px solid var(--color-border-2);
  border-radius: 6px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.qa-item-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.qa-type-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 4px;
  text-transform: uppercase;
}

.qa-type-badge.number { background: rgba(96, 165, 250, 0.15); color: #60a5fa; }
.qa-type-badge.tag { background: rgba(245, 158, 11, 0.15); color: #f59e0b; }
.qa-type-badge.term { background: rgba(167, 139, 250, 0.15); color: #a78bfa; }
.qa-type-badge.forbidden { background: rgba(239, 68, 68, 0.15); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.3); }
.qa-type-badge.consistency { background: rgba(236, 72, 153, 0.15); color: #ec4899; }
.qa-type-badge.unmodifiedpe { background: rgba(249, 115, 22, 0.15); color: #f97316; }

.qa-item-msg {
  font-size: 13px;
  color: var(--color-text-1);
}

.qa-item-msg.forbidden-msg {
  color: #f87171;
  font-weight: 500;
}

.qa-item-preview {
  background-color: var(--color-bg-1);
  padding: 8px 10px;
  border-radius: 4px;
  font-size: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.preview-label {
  color: var(--color-text-3);
  font-weight: 600;
  min-width: 36px;
  flex-shrink: 0;
}

.preview-val {
  color: var(--color-text-2);
  word-break: break-all;
}

.preview-val.preview-target {
  color: var(--color-text-1);
}

/* Drop Zone Styles */
.drop-zone {
  border: 2px dashed var(--color-border-3);
  border-radius: 8px;
  background-color: var(--color-fill-1);
  transition: all 0.2s ease-in-out;
  cursor: pointer;
}

.drop-zone:hover, .drop-zone-active {
  border-color: var(--color-primary-light-4);
  background-color: rgba(var(--primary-6), 0.05);
}

.patch-preview-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 320px;
  overflow-y: auto;
}

.patch-preview-item {
  background-color: var(--color-fill-2);
  border: 1px solid var(--color-border-2);
  border-radius: 4px;
  padding: 8px 12px;
}

/* Worker Table Styles */
.worker-table-container {
  overflow-x: auto;
  margin-top: 12px;
  border: 1px solid var(--color-border-2);
  border-radius: 6px;
}

.worker-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.worker-table th {
  background-color: var(--color-fill-2);
  color: var(--color-text-2);
  font-weight: 600;
  padding: 8px 12px;
  text-align: left;
  border-bottom: 1px solid var(--color-border-2);
}

.worker-table td {
  padding: 6px 8px;
  border-bottom: 1px solid var(--color-border-1);
}

.worker-table tbody tr:hover {
  background-color: var(--color-fill-1);
}
</style>
