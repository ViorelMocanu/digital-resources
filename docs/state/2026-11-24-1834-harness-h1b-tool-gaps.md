---
state_id: 2026-11-24-1834-harness-h1b-tool-gaps
created: 2026-11-24T18:34+02:00
trigger: pause-point
task: PostHog change with the fixes from PR 396 done and checked; owner decisions Q3 to Q7 being built by workflow wf_cf99b812-1c2 (resumed after a T3 restart)
agent: Claude Code, Claude Opus 5.5, via T3 Code
branch: main
head: 215e86e
working_tree: the PostHog change and documents, the PR 396 fixes (src/utils/analytics.ts, src/pages/analytics.js.ts, test/analytics.test.ts, e2e/analytics.spec.ts, openspec/changes/posthog-setup/, docs/agent/posthog.md), the guard workflow's edits under scripts/hooks/ and its state file docs/state/2026-11-24-1733-guard-q5.md; tmp/decisions/posthog-guards.html shown to the owner
supersedes: 2026-11-24-1808-harness-h1b-tool-gaps
---

# State: PR 396 fixes done; decision page shown; guard workflow resumed (2026-11-24 18:34)

## 1. Resume here

**Status.** The `posthog-setup` change is complete through task 5.3 (verified this session): autocapture off, exception capture pinned off, and a `before_send` step (`maskSearchWords`, self-contained, copied into `/analytics.js` by `posthogScript`'s fourth parameter) that masks `s` and `inner-s` in every string of an event. Receipts: unit 6 failed then 19 of 19; `pnpm typecheck` 0/0/0; ESLint clean; build exit 0, no warning; built script passes `node --check`; comparison 0 residual pages; `pnpm test:e2e` 120 passed, 1 skipped (desktop menu test), including the production-host test calling the real `before_send`; `openspec validate posthog-setup --strict` valid. Task 5.4 waits for `pnpm verify`, which runs the hook tests that the guard workflow is editing. The decision page `tmp/decisions/posthog-guards.html` was shown (`html_render`) with N3, X1 (exception capture on with the scrub, A), X2 (pin replay and surveys off, A), L-012 (state hook prints the time, A), the owner's steps, and the dashboard mapping. The owner has not answered.

**Guard workflow.** `wf_cf99b812-1c2` was stopped by a T3 server restart during Q5's fix round and resumed at 18:2x (task `wtuei6xyh`); cached: Q5 implement and both reviews. Order Q5, Q7, Q6, Q3, Q4; results in `tmp/work/guard-impl/<q>/` (`report.md`, `review-*/`, `fix/`, `recheck/`), worker state files `docs/state/2026-11-24-HHMM-guard-<q>.md` (named with a time, against the README's worker rule; renaming needs the owner).

**Next.** When the workflow reports: read each question's reports, re-run `pnpm exec vitest run scripts/hooks --reporter=dot`, `pnpm verify:fix` then `pnpm verify` yourself; tick harness-h1b 7.1 to 7.5 only where verified and posthog-setup 5.4; add index rows for the workers' state files; replace the page's "Guard decisions Q3 to Q7" section with the held items (Q4 filter rule with its list of honest searches it would block, Q3 S1, S2, S4, Set-Alias, Q6 evaluate_script and preview_evaluate, Q5 toolInputTruncated, Q7 leftovers, the owner's live probes and re-trusting Codex hooks) and re-render; then the final report with a commitlint-checked message covering everything since `215e86e` and the `/simplify` reminder (base `e52747e`).

```text
Read docs/state/2026-11-24-1834-harness-h1b-tool-gaps.md in the digital-resources repository, then AGENTS.md, openspec/changes/harness-h1b/tasks.md section 7 and openspec/changes/posthog-setup/tasks.md. You are the controller. If workflow wf_cf99b812-1c2 has finished, collect its results from tmp/work/guard-impl/, re-run the hook tests and pnpm verify yourself, tick only verified tasks, add the held guard items to tmp/decisions/posthog-guards.html and show it with html_preview then html_render, then write the final report. If it stopped, resume it with its script and run id. Limits: no git writes, no deletes or moves without the owner's consent, no env files, no deploys, PostHog only read-only through its MCP server, never close or comment on PR 396, no silenced checks, hand-written expected values; edit with the Edit and Write tools. Exception capture stays off until the owner says yes.
```

## 2. Original request

The owner, 2026-11-24 (close to word for word): clean `tmp/` and delete `tmp/.env.probe`; "i added these rules, will they work?" (user-level Claude Code permissions); "set up posthog for me and wire up the important events we could capture - but before i can give you mcp access, you need to set up the posthog script itself" with the new project's settings; "then i will follow `docs/agent/posthog.md` steps"; "Q3-Q9 = all A". Later: "it appears that PostHog also created a PR you should look at and get inspired from if we're missing anything in this local change - i prefer merging your changes to PostHog's, but let me know what you think about this" (PR 396). Standing limits: no git writes; no deletes or moves without consent (grant covers `tmp/` only); never read env files; no deploys or publishing; label every claim; the last message is the full report; never edit `.codex/config.toml`, `.gemini/settings.json`, `.cursor/mcp.json`; never print the PostHog MCP key variable; ask through one local HTML page when blocked.

## 3. Decisions made

- 2026-11-24, owner: Q3 A to Q7 A; Q8 A; Q9 A.
- 2026-11-24, agent: `persistence: 'memory'` as the interim until N3; the snippet served as `/analytics.js`; `data-resource-type` on list links; Q4's search-filter rule held for the owner.
- 2026-11-24, agent, after comparing PR 396 (workflow `wf_543e0c32-5bf`): keep the local change; autocapture off; exception capture pinned off; `before_send` scrub; nothing else taken from the PR.

## 4. Open decisions

On `tmp/decisions/posthog-guards.html`: N3 (A memory, B cookieless, C cookie and banner, D remove); X1 exception capture (A on with the scrub, B off, C on with source maps); X2 project settings (A pin replay and surveys off, B project decides, C `disable_external_dependency_loading`); L-012 check (A state hook prints the time, B index test, C rule only). Still to add: the guard workflow's held items.

## 5. Plan

Section 1's "Next".

## 6. Facts established

- Verified (this session): the checks in section 1.
- Verified (workflow `wf_543e0c32-5bf`, source and offline browser experiments): PR 396 keeps PostHog's defaults (365-day cookie, local storage, autocapture, no masking, page views only on full loads), has no host check, adds 8 `@ts-ignore` and 1 `@ts-nocheck`, no tests, nothing for the old project, an unused `posthog-js` dependency (12 packages). Stack frames of inline scripts carry the page address with its query; `$referrer` and log records are not masked by PostHog.
- Verified (PostHog MCP, read-only, 18:2x): the project Resurse.dev has the same key as `POSTHOG_PROJECT_TOKEN`; `ingested_event: false`; `anonymize_ips: false` (IP addresses kept); on: heatmaps, web vitals, performance capture, console logs for recordings; off or unset: exception autocapture, session replay, surveys, cookieless mode, dead clicks; authorized URLs empty; a test-account filter (cohort) exists. The wizard's dashboard "Analytics basics (wizard)" has four insights: a funnel `resource_list_item_opened` then `resource_outbound_opened`, daily `resource_list_item_opened`, daily `resource_outbound_opened` by `resource_type`, daily `site_search_submitted`.

## 7. Subagent and external research results

- `wf_543e0c32-5bf`: as section 6; extract in `tmp/work/pr396/lanes-extract.txt`.
- `wf_cf99b812-1c2`: running (resumed).

## 8. Owner context and preferences

Options side by side, A recommended; decision pages local HTML in T3; the owner commits; messages without double quotes, backticks or AI attribution, checked by commitlint; `pnpm verify:fix` then `pnpm verify` before a message.

## 9. Pending owner actions

- `Remove-Item G:\_Projects\digital-resources\tmp\.env.probe`.
- Claude permission rules: `Read(!.env.example)` after `Read(**/.env.*)`, `Edit(!.env.example)` after `Edit(**/.env.*)`, in the deny list.
- Remove AVG's exception for the old `init.json`.
- Close PR 396 unmerged, delete its branch; remove the `PUBLIC_POSTHOG_` variables wherever the wizard set them; check the PR's Cloudflare Pages preview.
- Deploy; in PostHog: discard IP data, authorized URLs, rebuild the four dashboard insights (mapping on the page), follow `docs/agent/posthog.md`.
- After Q3: trust the Codex hooks again; live probes (harness-h1b 7.6).
- Earlier: N1, N2, N4, D6, walkthroughs g and h on `tmp/decisions/phase-5b.html`; PR 394.

## 10. Caveats and unverified claims

- The new browser check of `before_send` was not run before the code.
- The worker state files' names include a time, against the README.
- `pnpm verify` not run since the PR 396 fixes.

## 11. Suggested skills for the next session

`openspec-verify-change` for `posthog-setup`; `simplify` (the owner runs it).

## 12. Files written or changed in this session

Code: `src/utils/analytics.ts`, `src/utils/analyticsClient.ts`, `src/pages/analytics.js.ts`, `src/components/PostHog.astro`, `Analytics.astro`, `Header.astro`, `ResourceFilter.astro`, `ResourceList.astro`, `HelpfulLinks.astro`, `src/pages/r/[slug].astro`; tests: `test/analytics.test.ts`, `e2e/analytics.spec.ts`, `e2e/site.ts`; docs: `AGENTS.md` line 2, `docs/agent/posthog.md`, `docs/lessons.md` (L-011, L-012), `docs/state/` (snapshots 1710, 1715, 1735, 1733, 1808, this file, README rows); OpenSpec: `posthog-setup/` (new), `harness-h1b` and `phase-5b-owner-answers` proposal and tasks. Scratch: `tmp/work/` (compare script, logs, `pr396/`, `pr396-fix/`, `guard-impl/`), `tmp/decisions/posthog-guards.html`.
