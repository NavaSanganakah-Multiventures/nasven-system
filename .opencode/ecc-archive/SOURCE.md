# ECC Archive — Source

- **Upstream**: https://github.com/affaan-m/ecc (Everything Claude Code)
- **ECC version**: 2.2.3 (`VERSION` file)
- **Cloned commit**: `4adeee6` (2026-11-19) — shallow clone (`--depth 1`)
- **License**: MIT (Copyright (c) 2026 Affaan Mustafa) — copy included in the
  clone (`.opencode/tools/` import keeps upstream attribution in each
  converted agent's header comment).
- **Local clone path (this machine)**: `C:\Users\JaiHanuman\AppData\Local\Temp\opencode\ecc`
  (re-clone if missing: `git clone --depth 1 https://github.com/affaan-m/ecc <path>`)
- **Imported on**: 2026-12-14

## Contents

This folder is the **verbatim reference copy**. The active copies live in
`.opencode/skills/` (all **328** skills) and `.opencode/agents/` (all **72**
agents, converted to OpenCode V2). OpenCode discovers only the active paths.

| Folder | What |
|---|---|
| `skills/` | All **328** ECC skills, verbatim (`<id>/SKILL.md` + supporting files) |
| `agents/` | All **72** ECC agents, verbatim (original Claude-style frontmatter) |

## Updating

Re-clone ECC, then re-run `node .opencode/tools/import-ecc.mjs <clone-path>`
— it refreshes the archive, all active skills, and all converted agents
(Claude-style frontmatter `tools:`/`model:` → V2 `mode: subagent` + `permissions:`).

## Not imported (deliberately)

- **ECC plugin/hooks** (`.opencode/plugins/ecc-hooks.ts` upstream): has
  file-edit side effects; not enabled. Revisit only after reviewing it.
- **ECC agent `architect`**: imported as **`ecc-architect`** — the name
  collides with the user's global custom `architect` agent
  (`~/.config/opencode/opencode.json`), which stays untouched. Architecture
  roles: global `architect` + `ecc-architect` + `code-architect`.
- **ECC MCP configs / rules**: Nasven keeps its own config; the short
  `.opencode/instructions/ecc-roles.md` covers role routing.
