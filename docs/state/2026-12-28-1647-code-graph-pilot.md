---
state_id: 2026-12-28-1647-code-graph-pilot
created: 2026-12-28T16:47+02:00
trigger: pause-point
task: Pilot, does the SpannerCG code graph help coding agents in this repository (OpenSpec change code-graph-pilot)
agent: Claude Code, claude-opus-5-6, in T3 Code
branch: impact-questions (a separate worktree, by the owner's request)
head: c573db9
working_tree: the uncommitted change code-graph-pilot; see section 12
supersedes: none
---

# State: code graph pilot, integration built, second half of the measurement next (2026-12-28 16:47)

## 1. Resume here

Status: the questions, answers, scoring and decision rule are frozen and hashed in `tmp/impact-questions/` (gitignored). The runs without the tool are finished. The integration is in the tree. The runs with the tool have not started.

Next action: the first run with the tool, a look at its init event, then the rest, three at a time. Then the scores, the report, the checks.

```text
Read AGENTS.md and docs/state/2026-12-28-1647-code-graph-pilot.md, then tmp/impact-questions/protocol.md and
tmp/impact-questions/deviations.md, in the pilot's worktree (branch impact-questions, not the main checkout).
Continue the pilot: MCPCFG=tmp/impact-questions/mcp-b.json node tmp/impact-questions/run.mjs b 1 T1:1, check the init
event, then b 3 T2:1 T3:1 T1:2 T2:2 T3:2 T1:3 T2:3 T3:3 T2:4. At most 24 headless runs in all; 13 are used.
Do not change the frozen files. No git writes. Leave everything uncommitted; the owner decides about merging.
```

## 2. Original request

The owner asked, through a coordinating thread on 2026-12-28, for a pilot of `@google-cloud/spannercg` 0.1.19 in its local mode, in a separate worktree, run without stops to a verdict:

- three realistic questions of the type "if I change X, what has to change or be re-checked", with answers established without the tool; at least one through `.astro` templates and one harder than a name search;
- three headless runs per question without the tool, then the integration as it would be merged, then the same runs with it; at most 24 runs, `claude-opus-5-6`, analysis only, no outside service;
- the graph's own accuracy from the command line; the cost of running it here; which agent tools would get it;
- a report as a tracked document, separate from the integration; numbers in the scratch folder;
- a merge is recommended only for real dependencies that the runs without it miss, without wrong ones, or for the same accuracy with at least 25% fewer tokens or tool calls;
- never the package's `connect`, `setup` or `install`; no git writes; an earlier pilot in another project may be mentioned only in those words.

## 3. Decisions made

- 2026-12-28, owner: the pilot runs in a worktree, although `AGENTS.md` says every thread works in the main checkout; adding this one dependency and its agent configuration is approved for this worktree only.
- 2026-12-28, agent: the server goes into all five committed agent configs, as the existing server does, and one line into `AGENTS.md`, because the note is for every vendor.
- 2026-12-28, agent: `allowBuilds` gets `protobufjs: false`. Reproduced in a throwaway project: `ERR_PNPM_IGNORED_BUILDS` without the entry, exit 0 with it.
- 2026-12-28, agent: the configs start the server with `--config.verify-deps-before-run=false`. Without it, `pnpm exec` runs an install when `node_modules` looks outdated and prints into the server's output stream (reproduced).
- 2026-12-28, agent: three runs without the tool were killed when the controlling session was cut off. They count in the budget; `deviations.md` says how the remaining runs are used. Written before the results were read.

## 4. Open decisions

- A (recommended until the numbers say otherwise): wait for the report. The owner then decides whether anything is merged.

## 5. Plan

1. Runs with the tool, then `node tmp/impact-questions/score.mjs`.
2. Search all transcripts for the answers and the scratch folder.
3. The report as a tracked document in `docs/agent/`, `results.json` in the scratch folder.
4. `pnpm verify`, `pnpm build` with a page comparison, `pnpm test:e2e`, both audits, `openspec validate`, commitlint for the message.
5. No SpannerCG process left running. The final message goes to the coordinating thread.

## 6. Facts established

Verified 2026-12-28, at c573db9 with the tree of section 12 unless named otherwise:

- At c573db9 with no changes: `pnpm build` 56 pages. `pnpm test:unit` 5 failed, 1,921 passed, 1 skipped; all five in `scripts/hooks/guard.test.ts`, four of them 5-second limits and one a minute that passed, on a busy machine.
- `pnpm audit` at c573db9: 1 high (`parse5`, under `@astrojs/markdown-remark`), there before this change. With the change: 7 (1 high, 5 moderate, 1 low); the six new ones are under the new package.
- The dependency adds 140 packages; `node_modules` grows from 485 to 694 MB. The release is 12 days old, so the seven-day rule allows it.
- The index: 156 files, all tracked by git, 9 MB, about 17 seconds.
- Side effect: one `pnpm exec` call ran an install by itself at 16:44, and its `postinstall` (husky) rewrote the shared git config with the value it already held.

## 7. Subagent and external research results

None. The headless runs are the measurement, not workers.

## 8. Owner context and preferences

A clear no is as useful as a yes. The owner commits, and decides about merging.

## 9. Pending owner actions

None before the report.

## 10. Caveats and unverified claims

- The answers and the scores are left out of this file on purpose, because the remaining runs can read this folder.
- Unverified: the server in Cursor, VS Code, Gemini CLI and Codex. Only the start of the server and its first answers were checked.

## 11. Suggested skills for the next session

None.

## 12. Files written or changed in this session

Changed: `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.gitignore`, `.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json`, `.gemini/settings.json`, `.codex/config.toml`, `AGENTS.md`, `docs/state/README.md` (index row). New: `docs/agent/code-graph.md`, `openspec/changes/code-graph-pilot/`, this file.
