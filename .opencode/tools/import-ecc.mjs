#!/usr/bin/env node
/**
 * Import ECC (affaan-m/ECC) skills + agents into this project's .opencode/.
 *
 * Usage:
 *   node .opencode/tools/import-ecc.mjs <path-to-ecc-clone>
 *   node .opencode/tools/import-ecc.mjs            (uses ECC_SRC env or default temp clone)
 *
 * What it does:
 *   1. Archives ALL ECC skills/agents verbatim under .opencode/ecc-archive/
 *      (reference copy; OpenCode only discovers .opencode/skills/** and .opencode/agents/**).
 *   2. Copies ALL ECC skills into .opencode/skills/ (active).
 *   3. Converts ALL ECC agents (Claude-style frontmatter) to OpenCode V2
 *      agents (.opencode/agents/<name>.md, mode: subagent + permissions).
 *      ECC `architect` is renamed to `ecc-architect` (see AGENT_RENAME).
 *   4. Copies curated ECC commands into .opencode/commands/
 *      (legacy `subtask:` -> V2 `subagent:`).
 *
 * Idempotent: re-running overwrites the imported copies.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const opencodeDir = join(projectRoot, ".opencode");

const src =
  process.argv[2] ||
  process.env.ECC_SRC ||
  "C:\\Users\\JaiHanuman\\AppData\\Local\\Temp\\opencode\\ecc";

if (!existsSync(join(src, "skills")) || !existsSync(join(src, "agents"))) {
  console.error(`ECC source not found at: ${src}`);
  console.error("Clone it first: git clone --depth 1 https://github.com/affaan-m/ecc <path>");
  process.exit(1);
}

// ---------------------------------------------------------------- all sets
// ALL ECC skills and agents are activated (user decision, 2026-12-14).
// The only rename: ECC `architect` -> `ecc-architect`, because the user's
// global OpenCode config already defines a custom `architect` agent and a
// project file with the same ID would override/merge into it.
const AGENT_RENAME = { architect: "ecc-architect" };

// Commands from ECC's .opencode/commands (OpenCode-native) ...
const COMMANDS_FROM_OPENCODE_DIR = [
  "build-fix",
  "checkpoint",
  "code-review",
  "e2e",
  "eval",
  "harness-audit",
  "learn",
  "orchestrate",
  "plan",
  "quality-gate",
  "refactor-clean",
  "security",
  "security-scan",
  "skill-create",
  "tdd",
  "test-coverage",
  "update-codemaps",
  "update-docs",
  "verify",
];
// ... and stack-specific ones from ECC root commands/.
const COMMANDS_FROM_ROOT = [
  "flutter-build",
  "flutter-review",
  "flutter-test",
  "python-review",
  "react-build",
  "react-review",
  "react-test",
  "review-pr",
];

// ---------------------------------------------------------------- helpers
function copyDir(from, to) {
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true, force: true });
}

function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].trim().replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");
  }
  return { meta, body: m[2] };
}

function convertAgent(name, destName = name) {
  const raw = readFileSync(join(src, "agents", `${name}.md`), "utf8");
  const { meta, body } = parseFrontmatter(raw);
  const description = meta.description || name;
  const canEdit = /Write|Edit/i.test(meta.tools || "");

  const perms = canEdit
    ? [
        `  - action: edit\n    resource: "*"\n    effect: allow`,
        `  - action: shell\n    resource: "*"\n    effect: allow`,
        `  - action: shell\n    resource: "git push*"\n    effect: ask`,
      ]
    : [
        `  - action: edit\n    resource: "*"\n    effect: deny`,
        `  - action: shell\n    resource: "*"\n    effect: deny`,
        `  - action: shell\n    resource: "git diff*"\n    effect: allow`,
        `  - action: shell\n    resource: "git status*"\n    effect: allow`,
        `  - action: shell\n    resource: "git log*"\n    effect: allow`,
        `  - action: shell\n    resource: "git show*"\n    effect: allow`,
      ];

  const out = [
    "---",
    `description: ${JSON.stringify(description)}`,
    "mode: subagent",
    "permissions:",
    ...perms,
    "---",
    "",
    `<!-- Imported from affaan-m/ECC (agents/${name}.md)${destName !== name ? `, renamed to ${destName} to avoid colliding with the global custom "architect" agent` : ""}, converted to OpenCode V2 format. Original: https://github.com/affaan-m/ecc -->`,
    "",
    body.trimStart(),
    "",
  ].join("\n");

  const dest = join(opencodeDir, "agents", `${destName}.md`);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, out);
}

// Root ECC commands ship without frontmatter; give them OpenCode V2 metadata.
const COMMAND_AGENT_MAP = {
  "flutter-build": { agent: "dart-build-resolver", description: "Fix Flutter/Dart build errors" },
  "flutter-review": { agent: "flutter-reviewer", description: "Review Flutter/Dart code" },
  "flutter-test": { agent: "tdd-guide", description: "Flutter/Dart TDD workflow" },
  "python-review": { agent: "python-reviewer", description: "Review Python code" },
  "react-build": { agent: "react-build-resolver", description: "Fix React/Next.js build errors" },
  "react-review": { agent: "react-reviewer", description: "Review React code" },
  "react-test": { agent: "tdd-guide", description: "React TDD workflow" },
  "review-pr": { agent: "code-reviewer", description: "Review a pull request" },
};

function copyCommand(file, fromDir) {
  const from = join(fromDir, file);
  if (!existsSync(from)) {
    console.warn(`  ! command missing in source, skipped: ${file}`);
    return false;
  }
  let text = readFileSync(from, "utf8");
  // V1 `subtask:` is a deprecated alias of V2 `subagent:` — normalize.
  text = text.replace(/^subtask:/m, "subagent:");
  const mapped = COMMAND_AGENT_MAP[file.replace(/\.md$/, "")];
  if (mapped && !text.startsWith("---")) {
    text = `---\ndescription: ${mapped.description}\nagent: ${mapped.agent}\nsubagent: true\n---\n\n${text}`;
  } else if (mapped && !/^agent:/m.test(text.split("---")[1] || "")) {
    // Frontmatter exists but has no agent — inject agent/subagent into it.
    text = text.replace(/\r?\n---/, `\nagent: ${mapped.agent}\nsubagent: true\n---`);
  }
  const dest = join(opencodeDir, "commands", file);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, text);
  return true;
}

// ---------------------------------------------------------------- run
console.log(`ECC source : ${src}`);
console.log(`Project    : ${projectRoot}\n`);

// 1) Full archive (inactive)
const archiveDir = join(opencodeDir, "ecc-archive");
copyDir(join(src, "skills"), join(archiveDir, "skills"));
copyDir(join(src, "agents"), join(archiveDir, "agents"));
const archiveSkills = readdirSync(join(archiveDir, "skills"), { withFileTypes: true }).filter((d) => d.isDirectory()).length;
const archiveAgents = readdirSync(join(archiveDir, "agents")).filter((f) => f.endsWith(".md")).length;
console.log(`[archive] .opencode/ecc-archive/skills  (${archiveSkills} skills, inactive)`);
console.log(`[archive] .opencode/ecc-archive/agents  (${archiveAgents} agents, inactive)\n`);

// 2) ALL active skills
const allSkills = readdirSync(join(src, "skills"), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();
let skillOk = 0;
for (const s of allSkills) {
  const from = join(src, "skills", s);
  if (!existsSync(join(from, "SKILL.md"))) {
    console.warn(`  ! skill missing SKILL.md, skipped: ${s}`);
    continue;
  }
  copyDir(from, join(opencodeDir, "skills", s));
  skillOk++;
}
console.log(`[skills ] .opencode/skills/  (${skillOk}/${allSkills.length} active)\n`);

// 3) ALL active agents (converted)
const allAgents = readdirSync(join(src, "agents"))
  .filter((f) => f.endsWith(".md"))
  .map((f) => f.replace(/\.md$/, ""))
  .sort();
let agentOk = 0;
for (const a of allAgents) {
  convertAgent(a, AGENT_RENAME[a] || a);
  agentOk++;
}
console.log(`[agents ] .opencode/agents/  (${agentOk}/${allAgents.length} active, mode: subagent)\n`);

// 4) Commands
let cmdOk = 0;
for (const c of COMMANDS_FROM_OPENCODE_DIR) {
  if (copyCommand(`${c}.md`, join(src, ".opencode", "commands"))) cmdOk++;
}
for (const c of COMMANDS_FROM_ROOT) {
  if (copyCommand(`${c}.md`, join(src, "commands"))) cmdOk++;
}
console.log(`[commands] .opencode/commands/  (${cmdOk} active)\n`);

console.log("Done. See docs/ecc/ROLES.md for the role -> agent/skill/command map.");
