---
state_id: 2026-11-24-1935-harness-h1b-tool-gaps
created: 2026-11-24T19:35+02:00
trigger: pause-point
task: PostHog setup with the owner's decisions N3 A, X1 A, X2 A built; L-012 A built; product events and dashboards being designed and built by workflow wf_b02e5819-f42; guard decisions Q3 to Q7 still being built by workflow wf_cf99b812-1c2
agent: Claude Code, Claude Opus 5.5, via T3 Code
branch: main
head: 14c9728
working_tree: the PostHog change (src/utils/analytics.ts, analyticsClient.ts, src/pages/analytics.js.ts, components, tests, docs/agent/posthog.md, openspec/changes/posthog-setup/), the state hook change (scripts/hooks/state-snapshot.mjs and its test, docs/lessons.md L-012, CLAUDE.md, docs/state/README.md, openspec/changes/harness-h1b/ section 8), the guard workflow's edits under scripts/hooks/ and its worker state files, earlier snapshots
supersedes: 2026-11-24-1834-harness-h1b-tool-gaps
---

# State: decisions built, events and dashboards in progress (2026-11-24 19:35)

## 1. Resume here

**Status.**

- Workflow `wf_e8595653-e7f` finished (verified from its result): X1 A (`capture_exceptions` object: unhandled errors and rejections on, console errors off), X2 A (`disable_session_recording: true`, `disable_surveys: true`), N3 A (memory, recorded as decided), each tests first, reviewed, fixed, re-checked; unit 20 of 20, typecheck clean, build, comparison 0 residual pages, `pnpm test:e2e` 120 passed 1 skipped, `openspec validate posthog-setup --strict` valid. L-012 A: the state hook's warning and its session-start request give the clock's time and the file name; 14 of 14 hook tests; I then strengthened one check myself (`state-snapshot.test.ts`, the covering-message case now also rejects "The clock said" and "read the clock"), 14 of 14 again at 19:32.
- Open from that workflow: posthog-setup task 6.6 (AGENTS.md line 2: drop ", until decision N3 lands,"), waiting for the guard workflow, whose Q7 worker owns one sentence of AGENTS.md; tasks 5.4 and harness-h1b 8.6 (`pnpm verify`) wait for the guard workflow too.
- Workflow `wf_b02e5819-f42` (task `wtqqad74u`) started 19:33: discover (inventory and analytics questions), design, critique, final design, build tests first, two reviews, fix, recheck, then a dashboard spec with every query validated through the read-only MCP. Scratch in `tmp/work/events/`. It owns the analytics files, tests, `docs/agent/posthog.md` and `openspec/changes/posthog-setup/`.
- Workflow `wf_cf99b812-1c2` (task `wtuei6xyh`): at "fix Q7" at 19:30; Q6, Q3, Q4 follow.
- Decision page `tmp/decisions/dashboards-x3.html` (D1 who builds the dashboards: A a write window for Claude Code, B PostHog AI, C by hand; X3 pin dead clicks, product tours, conversations and extension exceptions off in code: A yes, B project decides). Being shown now.

**Next.** Show the page; when `wtqqad74u` ends, read its result with a node script (not the whole output), check the build's receipts, and give the owner the final PostHog texts (`tmp/decisions/posthog-texts.md`, memory to be updated with the new events). When the guard workflow ends: collect Q3 to Q7, edit AGENTS.md line 2, run `pnpm verify:fix` then `pnpm verify`, tick 5.4, 6.x, 7.x, 8.6 and harness-h1b 7.x where verified, fill the guard section of `tmp/decisions/posthog-guards.html`. Then D1 and X3 per the owner's answers, then the final report with a commitlint-checked message and the `/simplify` reminder (base `e52747e`).

```text
Read docs/state/2026-11-24-1935-harness-h1b-tool-gaps.md in the digital-resources repository, then AGENTS.md and the tasks of openspec/changes/posthog-setup and openspec/changes/harness-h1b. You are the controller. Collect the results of workflows wf_b02e5819-f42 (product events and dashboards) and wf_cf99b812-1c2 (guard decisions) from their journals, re-run the checks you rely on and pnpm verify yourself, edit AGENTS.md line 2 for N3 A, tick only verified tasks, act on the owner's answers to tmp/decisions/dashboards-x3.html, and write the final report. Limits: no git writes, no deletes or moves without the owner's consent, no env files, no deploys, PostHog read-only unless the owner opens the D1 A write window, never close or comment on PR 396, no silenced checks, hand-written expected values.
```

## 2. Original request

The owner, 2026-11-24: clean `tmp/` and delete `tmp/.env.probe`; "i added these rules, will they work?"; set up PostHog on a new EU project and wire the important events; Q3 to Q9 all A. Then PR 396 compared ("i prefer merging your changes to PostHog's"). Then, with screenshots of PostHog's settings: "what should i write here? ... suggest all texts please" and "N3 = A - tell me what to change to make it so, X1 = A, X2 = A, L-012 = A". Then "implement N3 A yourself" (not possible: the MCP connection is read-only; the owner switched cookieless off at 19:27). Then: "implement all the relevant product analytics events in the code and build some custom dashboards to track all the relevant analytics you suggest should be tracked at this point; i turned autocapture and dead clicks and console logs capture off". Standing limits: no git writes, no deletes or moves without consent, never read env files, no deploys, label every claim, the last message is the full report, never edit `.codex/config.toml`, `.gemini/settings.json`, `.cursor/mcp.json`, never print the PostHog MCP key variable, decision pages are local HTML.

## 3. Decisions made

- 2026-11-24, owner: N3 A (memory storage), X1 A (exception capture on with the scrub), X2 A (replay and surveys pinned off), L-012 A (state hook prints the time); the request for all relevant events and custom dashboards (approval for new analytics calls within the privacy design).
- 2026-11-24, owner in PostHog (verified through MCP at 19:27 and 19:30): cookieless off, IP addresses discarded, authorized URLs resurse.dev and www.resurse.dev, autocapture opted out, dead clicks off, console log capture off (replay and Logs). Session replay still on in the project (pinned off in code); exception autocapture, heatmaps, web vitals, performance on.
- 2026-11-24, agent: the permission rules answer (verified from code.claude.com/docs/en/permissions.md and a live read of `.env.example`): the `!` carve-out works; `**/` covers only the session's folder; suggest Edit rules for `.dev.vars*`.

## 4. Open decisions

D1 and X3 on `tmp/decisions/dashboards-x3.html`. Guard items to be added to `tmp/decisions/posthog-guards.html` when that workflow ends.

## 5. Plan

Section 1, "Next".

## 6. Facts established

- Verified (workflow `wf_e8595653-e7f`, posthog-js 1.454.2 source, notes in `tmp/work/x1x2/source-notes.md`): the three options win over the project; dead clicks run with autocapture off and carry element text and full link addresses; the Logs product's console capture is stopped only by `disable_external_dependency_loading` (the owner switched it off in the project); product tours, the conversations widget and extension exceptions also follow the project (X3).
- Verified (MCP, 19:30): the settings in section 3.
- Verified (claude-code-guide agent, official docs): Claude Code settings reload in a running session; `!` deny rules carve out of earlier relative rules in the same file.

## 7. Subagent and external research results

- `wf_e8595653-e7f`: result in the task output file `w2ph6bryk.output` of this session; logs in `tmp/work/x1x2/` and `tmp/work/l012/`.
- `tmp/decisions/posthog-texts.md`: corrected by the texts checker (memory 4,509 characters; project instructions tightened on pull requests); to be updated after the events workflow.

## 8. Owner context and preferences

Options side by side, A recommended, as a local HTML page; the owner commits; commit messages without double quotes, backticks or AI attribution, checked by commitlint; `pnpm verify:fix` then `pnpm verify` before a message.

## 9. Pending owner actions

- `Remove-Item G:\_Projects\digital-resources\tmp\.env.probe`.
- Answer D1 and X3; paste the final PostHog texts after the report.
- Optional: session replay off in the project to match the code.
- Close PR 396 unmerged and delete its branch; remove the `PUBLIC_POSTHOG_` variables; check the PR's Cloudflare Pages preview.
- Deploy; after Q3, trust the Codex hooks again and run the live probes.

## 10. Caveats and unverified claims

- `pnpm verify` not run since the PostHog fixes (the guard workflow's files are mid-change).
- The browser checks of the new options were not run before the code.
- No live Claude Code check yet of the new state-hook text (this snapshot's own hook message is the first live sign: it gave 19:35 and the name pattern).

## 11. Suggested skills for the next session

`openspec-verify-change` for `posthog-setup` and `harness-h1b`; `simplify` (the owner runs it).

## 12. Files written or changed in this session

Since the 1834 snapshot: `src/utils/analytics.ts`, `test/analytics.test.ts`, `e2e/analytics.spec.ts`, `docs/agent/posthog.md`, `openspec/changes/posthog-setup/` (proposal, design, spec, tasks), `scripts/hooks/state-snapshot.mjs`, `scripts/hooks/state-snapshot.test.ts`, `docs/lessons.md`, `CLAUDE.md`, `docs/state/README.md`, `openspec/changes/harness-h1b/proposal.md` and `tasks.md`, this file. Scratch: `tmp/decisions/posthog-texts.md`, `n3-write.html`, `dashboards-x3.html`, `tmp/work/x1x2/`, `tmp/work/l012/`, `tmp/work/events/`.
