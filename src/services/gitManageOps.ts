import * as fs from 'fs';
import * as path from 'path';
import { execFile } from 'child_process';
import type { ShWvUnit } from '../types/datatype';
import { buildWorkingUnitsJsonl } from '../utils/refJsonl';

export interface GitLogEntry {
    hash: string;
    date: string;
    subject: string;
}

export interface GitStageDiffResult {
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

export interface GitCommitResult {
    hash: string;
    message: string;
    recentCommits: GitLogEntry[];
}

export interface GitStatusResult {
    isInitialized: boolean;
    hasWorkingJsonl: boolean;
    recentCommits: GitLogEntry[];
}

const WORKING_JSONL_FILENAME = 'working.jsonl';
const MAX_PREVIEW_DIFF_LINES = 400;

function runGit(args: string[], cwd: string): Promise<{ stdout: string; stderr: string; code: number }> {
    return new Promise((resolve, reject) => {
        execFile(
            'git',
            args,
            {
                cwd,
                encoding: 'utf8',
                maxBuffer: 20 * 1024 * 1024,
                windowsHide: true,
            },
            (error, stdout, stderr) => {
                if (error) {
                    const errAny = error as any;
                    if (errAny.code === 'ENOENT') {
                        reject(new Error('Git が見つかりません。Git をインストールし PATH を通してください。'));
                        return;
                    }
                    if (typeof errAny.code === 'number') {
                        resolve({
                            stdout: stdout || '',
                            stderr: stderr || '',
                            code: errAny.code,
                        });
                        return;
                    }
                    reject(error);
                    return;
                }
                resolve({
                    stdout: stdout || '',
                    stderr: stderr || '',
                    code: 0,
                });
            }
        );
    });
}

async function ensureGitAvailable(cwd: string): Promise<void> {
    const res = await runGit(['--version'], cwd);
    if (res.code !== 0) {
        throw new Error(`Git の実行に失敗しました: ${res.stderr || res.stdout}`);
    }
}

async function hasHeadCommit(manageDir: string): Promise<boolean> {
    const res = await runGit(['rev-parse', '--verify', 'HEAD'], manageDir);
    return res.code === 0;
}

async function ensureGitAuthorIdentity(manageDir: string): Promise<void> {
    const nameRes = await runGit(['config', 'user.name'], manageDir);
    if (nameRes.code !== 0 || !nameRes.stdout.trim()) {
        await runGit(['config', 'user.name', 'SheepWeave User'], manageDir);
    }
    const emailRes = await runGit(['config', 'user.email'], manageDir);
    if (emailRes.code !== 0 || !emailRes.stdout.trim()) {
        await runGit(['config', 'user.email', 'user@sheepweave.local'], manageDir);
    }
}

export class GitManageOps {
    public static getManageDir(rootPath: string): string {
        return path.join(rootPath, 'Working', '99_MANAGE');
    }

    public static getWorkingJsonlPath(rootPath: string): string {
        return path.join(this.getManageDir(rootPath), WORKING_JSONL_FILENAME);
    }

    /**
     * バックアップ・外部連携用として Working/99_MANAGE/working.jsonl のみを書き出す（Git操作なし）。
     */
    public static exportWorkingJsonl(rootPath: string, units: ShWvUnit[]): { jsonlPath: string; unitCount: number } {
        const manageDir = this.getManageDir(rootPath);
        if (!fs.existsSync(manageDir)) {
            fs.mkdirSync(manageDir, { recursive: true });
        }
        const jsonlPath = path.join(manageDir, WORKING_JSONL_FILENAME);
        const content = buildWorkingUnitsJsonl(units);
        fs.writeFileSync(jsonlPath, content, 'utf-8');
        return {
            jsonlPath,
            unitCount: (units || []).length,
        };
    }

    /**
     * 直近のコミット履歴を取得する。
     */
    public static async getRecentCommits(manageDir: string, limit: number = 10): Promise<GitLogEntry[]> {
        const gitDir = path.join(manageDir, '.git');
        if (!fs.existsSync(gitDir)) return [];
        if (!(await hasHeadCommit(manageDir))) return [];

        const logRes = await runGit(
            ['log', `-n`, String(limit), '--pretty=format:%h%x09%ad%x09%s', '--date=format:%Y-%m-%d %H:%M:%S'],
            manageDir
        );
        if (logRes.code !== 0 || !logRes.stdout.trim()) return [];

        return logRes.stdout
            .trim()
            .split(/\r?\n/)
            .filter(Boolean)
            .map(line => {
                const [hash = '', date = '', ...rest] = line.split('\t');
                return {
                    hash,
                    date,
                    subject: rest.join('\t'),
                };
            });
    }

    /**
     * 現在の Working/99_MANAGE の Git 初期化状態とコミット履歴を返す。
     */
    public static async getStatus(rootPath: string): Promise<GitStatusResult> {
        const manageDir = this.getManageDir(rootPath);
        const gitDir = path.join(manageDir, '.git');
        const jsonlPath = path.join(manageDir, WORKING_JSONL_FILENAME);
        const isInitialized = fs.existsSync(gitDir);
        const hasWorkingJsonl = fs.existsSync(jsonlPath);

        let recentCommits: GitLogEntry[] = [];
        if (isInitialized) {
            try {
                recentCommits = await this.getRecentCommits(manageDir);
            } catch (_) {
                recentCommits = [];
            }
        }

        return {
            isInitialized,
            hasWorkingJsonl,
            recentCommits,
        };
    }

    /**
     * 1. Working/99_MANAGE/.git がなければ git init (+ .gitignore 生成)
     * 2. units から working.jsonl を出力
     * 3. git add working.jsonl
     * 4. git diff --cached で差分を取得して返す
     */
    public static async exportAndStageDiff(rootPath: string, units: ShWvUnit[]): Promise<GitStageDiffResult> {
        const manageDir = this.getManageDir(rootPath);
        if (!fs.existsSync(manageDir)) {
            fs.mkdirSync(manageDir, { recursive: true });
        }

        await ensureGitAvailable(manageDir);

        const gitDir = path.join(manageDir, '.git');
        let initializedNow = false;
        if (!fs.existsSync(gitDir)) {
            const initRes = await runGit(['init'], manageDir);
            if (initRes.code !== 0) {
                throw new Error(`git init に失敗しました: ${initRes.stderr || initRes.stdout}`);
            }
            // 日本語エスケープ防止・改行コード警告抑制
            await runGit(['config', 'core.quotepath', 'false'], manageDir);
            await runGit(['config', 'core.autocrlf', 'false'], manageDir);
            initializedNow = true;
        }

        // 99_MANAGE 配下の他ファイル（分割パッケージ等）が未追跡として混入しないようホワイトリスト .gitignore を維持
        const gitignorePath = path.join(manageDir, '.gitignore');
        if (!fs.existsSync(gitignorePath)) {
            fs.writeFileSync(gitignorePath, '*\n!working.jsonl\n', 'utf-8');
        }

        const { jsonlPath, unitCount } = this.exportWorkingJsonl(rootPath, units);

        // working.jsonl を強制ステージング
        const addRes = await runGit(['add', '-f', WORKING_JSONL_FILENAME], manageDir);
        if (addRes.code !== 0) {
            throw new Error(`git add に失敗しました: ${addRes.stderr || addRes.stdout}`);
        }

        const headExists = await hasHeadCommit(manageDir);
        const diffRes = await runGit(['diff', '--cached', '--unified=0', '--', WORKING_JSONL_FILENAME], manageDir);
        if (diffRes.code !== 0 && diffRes.code !== 1) {
            throw new Error(`git diff の取得に失敗しました: ${diffRes.stderr || diffRes.stdout}`);
        }

        const rawDiff = diffRes.stdout || '';
        const diffLines = rawDiff.length > 0 ? rawDiff.replace(/\r\n/g, '\n').split('\n') : [];
        // Remove trailing empty line after final \n
        if (diffLines.length > 0 && diffLines[diffLines.length - 1] === '') {
            diffLines.pop();
        }

        let addedLines = 0;
        let removedLines = 0;
        for (const line of diffLines) {
            if (line.startsWith('+++') || line.startsWith('---')) continue;
            if (line.startsWith('+')) addedLines++;
            else if (line.startsWith('-')) removedLines++;
        }

        const hasChanges = addedLines > 0 || removedLines > 0;
        const totalDiffLines = diffLines.length;
        const isTruncated = totalDiffLines > MAX_PREVIEW_DIFF_LINES;
        const previewText = isTruncated
            ? diffLines.slice(0, MAX_PREVIEW_DIFF_LINES).join('\n') + `\n... (他 ${totalDiffLines - MAX_PREVIEW_DIFF_LINES} 行省略)`
            : diffLines.join('\n');

        const recentCommits = await this.getRecentCommits(manageDir);

        return {
            manageDir,
            jsonlPath,
            unitCount,
            initializedNow,
            isInitialCommit: !headExists,
            hasChanges,
            addedLines,
            removedLines,
            diffText: previewText,
            isTruncated,
            totalDiffLines,
            recentCommits,
        };
    }

    /**
     * ステージング済みの working.jsonl を指定メッセージでコミットする。
     */
    public static async commitStaged(rootPath: string, commitMessage: string): Promise<GitCommitResult> {
        const message = (commitMessage || '').trim();
        if (!message) {
            throw new Error('コミットメッセージを入力してください。');
        }

        const manageDir = this.getManageDir(rootPath);
        const gitDir = path.join(manageDir, '.git');
        if (!fs.existsSync(gitDir)) {
            throw new Error('Git リポジトリが初期化されていません。先に「JSONL出力 ＆ 差分確認」を実行してください。');
        }

        await ensureGitAvailable(manageDir);
        await ensureGitAuthorIdentity(manageDir);

        // ステージング済みの差分が存在するか確認 (code 0 = 変更なし, code 1 = 変更あり)
        const quietDiff = await runGit(['diff', '--cached', '--quiet', '--', WORKING_JSONL_FILENAME], manageDir);
        if (quietDiff.code === 0) {
            throw new Error('ステージングされた差分がありません。翻訳を編集してから再度「JSONL出力 ＆ 差分確認」を実行してください。');
        }

        const commitRes = await runGit(['commit', '-m', message], manageDir);
        if (commitRes.code !== 0) {
            throw new Error(`git commit に失敗しました: ${commitRes.stderr || commitRes.stdout}`);
        }

        const hashRes = await runGit(['rev-parse', '--short', 'HEAD'], manageDir);
        const hash = hashRes.code === 0 ? hashRes.stdout.trim() : '';
        const recentCommits = await this.getRecentCommits(manageDir);

        return {
            hash,
            message,
            recentCommits,
        };
    }
}
