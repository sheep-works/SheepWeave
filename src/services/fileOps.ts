import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { ShWvData } from './core/ShWvData';
import { DirHelper } from './core/DirHelper';
import { globalShWvData, globalDirector } from '../store';
import type { ShWvUnit } from '../types/datatype';
import { groupFilesByFilter, resolveTikalPath, runTikal } from './tikal';
import { isSuffolkSupported, resolveSuffolkPath, runSuffolkFilter, runSuffolkMerge } from './suffolk';
import { ProjectManager, ProjectFileStatus } from './core/ProjectManager';
import { SheepShuttle } from '../management';
import { setupAgentRules } from './agentRules';
import { buildCompletedTmJsonl, buildCompletedTbJsonl } from '../utils/refJsonl';

// Helper to ensure directory exists
export function ensureDir(p: string) { if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true }); }

// Helper to check if file exists
function exists(p: string): boolean { return fs.existsSync(p); }

// Helper to convert date to string for directory name
function getDateString(): string {
    const now = new Date();
    return now.getFullYear() +
        String(now.getMonth() + 1).padStart(2, '0') +
        String(now.getDate()).padStart(2, '0');
}
function getFilterEngine(): 'suffolk' | 'tikal' {
    return vscode.workspace.getConfiguration('sheepWeave').get<'suffolk' | 'tikal'>('filterEngine') || 'suffolk';
}

// ----------------------------------------------------------------------------
// initDirs
// ----------------------------------------------------------------------------
export async function initDirs(root: string) {
    createDir(root);
    setupAgentRules(root);
    await archiveWorking(root);
}

function createDir(root: string) {
    const dirs = ['Archive', 'Data', 'Data/Ref', 'Data/Ref/TM', 'Data/Ref/TB', 'Working', 'prompts', 'filters'];
    dirs.forEach(d => ensureDir(path.join(root, d)));
}

export async function archiveWorkingOnly(root: string) {
    await saveAndCloseWorkingEditors(root);

    const working = path.join(root, 'Working');
    const archive = path.join(root, 'Archive');

    // Check if Working is not empty
    if (!exists(working) || fs.readdirSync(working).length === 0) {
        return;
    }

    const dateStr = getDateString();
    let archiveDirName = dateStr;
    let counter = 1;

    // Check for existing directory and create branch number if needed
    while (exists(path.join(archive, archiveDirName))) {
        archiveDirName = `${dateStr}_${counter}`;
        counter++;
    }

    const targetArchiveDir = path.join(archive, archiveDirName);
    ensureDir(targetArchiveDir);

    // Recursive move ONLY Working directory (keep project.json intact in root)
    moveRecursive(working, targetArchiveDir);
}

export async function initFromProjectJson(root: string): Promise<void> {
    const projectJson = path.join(root, 'project.json');
    if (!exists(projectJson)) {
        throw new Error('project.json がルートフォルダに見つかりません。');
    }

    // 1. Validate & normalize project.json
    try {
        const raw = fs.readFileSync(projectJson, 'utf-8');
        const parsed = JSON.parse(raw);
        let modified = false;

        if (!parsed.define) {
            parsed.define = { name: 'SHWV_DATA', version: '1.5' };
            modified = true;
        } else {
            if (!parsed.define.name) {
                parsed.define.name = 'SHWV_DATA';
                modified = true;
            }
            if (!parsed.define.version) {
                parsed.define.version = '1.5';
                modified = true;
            }
        }

        if (modified) {
            fs.writeFileSync(projectJson, JSON.stringify(parsed, null, 2), 'utf-8');
        }
    } catch (e: any) {
        throw new Error(`project.json の解析に失敗しました: ${e.message || e}`);
    }

    // 2. Close active editors and safely archive previous Working if any
    await saveAndCloseWorkingEditors(root);
    await saveAndCloseShwvEditors(root);
    await archiveWorkingOnly(root);

    // 3. Create basic and working directories
    createDir(root);
    const workingDirs = [
        'Working',
        'Working/01_REF',
        'Working/01_REF/TM',
        'Working/01_REF/TB',
        'Working/02_SOURCE',
        'Working/03_XLF_JSON',
        'Working/04_SHWV',
        'Working/05_COMPLETED',
        'Working/06_PACKAGE',
        'Working/99_MANAGE'
    ];
    workingDirs.forEach(d => ensureDir(path.join(root, d)));

    // 4. Setup agent rules and phrase template
    setupAgentRules(root);
    const phrasePath = path.join(root, 'Working', '01_REF', 'phrase.jsonl');
    if (!exists(phrasePath)) {
        fs.writeFileSync(phrasePath, '{"input": "@", "phrase": "{@x}"}\n', 'utf-8');
    }
}

export async function archiveWorking(root: string) {
    await saveAndCloseWorkingEditors(root);

    const working = path.join(root, 'Working');
    const archive = path.join(root, 'Archive');

    // Check if Working is not empty
    if (!exists(working) || fs.readdirSync(working).length === 0) {
        return;
    }

    const dateStr = getDateString();
    let archiveDirName = dateStr;
    let counter = 1;

    // Check for existing directory and create branch number if needed
    while (exists(path.join(archive, archiveDirName))) {
        archiveDirName = `${dateStr}_${counter}`;
        counter++;
    }

    const targetArchiveDir = path.join(archive, archiveDirName);
    ensureDir(targetArchiveDir);

    // Recursive move
    moveRecursive(working, targetArchiveDir);

    // Also move project.json to archive
    const projectJson = path.join(root, 'project.json');
    if (exists(projectJson)) {
        fs.renameSync(projectJson, path.join(targetArchiveDir, 'project.json'));
    }

    // Ensure Working is empty (moveRecursive should have moved everything)
    // Verify?
}


function moveRecursive(src: string, dest: string) {
    if (!exists(src)) return;
    ensureDir(dest);

    const entries = fs.readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
        const srcPath = path.join(src, entry.name);
        let destName = entry.name;
        // Rewrite .shwvt and .shwvs to .shwv upon archiving for safe viewing
        if (destName.endsWith('.shwvt')) {
            destName = destName.replace(/\.shwvt$/i, '.shwv');
        } else if (destName.endsWith('.shwvs')) {
            destName = destName.replace(/\.shwvs$/i, '.shwv');
        }
        const destPath = path.join(dest, destName);

        if (entry.isDirectory()) {
            moveRecursive(srcPath, destPath);
            fs.rmdirSync(srcPath); // remove empty dir after move
        } else {
            try {
                fs.renameSync(srcPath, destPath);
            } catch (e: any) {
                if (e && (e.code === 'EPERM' || e.code === 'EACCES')) {
                    try { fs.chmodSync(srcPath, 0o666); } catch (_) {}
                    fs.renameSync(srcPath, destPath);
                } else {
                    throw e;
                }
            }
        }
    }
}


// ----------------------------------------------------------------------------
// prepareWorking
// ----------------------------------------------------------------------------
export async function prepareWorking(root: string) {
    createWorking(root);
    copyDataToWorking(root);
}

function createWorking(root: string) {
    const working = path.join(root, 'Working');
    const dirs = [
        '01_REF',
        '01_REF/TM',
        '01_REF/TB',
        '02_SOURCE',
        '03_XLF_JSON',
        '04_SHWV',
        '05_COMPLETED',
        '06_PACKAGE',
        '99_MANAGE'
    ];
    dirs.forEach(d => ensureDir(path.join(working, d)));

    const phrasePath = path.join(working, '01_REF', 'phrase.jsonl');
    if (!exists(phrasePath)) {
        fs.writeFileSync(phrasePath, '{"input": "@", "phrase": "{@x}"}\n', 'utf-8');
    }
}

export async function copyDataToWorking(root: string) {
    // 0. Pre-process Data/Ref legacy JSONs to Data/Ref/TM and Data/Ref/TB
    const dataRef = path.join(root, 'Data', 'Ref');
    if (exists(dataRef)) {
        const jsonFiles = fs.readdirSync(dataRef).filter(f => f.toLowerCase().endsWith('.json'));
        for (const file of jsonFiles) {
            const jsonPath = path.join(dataRef, file);
            try {
                const content = fs.readFileSync(jsonPath, 'utf-8');
                const data = JSON.parse(content);
                // Basic structure check for ShWvData
                if (data && data.meta && data.body && Array.isArray(data.body.units)) {
                    const dataRefTm = path.join(dataRef, 'TM');
                    const dataRefTb = path.join(dataRef, 'TB');
                    ensureDir(dataRefTm);
                    ensureDir(dataRefTb);
                    
                    const basename = path.basename(file, '.json');
                    const tbPath = path.join(dataRefTb, `${basename}-tb.json`);
                    
                    SheepShuttle.exportAsTb(data, tbPath);
                    SheepShuttle.exportAsTmSplit(data, dataRefTm, basename);
                    vscode.window.showInformationMessage(`Extracted TM/TB from legacy reference: ${file}`);
                    
                    // Remove the original JSON file to prevent overhead
                    fs.unlinkSync(jsonPath);
                }
            } catch (e) {
                // Not a valid JSON or not ShWvData, just skip
            }
        }
    }

    // 1. Copy Data/Ref/TM -> Working/01_REF/TM
    const dataRefTm = path.join(root, 'Data', 'Ref', 'TM');
    const workingRefTm = path.join(root, 'Working', '01_REF', 'TM');
    if (exists(dataRefTm)) {
        copyRecursive(dataRefTm, workingRefTm);
    }

    // 2. Copy Data/Ref/TB -> Working/01_REF/TB
    const dataRefTb = path.join(root, 'Data', 'Ref', 'TB');
    const workingRefTb = path.join(root, 'Working', '01_REF', 'TB');
    if (exists(dataRefTb)) {
        copyRecursive(dataRefTb, workingRefTb);
    }

    // 3. Copy Data (excluding Ref) -> Working/02_SOURCE
    const data = path.join(root, 'Data');
    const workingSource = path.join(root, 'Working', '02_SOURCE');

    if (exists(data)) {
        ensureDir(workingSource);
        const entries = fs.readdirSync(data, { withFileTypes: true });
        for (const entry of entries) {
            // Explicitly exclude 'Ref' directory
            if (entry.isDirectory() && entry.name.toLowerCase() === 'ref') {
                continue;
            }
            // Ignore Office temporary files
            if (entry.name.startsWith('~$')) {
                continue;
            }
            const srcPath = path.join(data, entry.name);
            const destPath = path.join(workingSource, entry.name);

            if (entry.isDirectory()) {
                copyRecursive(srcPath, destPath);
            } else {
                fs.copyFileSync(srcPath, destPath);
            }
        }
    }
}

/**
 * Synchronizes reference files from Data/Ref to Working/01_REF.
 * Specifically handles TM and TB subdirectories separately.
 */
export async function syncRefDir(root: string) {
    const dataRefTm = path.join(root, 'Data', 'Ref', 'TM');
    const workingRefTm = path.join(root, 'Working', '01_REF', 'TM');
    if (fs.existsSync(dataRefTm)) {
        ensureDir(workingRefTm);
        copyRecursive(dataRefTm, workingRefTm);
    }

    const dataRefTb = path.join(root, 'Data', 'Ref', 'TB');
    const workingRefTb = path.join(root, 'Working', '01_REF', 'TB');
    if (fs.existsSync(dataRefTb)) {
        ensureDir(workingRefTb);
        copyRecursive(dataRefTb, workingRefTb);
    }
}

function copyRecursive(src: string, dest: string) {
    if (!exists(src)) return;
    ensureDir(dest);

    const entries = fs.readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);

        if (entry.isDirectory()) {
            copyRecursive(srcPath, destPath);
        } else {
            fs.copyFileSync(srcPath, destPath);
        }
    }
}


// ----------------------------------------------------------------------------
// preprocessor
// ----------------------------------------------------------------------------
export async function preprocessor(root: string): Promise<ShWvData | undefined> {
    const data = globalShWvData;
    data.clear();
    const xlfFiles = await setXlf(root);
    if (xlfFiles.length > 0) {
        data.meta.bilingualPath = xlfFiles.join(';');
        await data.parse(xlfFiles);
        await data.analyze(root);

        const projectManager = new ProjectManager(root);
        data.projectInfo = projectManager.data;
        data.meta.projectName = projectManager.data.projectName;
        data.meta.sourceLang = projectManager.data.sourceLanguage;
        data.meta.targetLang = projectManager.data.targetLanguage;

        data.save(root); // save to JSON
        await data.writeShwv(root); // save to .shwvs and .shwvt
        return data;
    }
    return undefined;
}

async function setXlf(root: string): Promise<string[]> {
    const projectManager = new ProjectManager(root);
    return projectManager.getExtractedXliffs();
}

function getSegmentationOption(root: string): string {
    const workflowPath = path.join(root, 'workflow.ini');
    if (fs.existsSync(workflowPath)) {
        try {
            const iniContent = fs.readFileSync(workflowPath, 'utf-8');
            for (const line of iniContent.split('\n')) {
                const match = line.match(/^\s*segmentation\s*=\s*(.*)\s*$/);
                if (match) return match[1].trim().toLowerCase();
            }
        } catch (e) {
            // ignore
        }
    }
    return 'line';
}

export async function runTikalExtraction(root: string, sourceLang: string, targetLang: string, customFilter?: string, forceEngine?: 'suffolk' | 'tikal') {
    const sourceDir = path.join(root, 'Working', '02_SOURCE');
    const xlfDir = path.join(root, 'Working', '03_XLF_JSON');
    ensureDir(xlfDir);

    const projectManager = new ProjectManager(root);
    const groups = groupFilesByFilter(sourceDir, customFilter);
    const filterEngine = forceEngine || getFilterEngine();
    let tikalPath: string | undefined;
    let suffolkPath: string | undefined;

    for (const [filter, files] of Object.entries(groups)) {
        const fileStatuses = files.map(f => ({ source: f, xliff: null as string | null, status: 'error' as ProjectFileStatus['status'] }));
        projectManager.addGroup(filter, fileStatuses);

        for (const file of files) {
            try {
                const ext = path.extname(file).toLowerCase();
                // Check if the file is already an XLIFF derivative
                const isXliff = ['.xlf', '.xliff', '.mxliff', '.mqxliff', '.sdlxliff'].includes(ext);

                if (isXliff) {
                    // Direct copy for standard XLIFF-like files, skipping extraction
                    const xlfBasename = path.basename(file);
                    const destXlf = path.join(xlfDir, xlfBasename);

                    if (exists(destXlf)) fs.unlinkSync(destXlf);
                    fs.copyFileSync(file, destXlf);

                    const fileStatus = projectManager.data.okapi.find(g => g.filter === filter)?.files.find(f => f.source === file);
                    if (fileStatus) {
                        fileStatus.status = 'extracted';
                        fileStatus.xliff = destXlf;
                    }
                } else if (filterEngine === 'suffolk' && isSuffolkSupported(file) && (!customFilter || customFilter === 'auto')) {
                    // Pure Rust extraction via Suffolk
                    if (!suffolkPath) {
                        suffolkPath = resolveSuffolkPath(root);
                    }
                    const destXlf = path.join(xlfDir, path.basename(file) + '.xlf');
                    if (exists(destXlf)) fs.unlinkSync(destXlf);

                    const segOption = getSegmentationOption(root);
                    await runSuffolkFilter(suffolkPath, file, destXlf, {
                        sourceLang,
                        targetLang,
                        segmentation: segOption,
                        rootDir: root
                    });

                    const fileStatus = projectManager.data.okapi.find(g => g.filter === filter)?.files.find(f => f.source === file);
                    if (fileStatus) {
                        fileStatus.status = 'extracted';
                        fileStatus.xliff = destXlf;
                    }
                } else {
                    // Fallback to Okapi Tikal
                    if (!tikalPath) {
                        tikalPath = resolveTikalPath();
                    }
                    const segOption = getSegmentationOption(root);
                    await runTikal(tikalPath, filter, file, 'extract', sourceLang, targetLang, segOption, root);

                    // Tikal outputs file.ext.xlf in the same directory (02_SOURCE)
                    const generatedXlf = file + '.xlf';

                    if (exists(generatedXlf)) {
                        const xlfBasename = path.basename(generatedXlf);
                        const destXlf = path.join(xlfDir, xlfBasename);
                        if (exists(destXlf)) fs.unlinkSync(destXlf);
                        fs.renameSync(generatedXlf, destXlf);

                        const fileStatus = projectManager.data.okapi.find(g => g.filter === filter)?.files.find(f => f.source === file);
                        if (fileStatus) {
                            fileStatus.status = 'extracted';
                            fileStatus.xliff = destXlf;
                        }
                    } else {
                        console.error(`XLF not found after extraction: ${generatedXlf}`);
                    }
                }
            } catch (error: any) {
                vscode.window.showErrorMessage(`Failed to extract file ${path.basename(file)}: ${error.message || error}`);
                console.error(`Failed to extract file ${file} with filter ${filter}:`, error);
            }
            projectManager.save();
        }
    }

    projectManager.save();
}

// ----------------------------------------------------------------------------
// postprocessor
// ----------------------------------------------------------------------------
export async function postprocessor(root: string) {
    const data = globalShWvData;
    const storagePath = DirHelper.getStoragePath(root);
    const shwvtPath = DirHelper.getShwvtPath(root);

    if (exists(storagePath)) {
        const content = fs.readFileSync(storagePath, 'utf-8');
        const parsed = JSON.parse(content);
        data.meta = parsed.meta;
        data.body = parsed.body;
        if (parsed.projectInfo) {
            data.projectInfo = parsed.projectInfo;
        }

        if (exists(shwvtPath)) {
            data.update(shwvtPath);
            data.save(root);
        }

        const completedDir = path.join(root, 'Working', '05_COMPLETED');
        ensureDir(completedDir);

        // Copy latest project.json for persistence in Completed
        if (exists(storagePath)) {
            fs.copyFileSync(storagePath, path.join(completedDir, 'project.json'));
        }

        // Export reusable TM and working TB JSONL assets in Completed
        const tmJsonl = buildCompletedTmJsonl(data);
        const tbJsonl = buildCompletedTbJsonl(data);
        fs.writeFileSync(path.join(completedDir, tmJsonl.fileName), tmJsonl.content, 'utf-8');
        fs.writeFileSync(path.join(completedDir, tbJsonl.fileName), tbJsonl.content, 'utf-8');

        // Copy all JSON ShWvData files for persistence in Completed
        const xlfJsonDir = path.join(root, 'Working', '03_XLF_JSON');
        if (fs.existsSync(xlfJsonDir)) {
            const jsonFiles = fs.readdirSync(xlfJsonDir).filter(f => f.toLowerCase().endsWith('.json'));
            for (const f of jsonFiles) {
                fs.copyFileSync(path.join(xlfJsonDir, f), path.join(completedDir, f));
            }
        }

        for (const fileInfo of data.meta.files) {
            const originalName = fileInfo.name;
            const ext = path.extname(originalName);
            const baseName = path.basename(originalName, ext);

            const originalXlfPath = path.join(root, 'Working', '03_XLF_JSON', originalName);
            const completedXlfPath = path.join(completedDir, baseName + '-done' + ext);

            const slicedUnits = data.body.units.filter(u => u.idx >= fileInfo.start && u.idx <= fileInfo.end);
            await data.saveXlf(completedXlfPath, originalXlfPath, slicedUnits);
        }
    }
}
// ----------------------------------------------------------------------------
// runPackage (Merge)
// ----------------------------------------------------------------------------
export async function runPackage(root: string) {
    // Ensure completed XLF files are created/updated in 05_COMPLETED before packaging
    await postprocessor(root);

    const sourceDir = path.join(root, 'Working', '02_SOURCE');
    const completedDir = path.join(root, 'Working', '05_COMPLETED');
    const packageDir = path.join(root, 'Working', '06_PACKAGE');
    ensureDir(packageDir);

    const projectManager = new ProjectManager(root);
    const sourceLang = projectManager.data.sourceLanguage;
    const targetLang = projectManager.data.targetLanguage;
    const filterEngine = getFilterEngine();
    let tikalPath: string | undefined;
    let suffolkPath: string | undefined;

    for (const group of projectManager.data.okapi) {
        const filesToMergeTikal: string[] = [];
        const xlfFilesToCleanup: string[] = [];

        for (const file of group.files) {
            if (file.status === 'extracted' || file.status === 'translated' || file.status === 'merged') {
                if (file.xliff) {
                    const originalName = path.basename(file.xliff);
                    const ext = path.extname(originalName);
                    const baseName = path.basename(originalName, ext);
                    const completedXlfPath = path.join(completedDir, baseName + '-done' + ext);

                    if (exists(completedXlfPath)) {
                        const originalExt = path.extname(file.source).toLowerCase();
                        const isXliff = ['.xlf', '.xliff', '.mxliff', '.mqxliff', '.sdlxliff'].includes(originalExt);

                        if (isXliff) {
                            // Direct copy for standard XLIFF-like files, skipping Okapi merge
                            const finalDest = path.join(packageDir, path.basename(file.source));
                            if (exists(finalDest)) fs.unlinkSync(finalDest);
                            fs.copyFileSync(completedXlfPath, finalDest);
                            file.status = 'merged';
                        } else if (filterEngine === 'suffolk' && isSuffolkSupported(file.source)) {
                            // Pure Rust merge via Suffolk directly into 06_PACKAGE
                            try {
                                if (!suffolkPath) {
                                    suffolkPath = resolveSuffolkPath(root);
                                }
                                const finalDest = path.join(packageDir, path.basename(file.source));
                                if (exists(finalDest)) fs.unlinkSync(finalDest);
                                await runSuffolkMerge(suffolkPath, completedXlfPath, file.source, finalDest, root);
                                file.status = 'merged';
                            } catch (e: any) {
                                vscode.window.showErrorMessage(`Suffolk merge failed for ${path.basename(file.source)}: ${e.message || e}`);
                                console.error("Suffolk merge error:", e);
                            }
                        } else {
                            // Tikal merge preparation
                            const expectedXlf = file.source + '.xlf';
                            fs.copyFileSync(completedXlfPath, expectedXlf);
                            file.status = 'translated';
                            filesToMergeTikal.push(file.source);
                            xlfFilesToCleanup.push(expectedXlf);
                        }
                    }
                }
            }
        }

        if (filesToMergeTikal.length > 0) {
            try {
                if (!tikalPath) {
                    tikalPath = resolveTikalPath();
                }
                for (const srcFile of filesToMergeTikal) {
                    await runTikal(tikalPath, group.filter, srcFile + '.xlf', 'merge', sourceLang, targetLang, undefined, root);
                }

                // Find the merged files and move them to 06_PACKAGE
                for (const srcFile of filesToMergeTikal) {
                    const parsed = path.parse(srcFile);
                    const langShort = targetLang ? targetLang.split('-')[0] : '';
                    const expectedOut1 = path.join(parsed.dir, `${parsed.name}.${targetLang}${parsed.ext}`);
                    const expectedOut2 = path.join(parsed.dir, `${parsed.name}.${langShort}${parsed.ext}`);
                    const expectedOut3 = path.join(parsed.dir, `${parsed.name}.out${parsed.ext}`);

                    let mergedFile: string | null = null;
                    if (exists(expectedOut1)) mergedFile = expectedOut1;
                    else if (exists(expectedOut2)) mergedFile = expectedOut2;
                    else if (exists(expectedOut3)) mergedFile = expectedOut3;
                    else {
                        const dirFiles = fs.readdirSync(parsed.dir);
                        for (const df of dirFiles) {
                            if (df !== parsed.base && df.includes(parsed.name) && df.endsWith(parsed.ext) && !df.endsWith('.xlf')) {
                                mergedFile = path.join(parsed.dir, df);
                                break;
                            }
                        }
                    }

                    if (mergedFile && exists(mergedFile)) {
                        const finalDest = path.join(packageDir, path.basename(mergedFile));
                        if (exists(finalDest)) fs.unlinkSync(finalDest);
                        fs.renameSync(mergedFile, finalDest);

                        const fileStatus = group.files.find(f => f.source === srcFile);
                        if (fileStatus) fileStatus.status = 'merged';
                    }
                }
            } catch (error: any) {
                vscode.window.showErrorMessage(`Tikal Package failed: ${error.message || error}`);
                console.error("Tikal Package error:", error);
            } finally {
                for (const cleanupFile of xlfFilesToCleanup) {
                    if (exists(cleanupFile)) {
                        try { fs.unlinkSync(cleanupFile); } catch (e) { /* ignore */ }
                    }
                }
            }
        }
    }

    projectManager.save();
}

export async function saveAndCloseShwvEditors(root: string): Promise<void> {
    const shwvsPath = DirHelper.getShwvsPath(root);
    const shwvtPath = DirHelper.getShwvtPath(root);

    // Save dirty files
    for (const doc of vscode.workspace.textDocuments) {
        if (doc.isDirty && (doc.uri.fsPath === shwvsPath || doc.uri.fsPath === shwvtPath)) {
            await doc.save();
        }
    }

    // Close corresponding editors
    for (const group of vscode.window.tabGroups.all) {
        for (const tab of group.tabs) {
            if (tab.input instanceof vscode.TabInputText) {
                const filePath = tab.input.uri.fsPath;
                if (filePath === shwvsPath || filePath === shwvtPath) {
                    await vscode.window.tabGroups.close(tab);
                }
            }
        }
    }
}

function isPathUnderWorkingOrProject(filePath: string, root: string): boolean {
    const normFile = path.normalize(filePath).toLowerCase();
    const normWorking = path.normalize(path.join(root, 'Working')).toLowerCase();
    const normProjectJson = path.normalize(path.join(root, 'project.json')).toLowerCase();

    if (normFile === normProjectJson) {
        return true;
    }

    const rel = path.relative(normWorking, normFile);
    return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function getTabUris(tab: vscode.Tab): vscode.Uri[] {
    const uris: vscode.Uri[] = [];
    const input = tab.input as any;
    if (!input) return uris;

    if (input instanceof vscode.TabInputText || input instanceof vscode.TabInputCustom || input instanceof vscode.TabInputNotebook) {
        if (input.uri) uris.push(input.uri);
    } else if (input instanceof vscode.TabInputTextDiff || input instanceof vscode.TabInputNotebookDiff) {
        if (input.original) uris.push(input.original);
        if (input.modified) uris.push(input.modified);
    } else {
        if (input.uri instanceof vscode.Uri) uris.push(input.uri);
        if (input.original instanceof vscode.Uri) uris.push(input.original);
        if (input.modified instanceof vscode.Uri) uris.push(input.modified);
    }

    return uris;
}

export async function saveAndCloseWorkingEditors(root: string): Promise<void> {
    for (const doc of vscode.workspace.textDocuments) {
        if (doc.isDirty && doc.uri && doc.uri.scheme === 'file' && isPathUnderWorkingOrProject(doc.uri.fsPath, root)) {
            try {
                await doc.save();
            } catch (e) {
                console.error(`Failed to save document ${doc.uri.fsPath}:`, e);
            }
        }
    }

    const tabsToClose: vscode.Tab[] = [];
    for (const group of vscode.window.tabGroups.all) {
        for (const tab of group.tabs) {
            const uris = getTabUris(tab);
            const matches = uris.some(u => u.scheme === 'file' && isPathUnderWorkingOrProject(u.fsPath, root));
            if (matches) {
                tabsToClose.push(tab);
            }
        }
    }

    for (const tab of tabsToClose) {
        try {
            await vscode.window.tabGroups.close(tab);
        } catch (e) {
            console.error(`Failed to close tab:`, e);
        }
    }
}


export async function incrementalAddSource(root: string): Promise<ShWvData | undefined> {
    const data = globalShWvData;
    // Ensure existing data is loaded
    if (!data.meta || !data.body || data.body.units.length === 0) {
        data.load(root);
    }

    const sourceDir = path.join(root, 'Working', '02_SOURCE');
    const xlfDir = path.join(root, 'Working', '03_XLF_JSON');
    ensureDir(xlfDir);

    const projectManager = new ProjectManager(root);

    // Get all files currently in Working/02_SOURCE
    const groups = groupFilesByFilter(sourceDir);

    // Identify registered files
    const registeredFiles = new Set<string>();
    for (const group of projectManager.data.okapi) {
        for (const f of group.files) {
            registeredFiles.add(f.source);
        }
    }

    // Filter to find new files
    const newFilesGroups: Record<string, string[]> = {};
    let hasNewFiles = false;
    for (const [filter, files] of Object.entries(groups)) {
        const newFiles = files.filter(f => !registeredFiles.has(f));
        if (newFiles.length > 0) {
            newFilesGroups[filter] = newFiles;
            hasNewFiles = true;
        }
    }

    if (!hasNewFiles) {
        vscode.window.showInformationMessage('No new source files found in Working/02_SOURCE.');
        return undefined;
    }

    let tikalPath: string | undefined;
    const newXlfFiles: string[] = [];

    for (const [filter, files] of Object.entries(newFilesGroups)) {
        const fileStatuses = files.map(f => ({ source: f, xliff: null as string | null, status: 'error' as ProjectFileStatus['status'] }));
        projectManager.addGroup(filter, fileStatuses);

        for (const file of files) {
            try {
                const ext = path.extname(file).toLowerCase();
                const isXliff = ['.xlf', '.xliff', '.mxliff', '.mqxliff', '.sdlxliff'].includes(ext);

                if (isXliff) {
                    const xlfBasename = path.basename(file);
                    const destXlf = path.join(xlfDir, xlfBasename);
                    if (exists(destXlf)) fs.unlinkSync(destXlf);
                    fs.copyFileSync(file, destXlf);

                    const fileStatus = projectManager.data.okapi.find(g => g.filter === filter)?.files.find(f => f.source === file);
                    if (fileStatus) {
                        fileStatus.status = 'extracted';
                        fileStatus.xliff = destXlf;
                    }
                    newXlfFiles.push(destXlf);
                } else {
                    if (!tikalPath) {
                        tikalPath = resolveTikalPath();
                    }
                    // @ts-ignore
                    await runTikal(tikalPath, filter, file, 'extract', projectManager.data.sourceLanguage, projectManager.data.targetLanguage, undefined, root);
                    
                    const generatedXlf = file + '.xlf';
                    if (exists(generatedXlf)) {
                        const destXlf = path.join(xlfDir, path.basename(generatedXlf));
                        if (exists(destXlf)) fs.unlinkSync(destXlf);
                        fs.renameSync(generatedXlf, destXlf);
                        
                        const fileStatus = projectManager.data.okapi.find(g => g.filter === filter)?.files.find(f => f.source === file);
                        if (fileStatus) {
                            fileStatus.status = 'extracted';
                            fileStatus.xliff = destXlf;
                        }
                        newXlfFiles.push(destXlf);
                    }
                }
            } catch (err: any) {
                vscode.window.showErrorMessage(`Extraction failed for ${path.basename(file)}: ${err.message}`);
            }
        }
    }

    projectManager.save();

    if (newXlfFiles.length > 0) {
        // Update ShWvData projectInfo if present
        data.projectInfo = projectManager.data;
        
        // Append new units/metadata
        await data.parse(newXlfFiles);
        // Analyze project with TM/TB (matches for new units will be populated, old units preserved)
        await data.analyze(root);
        // Save project json
        data.save(root);
        // Write .shwvs and .shwvt
        await data.writeShwv(root);

        vscode.window.showInformationMessage(`Successfully added ${newXlfFiles.length} file(s) to project.`);
        return data;
    }

    return undefined;
}

/**
 * Exports current target translation lines to Working/04_SHWV/Workflow-X.txt
 */
export function exportWorkflowStep(root: string, workflowIndex: number, lines: string[]): string {
    const shwvDir = path.join(root, 'Working', '04_SHWV');
    ensureDir(shwvDir);
    const exportPath = path.join(shwvDir, `Workflow-${workflowIndex}.txt`);
    fs.writeFileSync(exportPath, lines.join('\n'), 'utf-8');
    return exportPath;
}

/**
 * Updates or creates workflow.ini with the given workflow index
 */
export function updateWorkflowIni(root: string, newIndex: number): void {
    const workflowPath = path.join(root, 'workflow.ini');
    if (fs.existsSync(workflowPath)) {
        try {
            const content = fs.readFileSync(workflowPath, 'utf-8');
            let found = false;
            const updated = content.split('\n').map(line => {
                if (/^\s*index\s*=/i.test(line)) {
                    found = true;
                    return `index=${newIndex}`;
                }
                return line;
            }).join('\n');

            if (found) {
                fs.writeFileSync(workflowPath, updated, 'utf-8');
            } else {
                fs.writeFileSync(workflowPath, `index=${newIndex}\n` + content, 'utf-8');
            }
        } catch (e) {
            console.error("Failed to update workflow.ini", e);
        }
    } else {
        const defaultIniContent = `index=${newIndex}\nrole=Translation\nname=Sheep\nsegmentation=line\n`;
        fs.writeFileSync(workflowPath, defaultIniContent, 'utf-8');
    }
}

/**
 * Advances the workflow to the next step:
 * 1. Closes/saves existing editors.
 * 2. Exports current targets to Working/04_SHWV/Workflow-X.txt.
 * 3. Shifts tgt to pre, clears tgt, and increments workflow index.
 * 4. Updates workflow.ini and saves project.json.
 * 5. Rewrites Target.shwvt with empty lines and reloads ShWvData.
 */
export async function advanceWorkflow(root: string): Promise<{ previousIndex: number; newIndex: number; exportedPath: string; data: ShWvData }> {
    await saveAndCloseShwvEditors(root);

    const data = globalShWvData;
    if (!data.meta || !data.body || data.body.units.length === 0) {
        data.load(root);
    }

    const currentTargets = data.body.units.map(u => u.tgt || u.pre || '');
    const previousIndex = data.advanceWorkflowStep();
    const newIndex = data.meta.workflow?.index ?? (previousIndex + 1);

    // Export Workflow-X.txt
    const exportedPath = exportWorkflowStep(root, previousIndex, currentTargets);

    // Update workflow.ini
    updateWorkflowIni(root, newIndex);

    // Save project.json
    data.save(root);

    // Write updated Target.shwvt and Source.shwvs with scoped units
    await data.writeShwv(root);

    return {
        previousIndex,
        newIndex,
        exportedPath,
        data
    };
}

/**
 * Exports scoped units as a patch JSON file to Working/04_SHWV/
 */
export async function exportScopedPatch(root: string): Promise<{ exportPath: string; count: number }> {
    const data = globalShWvData;
    if (!data.meta || !data.body || data.body.units.length === 0) {
        data.load(root);
    }
    const shwvtPath = DirHelper.getShwvtPath(root);
    if (fs.existsSync(shwvtPath)) {
        data.update(shwvtPath);
    }

    const scopedUnits = data.getScopedUnits();
    const patchUnits = scopedUnits.map(u => ({
        idx: u.idx,
        src: u.src,
        tgt: u.tgt || '',
        pre: u.pre || '',
        status: u.status || 0,
        note: u.note
    }));

    const workflow = data.meta.workflow;
    const role = workflow?.role || 'Translation';
    const rangeTag = workflow?.range ? `range-${workflow.range.replace(/[, ]+/g, '_')}` : (workflow?.files ? 'files' : 'all');
    const filename = `patch_${role}_${rangeTag}.json`;

    const shwvDir = path.join(root, 'Working', '04_SHWV');
    ensureDir(shwvDir);
    const exportPath = path.join(shwvDir, filename);

    const payload = {
        units: patchUnits,
        terms: data.body.terms || []
    };

    fs.writeFileSync(exportPath, JSON.stringify(payload, null, 2), 'utf-8');
    return { exportPath, count: patchUnits.length };
}

export interface ExtractedPatchPayload {
    units: Array<Partial<ShWvUnit> & { idx: number }>;
    terms: Array<{ src: string; tgt: string }>;
}

/**
 * Normalizes legacy array patches, { units, terms } patches, and full project.json objects.
 */
export function extractPatchPayload(parsed: any): ExtractedPatchPayload | null {
    if (!parsed) return null;
    if (Array.isArray(parsed)) {
        return { units: parsed, terms: [] };
    }
    if (typeof parsed === 'object') {
        if (parsed.body && (Array.isArray(parsed.body.units) || Array.isArray(parsed.body.terms))) {
            return {
                units: Array.isArray(parsed.body.units) ? parsed.body.units : [],
                terms: Array.isArray(parsed.body.terms) ? parsed.body.terms : []
            };
        }
        if (Array.isArray(parsed.units) || Array.isArray(parsed.terms)) {
            return {
                units: Array.isArray(parsed.units) ? parsed.units : [],
                terms: Array.isArray(parsed.terms) ? parsed.terms : []
            };
        }
    }
    return null;
}

/**
 * Merges patch units and terms into ShWvData, propagates translations, saves project.json and updates editor files.
 */
export async function mergePatchData(root: string, rawPatch: any): Promise<{ updatedUnits: number[]; addedTerms: number }> {
    const extracted = extractPatchPayload(rawPatch);
    if (!extracted) {
        return { updatedUnits: [], addedTerms: 0 };
    }

    const data = globalShWvData;
    if (!data.meta || !data.body || data.body.units.length === 0) {
        data.load(root);
    }

    const unitMap = new Map<number, ShWvUnit>();
    for (const u of data.body.units) {
        unitMap.set(u.idx, u);
    }

    const updatedIndices: number[] = [];
    for (const patch of extracted.units) {
        const targetUnit = unitMap.get(patch.idx);
        if (targetUnit) {
            let changed = false;
            if (patch.tgt !== undefined && patch.tgt !== targetUnit.tgt) {
                targetUnit.tgt = patch.tgt;
                changed = true;
            }
            if (patch.pre !== undefined && patch.pre !== targetUnit.pre) {
                targetUnit.pre = patch.pre;
                changed = true;
            }
            if (patch.status !== undefined && patch.status !== targetUnit.status) {
                targetUnit.status = patch.status;
                changed = true;
            }
            if (patch.note !== undefined && patch.note !== targetUnit.note) {
                targetUnit.note = patch.note;
                changed = true;
            }
            if (patch.memo !== undefined && patch.memo !== targetUnit.memo) {
                targetUnit.memo = patch.memo;
                changed = true;
            }
            if (changed) {
                updatedIndices.push(patch.idx);
            }
        }
    }

    // Merge terms (union: only add pairs not already present in parent body.terms)
    let addedTermsCount = 0;
    if (extracted.terms.length > 0) {
        const existingSet = new Set((data.body.terms || []).map(t => `${t.src}\0${t.tgt}`));
        const newTerms: Array<{ src: string; tgt: string }> = [];
        for (const t of extracted.terms) {
            const src = typeof t?.src === 'string' ? t.src.trim() : '';
            const tgt = typeof t?.tgt === 'string' ? t.tgt.trim() : '';
            if (!src || !tgt) continue;
            const key = `${src}\0${tgt}`;
            if (!existingSet.has(key)) {
                existingSet.add(key);
                newTerms.push({ src, tgt });
            }
        }
        if (newTerms.length > 0) {
            data.applyTermChanges({ added: newTerms, updated: [], deleted: [] });
            addedTermsCount = newTerms.length;
        }
    }

    if (updatedIndices.length > 0 || addedTermsCount > 0) {
        data.propagateAllTranslations();
        data.save(root);
        await data.writeShwv(root);
        globalDirector.initializeFromState();
    }

    return { updatedUnits: updatedIndices, addedTerms: addedTermsCount };
}

/**
 * Legacy wrapper: Merges patch units into ShWvData.
 */
export async function mergePatchUnits(root: string, patchUnits: Array<Partial<ShWvUnit> & { idx: number }>): Promise<number[]> {
    const res = await mergePatchData(root, patchUnits);
    return res.updatedUnits;
}

export interface ScopedAssignment {
    name: string;
    role?: string;
    index?: number;
    segmentation?: string;
    range?: string;
    files?: string[] | string;
}

/**
 * Generates scoped project packages in Working/99_MANAGE/<name>/ for each assigned worker.
 */
export async function generateScopedProjects(root: string, assignments: ScopedAssignment[]): Promise<{ manageDir: string; generated: string[] }> {
    const data = globalShWvData;
    if (!data.meta || !data.body || data.body.units.length === 0) {
        data.load(root);
    }
    const storagePath = DirHelper.getStoragePath(root);
    if (!fs.existsSync(storagePath)) {
        data.save(root);
    }

    const manageDir = path.join(root, 'Working', '99_MANAGE');
    ensureDir(manageDir);

    const generated: string[] = [];

    for (const assign of assignments) {
        if (!assign.name || !assign.name.trim()) continue;
        const workerName = assign.name.trim().replace(/[\\/:*?"<>|]+/g, '_');
        const workerDir = path.join(manageDir, workerName);
        ensureDir(workerDir);

        // 1. Prepare scoped project.json
        const clonedData: any = JSON.parse(fs.readFileSync(storagePath, 'utf-8'));
        const workflowIndex = assign.index ?? (data.meta.workflow?.index ?? 1);
        const workflowRole = assign.role || data.meta.workflow?.role || 'Translation';
        const workflowSeg = assign.segmentation || data.meta.workflow?.segmentation || 'line';

        clonedData.meta = clonedData.meta || {};
        clonedData.meta.workflow = {
            index: workflowIndex,
            role: workflowRole,
            name: assign.name,
            segmentation: workflowSeg,
            range: assign.range || undefined,
            files: assign.files || undefined,
        };

        const targetProjectJson = path.join(workerDir, 'project.json');
        fs.writeFileSync(targetProjectJson, JSON.stringify(clonedData, null, 2), 'utf-8');

        // 2. Prepare workflow.ini
        let iniLines = [
            `index=${workflowIndex}`,
            `role=${workflowRole}`,
            `name=${assign.name}`,
            `segmentation=${workflowSeg}`,
        ];
        if (assign.range) {
            iniLines.push(`range=${assign.range}`);
        }
        if (assign.files) {
            const filesStr = Array.isArray(assign.files) ? assign.files.join(', ') : assign.files;
            iniLines.push(`files=${filesStr}`);
        }
        const targetWorkflowIni = path.join(workerDir, 'workflow.ini');
        fs.writeFileSync(targetWorkflowIni, iniLines.join('\n') + '\n', 'utf-8');

        // 3. Copy reference folder (Working/01_REF) if exists
        const refDir = path.join(root, 'Working', '01_REF');
        if (fs.existsSync(refDir)) {
            const targetRefDir = path.join(workerDir, 'Working', '01_REF');
            ensureDir(targetRefDir);
            copyDirRecursiveSync(refDir, targetRefDir);
        }

        generated.push(workerName);
    }

    return { manageDir, generated };
}

function copyDirRecursiveSync(src: string, dest: string) {
    if (!fs.existsSync(src)) return;
    ensureDir(dest);
    const entries = fs.readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);
        if (entry.isDirectory()) {
            copyDirRecursiveSync(srcPath, destPath);
        } else {
            fs.copyFileSync(srcPath, destPath);
        }
    }
}
