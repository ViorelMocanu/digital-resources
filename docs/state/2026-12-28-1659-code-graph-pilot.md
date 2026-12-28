---
state_id: 2026-12-28-1659-code-graph-pilot
created: 2026-12-28T16:59+02:00
trigger: pause-point
task: Pilot, does the SpannerCG code graph help coding agents in this repository (OpenSpec change code-graph-pilot)
agent: Claude Code, claude-opus-5-6, in T3 Code
branch: impact-questions (a separate worktree, by the owner's request)
head: c573db9
working_tree: the uncommitted change code-graph-pilot and its report; see section 12
supersedes: 2026-12-28-1647-code-graph-pilot
---

# State: code graph pilot measured, verdict no, final checks left (2026-12-28 16:59)

## 1. Resume here

Status: all agent runs are done and scored. The verdict is "do not merge". The report is `docs/agent/code-graph-pilot.md`. Left: `pnpm verify`, `pnpm test:e2e`, the commit message check, and the final message to the coordinating thread.

```text
Read AGENTS.md and docs/state/2026-12-28-1659-code-graph-pilot.md in the pilot's worktree (branch impact-questions).
The pilot is measured and the report is docs/agent/code-graph-pilot.md. Run what section 5 still lists, tick task 3.3
in openspec/changes/code-graph-pilot/tasks.md, and report. No new agent runs. No git writes. The owner decides
whether the integration is dropped (recommended) or merged.
```

## 2. Original request

The owner asked, through a coordinating thread on 2026-12-28, for a pilot of `@google-cloud/spannercg` 0.1.19 in its local mode, in a separate worktree, run without stops to a verdict: three "if I change X" questions with answers established without the tool, three headless runs per question without and with it (at most 24 in all), the graph's own accuracy, the cost here, and which agent tools would get it. The report is a tracked document, separate from the integration. A merge is recommended only for real dependencies that the other runs miss, or for equal accuracy with at least 25% fewer tokens or tool calls. No git writes, and never the package's `connect`, `setup` or `install`.

## 3. Decisions made

- 2026-12-28, owner: a worktree for this pilot; this one dependency and its agent configuration are approved there only.
- 2026-12-28, agent: the server in all five committed agent configs and one line in `AGENTS.md`; `allowBuilds` names `protobufjs`; the start command switches off pnpm's automatic install. The reasons are in the report, section "What it would cost here".
- 2026-12-28, agent: `scripts/hooks/hook-config.test.ts` counts as neutral in question 2, decided before the first run.
- 2026-12-28, agent: three killed runs count in the budget; one extra run per setup for question 2 instead of three; one run stayed unused.

## 4. Open decisions

- What happens to the integration. A (recommended): drop it and keep the report. B: merge it.

## 5. Plan

1. `pnpm verify` and `pnpm test:e2e` on the final tree.
2. commitlint on the message for the case that only the report is kept.
3. The final message to the coordinating thread.

## 6. Facts established

Verified 2026-12-28 in this session:

- 20 finished runs, all complete and correct in both setups. Sum of the means: 986,106 tokens and 30.0 tool calls without, 937,715 and 29.9 with. Six of ten runs with the server called it, once each.
- The graph alone: right for a plain function, the wrong symbol for a function inside a function, nothing for a content field.
- `pnpm build`: 56 pages, all 163 files identical to a build from the original lockfile in a scratch copy.
- `pnpm audit --prod` and `pnpm audit:bulk`: both fail on `parse5` 7.2.0 and 8.1.0 (high, GHSA-wp8c-jm64-5g84, fixed in 8.1.1), which comes from Astro's Markdown packages and is on `main` without this change. CI runs both.
- `pnpm test:unit` at c573db9 with no changes: 5 failures in `scripts/hooks/guard.test.ts` on a busy computer (time limits).
- No SpannerCG process is left, and no connection was open while the server answered.

## 7. Subagent and external research results

None. The headless runs are the measurement; their transcripts and numbers are in `tmp/impact-questions/` (gitignored).

## 8. Owner context and preferences

A clear no is as useful as a yes. The owner commits and decides about merging.

## 9. Pending owner actions

1. Decide section 4.
2. Outside this pilot: `parse5` needs an update or an override before the next push, or CI stops at the audit.

## 10. Caveats and unverified claims

- The server was started only in Claude Code; Cursor, VS Code, Gemini CLI and Codex are unverified.
- The lower run times with the server may come from a less busy computer.
- One `pnpm exec` call at 16:44 ran an install by itself, and its `postinstall` (husky) rewrote the shared git config with the value it already held.

## 11. Suggested skills for the next session

None.

## 12. Files written or changed in this session

- The integration: `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.gitignore`, `.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json`, `.gemini/settings.json`, `.codex/config.toml`, `AGENTS.md`, `docs/agent/code-graph.md`, `openspec/changes/code-graph-pilot/`.
- To keep either way: `docs/agent/code-graph-pilot.md`, the two state files of this task and their rows in `docs/state/README.md`.
