export interface TermPair {
    src: string;
    tgt: string;
}

export interface TermEditItem {
    id: string;
    src: string;
    tgt: string;
    isDeleted?: boolean;
    isNew?: boolean;
    changedInto?: TermPair;
}

export interface TermUpdateEntry {
    oldSrc: string;
    oldTgt: string;
    newSrc: string;
    newTgt: string;
}

export interface TermPatch {
    added: TermPair[];
    updated: TermUpdateEntry[];
    deleted: TermPair[];
}

/**
 * 既存の用語リストから編集用バッファアイテム配列を生成する。
 */
export function createTermEditItems(terms: TermPair[]): TermEditItem[] {
    return (terms || []).map((t, index) => ({
        id: `term-${index}-${t.src}`,
        src: t.src || '',
        tgt: t.tgt || '',
        isDeleted: false,
        isNew: false,
        changedInto: undefined,
    }));
}

/**
 * 編集アイテムの現在の有効な値（changedInto があればそちら、なければ元の値）を返す。
 */
export function getEffectiveTermPair(item: TermEditItem): TermPair {
    return item.changedInto ?? { src: item.src, tgt: item.tgt };
}

/**
 * 個別アイテムに変更（新規・削除・内容変更）があるか判定する。
 */
export function isTermItemModified(item: TermEditItem): boolean {
    if (item.isNew) {
        if (item.isDeleted) return false;
        const effective = getEffectiveTermPair(item);
        return effective.src.trim().length > 0 || effective.tgt.trim().length > 0;
    }
    if (item.isDeleted) return true;
    if (!item.changedInto) return false;
    return item.changedInto.src !== item.src || item.changedInto.tgt !== item.tgt;
}

/**
 * 編集アイテム配列から差分パッチ（added / updated / deleted）を抽出する。
 * 将来の外部 TM/TB JSON 差分反映にも再利用可能な純粋関数。
 */
export function buildTermPatch(items: TermEditItem[]): TermPatch {
    const added: TermPair[] = [];
    const updated: TermUpdateEntry[] = [];
    const deleted: TermPair[] = [];

    for (const item of items) {
        if (item.isNew) {
            if (item.isDeleted) continue;
            const effective = getEffectiveTermPair(item);
            const src = effective.src.trim();
            const tgt = effective.tgt.trim();
            if (src && tgt) {
                added.push({ src, tgt });
            }
            continue;
        }

        if (item.isDeleted) {
            deleted.push({ src: item.src, tgt: item.tgt });
            continue;
        }

        if (item.changedInto) {
            const newSrc = item.changedInto.src.trim();
            const newTgt = item.changedInto.tgt.trim();
            if ((newSrc !== item.src || newTgt !== item.tgt) && newSrc && newTgt) {
                updated.push({
                    oldSrc: item.src,
                    oldTgt: item.tgt,
                    newSrc,
                    newTgt,
                });
            }
        }
    }

    return { added, updated, deleted };
}

/**
 * 用語リストに対して TermPatch を適用した新しい配列を返す（非破壊）。
 */
export function applyTermPatchToList(terms: TermPair[], patch: TermPatch): TermPair[] {
    const deletedKeys = new Set(patch.deleted.map(d => `${d.src}\0${d.tgt}`));
    const updateMap = new Map<string, TermPair>();
    for (const u of patch.updated) {
        updateMap.set(`${u.oldSrc}\0${u.oldTgt}`, { src: u.newSrc, tgt: u.newTgt });
    }

    const nextList: TermPair[] = [];
    const seen = new Set<string>();

    for (const term of terms) {
        const key = `${term.src}\0${term.tgt}`;
        if (deletedKeys.has(key)) {
            continue;
        }
        const replacement = updateMap.get(key) ?? term;
        const repKey = `${replacement.src}\0${replacement.tgt}`;
        if (!seen.has(repKey)) {
            seen.add(repKey);
            nextList.push({ src: replacement.src, tgt: replacement.tgt });
        }
    }

    for (const addItem of patch.added) {
        const addKey = `${addItem.src}\0${addItem.tgt}`;
        if (!seen.has(addKey)) {
            seen.add(addKey);
            nextList.push({ src: addItem.src, tgt: addItem.tgt });
        }
    }

    return nextList;
}
