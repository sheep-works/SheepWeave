import type { ShWvFileInfo, ShWvMeta, ShWvUnit, ProjectInfo } from '../types/datatype';

export interface TmJsonlEntry {
    idx: number;
    src: string;
    tgt: string;
    note?: string;
    file: string;
}

export interface TbJsonlEntry {
    idx: number;
    src: string;
    tgt?: string;
    tgts?: string[];
    forbiddens?: string[];
    note?: string;
    file: string;
}

export interface NormalizedTbEntry {
    idx: number;
    src: string;
    tgts: string[];
    forbiddens?: string[];
    note?: string;
    file: string;
}

export interface WorkingUnitJsonlEntry {
    idx: number;
    src: string;
    tgt: string;
    pre: string;
    note: string;
    memo: string;
}

/**
 * ファイル名に使用できない文字を安全なアンダースコアへ置換する。
 */
export function sanitizeProjectNameForFile(name?: string): string {
    const trimmed = (name || '').trim();
    if (!trimmed) return 'project';
    const sanitized = trimmed
        .replace(/[\\/:*?"<>|\x00-\x1F]/g, '_')
        .replace(/\s+/g, '_')
        .replace(/^_+|_+$/g, '');
    return sanitized || 'project';
}

/**
 * project.json データからプロジェクト名を解決する。
 */
export function resolveProjectName(meta?: Partial<ShWvMeta>, projectInfo?: Partial<ProjectInfo>): string {
    return meta?.projectName || projectInfo?.projectName || 'project';
}

/**
 * セグメントの idx から所属元ファイル名を逆引きする。
 */
export function resolveUnitFileName(unitIdx: number, files?: ShWvFileInfo[], fallbackName: string = 'project'): string {
    if (Array.isArray(files) && files.length > 0) {
        const matched = files.find(f => unitIdx >= f.start && unitIdx <= f.end);
        if (matched && matched.name) {
            return matched.name;
        }
    }
    return fallbackName;
}

/**
 * 完了時出力用: 翻訳済みユニット (tgt が非空) から tm_<projectName>.jsonl の内容を生成する。
 */
export function buildCompletedTmJsonl(data: {
    meta?: Partial<ShWvMeta>;
    body?: { units?: ShWvUnit[] };
    projectInfo?: Partial<ProjectInfo>;
}): { fileName: string; content: string; count: number } {
    const rawProjectName = resolveProjectName(data.meta, data.projectInfo);
    const safeProjectName = sanitizeProjectNameForFile(rawProjectName);
    const fileName = `tm_${safeProjectName}.jsonl`;

    const units = data.body?.units || [];
    const files = data.meta?.files;
    const lines: string[] = [];

    for (const u of units) {
        const src = u.src ?? '';
        const tgt = u.tgt ?? '';
        if (!src.trim() || !tgt.trim()) continue;

        const entry: TmJsonlEntry = {
            idx: u.idx,
            src,
            tgt,
            ...(u.note ? { note: u.note } : {}),
            file: resolveUnitFileName(u.idx, files, rawProjectName),
        };
        lines.push(JSON.stringify(entry));
    }

    return {
        fileName,
        content: lines.length > 0 ? lines.join('\n') + '\n' : '',
        count: lines.length,
    };
}

/**
 * 完了時出力用: 進行中の用語 (body.terms) から tb_<projectName>.jsonl の内容を生成する。
 * 同一 src に複数の訳語が登録されている場合は tgts 配列に統合する。
 */
export function buildCompletedTbJsonl(data: {
    meta?: Partial<ShWvMeta>;
    body?: { terms?: { src: string; tgt: string }[] };
    projectInfo?: Partial<ProjectInfo>;
}): { fileName: string; content: string; count: number } {
    const rawProjectName = resolveProjectName(data.meta, data.projectInfo);
    const safeProjectName = sanitizeProjectNameForFile(rawProjectName);
    const fileName = `tb_${safeProjectName}.jsonl`;

    const terms = data.body?.terms || [];
    const grouped = new Map<string, string[]>();

    for (const t of terms) {
        const src = (t.src ?? '').trim();
        const tgt = (t.tgt ?? '').trim();
        if (!src || !tgt) continue;

        let list = grouped.get(src);
        if (!list) {
            list = [];
            grouped.set(src, list);
        }
        if (!list.includes(tgt)) {
            list.push(tgt);
        }
    }

    const lines: string[] = [];
    let idx = 1;
    for (const [src, tgts] of grouped.entries()) {
        const entry: TbJsonlEntry = {
            idx: idx++,
            src,
            tgts,
            file: rawProjectName,
        };
        lines.push(JSON.stringify(entry));
    }

    return {
        fileName,
        content: lines.length > 0 ? lines.join('\n') + '\n' : '',
        count: lines.length,
    };
}

/**
 * 作業中バックアップ・Git管理用: units から固定キー順 (idx, src, tgt, pre, note, memo) の JSONL を生成する。
 */
export function buildWorkingUnitsJsonl(units: ShWvUnit[]): string {
    const lines: string[] = [];
    for (const u of units || []) {
        const entry: WorkingUnitJsonlEntry = {
            idx: u.idx,
            src: u.src ?? '',
            tgt: u.tgt ?? '',
            pre: u.pre ?? '',
            note: u.note ?? '',
            memo: u.memo ?? '',
        };
        lines.push(JSON.stringify(entry));
    }
    return lines.length > 0 ? lines.join('\n') + '\n' : '';
}

/**
 * JSONL 形式の TB テキストをパースし、tgt (単数) / tgts (配列) / phrase / forbiddens を統一形式へ正規化する。
 */
export function parseTbJsonlContent(content: string, defaultFile: string = 'TB'): NormalizedTbEntry[] {
    const results: NormalizedTbEntry[] = [];
    if (!content) return results;

    let cleanContent = content;
    if (cleanContent.charCodeAt(0) === 0xFEFF) {
        cleanContent = cleanContent.slice(1);
    }

    const isForbiddenFile = /forbidden/i.test(defaultFile);
    const lines = cleanContent.split(/\r?\n/);
    let fallbackIdx = 1;

    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
            const item = JSON.parse(trimmed);
            if (!item || typeof item !== 'object') continue;

            const src: string = item.src ?? item.Source ?? item.input ?? '';
            if (!src) continue;

            const rawTgts: string[] = [];
            if (Array.isArray(item.tgts)) {
                for (const t of item.tgts) {
                    if (typeof t === 'string' && t.length > 0 && !rawTgts.includes(t)) {
                        rawTgts.push(t);
                    }
                }
            }
            const singleTgt = item.tgt ?? item.Target ?? item.phrase;
            if (Array.isArray(singleTgt)) {
                for (const t of singleTgt) {
                    if (typeof t === 'string' && t.length > 0 && !rawTgts.includes(t)) {
                        rawTgts.push(t);
                    }
                }
            } else if (typeof singleTgt === 'string' && singleTgt.length > 0 && !rawTgts.includes(singleTgt)) {
                rawTgts.push(singleTgt);
            }

            const forbiddens: string[] = [];
            if (Array.isArray(item.forbiddens)) {
                for (const f of item.forbiddens) {
                    if (f && !forbiddens.includes(String(f))) forbiddens.push(String(f));
                }
            } else if (typeof item.forbiddens === 'string' && item.forbiddens) {
                forbiddens.push(item.forbiddens);
            }
            if (Array.isArray(item.forbidden)) {
                for (const f of item.forbidden) {
                    if (f && !forbiddens.includes(String(f))) forbiddens.push(String(f));
                }
            } else if (typeof item.forbidden === 'string' && item.forbidden) {
                if (!forbiddens.includes(item.forbidden)) forbiddens.push(item.forbidden);
            }

            let note: string | undefined = item.note ?? item.notes ?? item.Note ?? undefined;
            let treatAsForbidden = isForbiddenFile;
            if (note && /__forbidden__/i.test(note)) {
                treatAsForbidden = true;
                note = note.replace(/__forbidden__/gi, '').trim() || undefined;
            }

            let finalTgts = rawTgts;
            if (treatAsForbidden && rawTgts.length > 0) {
                for (const t of rawTgts) {
                    if (!forbiddens.includes(t)) forbiddens.push(t);
                }
                finalTgts = [];
            }

            if (finalTgts.length === 0 && forbiddens.length === 0) continue;

            results.push({
                idx: typeof item.idx === 'number' ? item.idx : fallbackIdx,
                src,
                tgts: finalTgts,
                ...(forbiddens.length > 0 ? { forbiddens } : {}),
                ...(note ? { note } : {}),
                file: item.file || defaultFile,
            });
            fallbackIdx++;
        } catch (_) {
            // Skip malformed JSONL line gracefully
        }
    }

    return results;
}

/**
 * JSONL 形式の TM テキストをパースする。
 */
export function parseTmJsonlContent(content: string, defaultFile: string = 'TM'): TmJsonlEntry[] {
    const results: TmJsonlEntry[] = [];
    if (!content) return results;

    let cleanContent = content;
    if (cleanContent.charCodeAt(0) === 0xFEFF) {
        cleanContent = cleanContent.slice(1);
    }

    const lines = cleanContent.split(/\r?\n/);
    let fallbackIdx = 1;

    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
            const item = JSON.parse(trimmed);
            if (!item || typeof item !== 'object') continue;

            const src: string = item.src ?? item.Source ?? '';
            const tgt: string = item.tgt ?? item.Target ?? '';
            if (!src || !tgt) continue;

            const note: string | undefined = item.note ?? item.notes ?? item.Note ?? undefined;
            results.push({
                idx: typeof item.idx === 'number' ? item.idx : fallbackIdx,
                src,
                tgt,
                ...(note ? { note } : {}),
                file: item.file || defaultFile,
            });
            fallbackIdx++;
        } catch (_) {
            // Skip malformed JSONL line gracefully
        }
    }

    return results;
}
