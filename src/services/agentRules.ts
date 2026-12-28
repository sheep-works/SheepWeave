import * as fs from 'fs';
import * as path from 'path';

/**
 * SHEEPWEAVE_RULES.md の本体内容
 */
export const SHEEPWEAVE_RULES_CONTENT = `# SheepWeave Project Rules for AI Assistants

This workspace is managed by SheepWeave, a CAT (Computer-Assisted Translation) tool.
AI assistants, agents, and LLMs operating within this project MUST adhere strictly to the following rules.

---

## ⚠️ 1. CRITICAL SAFETY CONSTRAINTS (READ-ONLY RULES)

- **NEVER directly edit, modify, truncate, or overwrite \`Working/04_SHWV/Target.shwvt\` under any circumstances.**
- **Reason:** \`Target.shwvt\` enforces a strict 1-to-1 line-level correspondence with \`Working/04_SHWV/Source.shwvs\` and internal project metadata (\`project.json\`). Any addition or deletion of newlines/empty lines will break line-number indexing and cause irrecoverable project corruption.
- **Output Rule:** When the user requests translation, proofreading, nuance checks, or editing for segments:
  - Output the results to the **chat response window** or to a separate markdown file (e.g., \`suggestions.md\`).
  - Instruct the user to review the suggestions and manually or safely apply them within SheepWeave.

---

## 📂 2. PROJECT STRUCTURE & DATA SCHEMA

### Key Files
- \`Working/04_SHWV/Target.shwvt\`:
  - Contains translated target text. Each line \`n\` (1-indexed) corresponds to segment \`idx === n\` (1-indexed).
  - **DO NOT EDIT DIRECTLY.**
- \`Working/04_SHWV/Source.shwvs\`:
  - Contains source text. Line \`n\` corresponds to line \`n\` of \`Target.shwvt\`.
- \`project.json\`:
  - The single source of truth for the project. Schema format (\`SHWV_DATA\` v1.5):
    \`\`\`json
    {
      "define": { "name": "SHWV_DATA", "version": "1.5" },
      "meta": {
        "sourceLang": "en-US",
        "targetLang": "ja-JP",
        "projectName": "..."
      },
      "body": {
        "units": [
          {
            "idx": 1,          // 1-based index (corresponds to line 1 in .shwvs / .shwvt)
            "src": "...",      // Source text
            "tgt": "...",      // Current target text
            "pre": "...",      // Previous target/MT draft
            "note": "...",     // Segment notes/context from source
            "memo": "..."      // User-defined memo (optional)
          }
        ]
      }
    }
    \`\`\`
- \`Working/01_REF/\`:
  - \`TM/\`: Translation Memory files
  - \`TB/\`: Termbase / glossary files
  - \`phrase.jsonl\`: Auto-completion and phrase snippets
- \`Working/99_MANAGE/\`:
  - \`working.jsonl\`: Lightweight 1-line-per-unit snapshot (\`{ idx, src, tgt, pre, note, memo }\`) exported from \`project.json\`.
  - \`.git/\`: Isolated Git repository tracking \`working.jsonl\` commits and revision intent. When the user asks to inspect translation revision history, commit intent, or missed propagation impacts, run \`git -C Working/99_MANAGE log -p\` (read-only).

---

## 🔍 3. IDENTIFYING TARGET SEGMENTS & CONTEXT

When the user sends text from \`Working/04_SHWV/Target.shwvt\`, inspect the corresponding segment according to the request (translation, proofreading, nuance explanation, origin/background check, etc.). **Unless the user explicitly provides or requests additional context, do NOT automatically search other lines or units to supplement context.**

1. **Locate the line number:** Identify the 1-based line number \`n\` in \`Working/04_SHWV/Target.shwvt\`. Use the provided line number if given; otherwise, match the text in \`Target.shwvt\`.
2. **Map to \`project.json\`:** For 1-based line \`n\` in \`Target.shwvt\`, reference \`body.units[n - 1]\` in \`project.json\` and verify that its \`idx === n\`:
   \`\`\`text
   Target.shwvt line n
       -> project.json body.units[n - 1]
       -> entry.idx === n
   \`\`\`
   **NEVER map segments using physical line numbers in the \`project.json\` file.** Always use the \`body.units\` array position and \`idx\`.
3. **Inspect segment fields:** Check \`src\` (source), \`tgt\` (current target), \`pre\` (previous target/draft), \`note\` (notes/context), and \`memo\` (user memo, if present). Cross-check \`Working/04_SHWV/Source.shwvs\` at line \`n\` when needed.
4. **Multi-line input:** Map each line individually and preserve the exact line count and order, including blank lines.
5. **Ambiguity or mismatch:** If unnumbered text matches multiple lines, only partially matches, or \`entry.idx !== n\` (e.g., when scope filtering is active), **do NOT guess** — ask the user to confirm the target line number.

---

## 💬 4. RESPONSE GUIDELINES BY REQUEST TYPE

- **Translation / Proofreading:** Base proposals on \`src\`, \`tgt\`, \`pre\`, \`note\` (and \`memo\`). When proposing changes, include the 1-based line number and rationale.
- **Nuance Questions:** Go beyond literal translation. Explain whether the expression reads as a genuine question, rhetorical question, sarcasm, joke, etc. Cite the unit's \`src\`, \`tgt\`, \`pre\`, and \`note\` as evidence. If ambiguous, present multiple interpretations with their likelihood/confidence. Never determine intent solely from punctuation (such as \`?\`), and clearly state the limitation if surrounding dialogue or situation is needed.
- **Origin / Background Questions:** Check whether \`src\` or \`note\` contains clues or references. **Do NOT automatically search other lines or occurrences of the same term to fill in context.** Distinguish verified facts from speculation; if evidence is lacking, do not assert an origin and ask the user for additional context.
- **Context Scope:** Automatically inspect **only** the unit(s) corresponding to the user's text (\`src\`, \`tgt\`, \`pre\`, \`note\`, \`memo\`). Do **not** inspect adjacent lines, distant lines, or other segments unless the user explicitly provides them as context. If more context is needed, ask the user rather than guessing.

---

## 📝 5. RECOMMENDED OUTPUT FORMAT

When proposing translations or corrections, present them with 1-based line numbers so the translator can easily identify and copy them:

| Line (1-based) | Source | Suggested Target | Notes / Rationale |
| :--- | :--- | :--- | :--- |
| 12 | Example source sentence. | 例の原文です。 | カジュアルな口調に調整 |

---

## 🤖 6. NOTE TO THE AI AGENT
If the user asks you to "apply", "save", or "write" translations to the project, politely decline editing \`Target.shwvt\` directly. Instead, offer to save them into \`suggestions.md\` or present them clearly in the chat response.
`;

const AGENT_RULE_SHORTCUT = `# SheepWeave AI Assistant Instructions
Please strictly follow all instructions and safety constraints defined in \`SHEEPWEAVE_RULES.md\`.
CRITICAL: Never edit \`Working/04_SHWV/Target.shwvt\` directly to preserve line count integrity. Output all suggestions to chat or \`suggestions.md\`.
`;

const CURSOR_MDC_CONTENT = `---
description: SheepWeave project rules and Target.shwvt protection
globs: *
alwaysApply: true
---
Please strictly follow all instructions and safety constraints defined in \`SHEEPWEAVE_RULES.md\`.
CRITICAL: Never edit \`Working/04_SHWV/Target.shwvt\` directly to preserve line count integrity. Output all suggestions to chat or \`suggestions.md\`.
`;

export interface RuleFileTarget {
    relativePath: string;
    content: string;
    description: string;
}

export const AGENT_RULE_TARGETS: RuleFileTarget[] = [
    {
        relativePath: 'SHEEPWEAVE_RULES.md',
        content: SHEEPWEAVE_RULES_CONTENT,
        description: 'SheepWeave core project rules (Single Source of Truth)'
    },
    {
        relativePath: '.cursorrules',
        content: AGENT_RULE_SHORTCUT,
        description: 'Cursor rules'
    },
    {
        relativePath: '.cursor/rules/sheepweave.mdc',
        content: CURSOR_MDC_CONTENT,
        description: 'Cursor modern rule (.mdc)'
    },
    {
        relativePath: '.clinerules',
        content: AGENT_RULE_SHORTCUT,
        description: 'Cline / Roo Code rules'
    },
    {
        relativePath: '.windsurfrules',
        content: AGENT_RULE_SHORTCUT,
        description: 'Windsurf rules'
    },
    {
        relativePath: '.github/copilot-instructions.md',
        content: AGENT_RULE_SHORTCUT,
        description: 'GitHub Copilot instructions'
    },
    {
        relativePath: '.gemini/antigravity/rules/sheepweave.md',
        content: AGENT_RULE_SHORTCUT,
        description: 'Gemini Antigravity rules'
    }
];

/**
 * プロジェクトルートにエージェント用ルール設定ファイルを配置する
 * @param root プロジェクトルートパス
 * @param overwrite すでに存在する場合に上書きするかどうか (デフォルト: false)
 */
export function setupAgentRules(root: string, overwrite: boolean = false): { created: string[]; skipped: string[] } {
    const created: string[] = [];
    const skipped: string[] = [];

    for (const target of AGENT_RULE_TARGETS) {
        const fullPath = path.join(root, target.relativePath);
        const dir = path.dirname(fullPath);

        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        if (fs.existsSync(fullPath) && !overwrite) {
            skipped.push(target.relativePath);
        } else {
            fs.writeFileSync(fullPath, target.content, 'utf-8');
            created.push(target.relativePath);
        }
    }

    return { created, skipped };
}
