---
state_id: 2026-11-24-1733-harness-h1b-tool-gaps
created: 2026-11-24T17:33+02:00
trigger: pause-point
task: PostHog change finished and checked; owner decisions Q3 to Q7 (harness-h1b section 7) being built by workflow wf_cf99b812-1c2
agent: Claude Code, Claude Opus 5.5, via T3 Code
branch: main
head: 215e86e
working_tree: 25 changed or new paths before the workflow (PostHog change, documents, state files); the workflow adds guard files under scripts/hooks/, the three matcher files, .claude/settings.json, AGENTS.md (one sentence) and docs/agent/guardrails.md
supersedes: 2026-11-24-1735-posthog-setup
---

# State: PostHog done; Q3 to Q7 guard work running (2026-11-24 17:33)

## 1. Resume here

**Status.** The PostHog change `posthog-setup` is finished: every task in `openspec/changes/posthog-setup/tasks.md` is ticked with its receipt (verified this run). Workflow `wf_cf99b812-1c2` (script under the session's workflow folder, outside the repository; its results land in `tmp/work/guard-impl/q5`, `q7`, `q6`, `q3`, `q4`) builds the owner's decisions in that order, each with tests first, two adversarial reviews (bypass, honest use), a fix round and a re-check. Correction to the previous snapshot: `2026-11-24-1735-posthog-setup.md` was written at 17:19 (file time), not 17:35 (lesson L-012).

**Next.** When the workflow reports: read each `tmp/work/guard-impl/<q>/report.md`, `review-*/report.md`, `fix/report.md`, `recheck/report.md`; re-run `pnpm verify` and `pnpm exec vitest run scripts/hooks --reporter=dot` yourself; add index rows for the workers' state files; tick harness-h1b tasks 7.1 to 7.5 only for what is verified; update `docs/agent/guardrails.md` if needed (7.6); then build one decision page `tmp/decisions/posthog-guards.html` (design of `tmp/decisions/tool-gaps.html`) with section 4's open decisions and section 9's steps, show it with `html_preview` then `html_render`; then the final report with a commit message checked by `pnpm exec commitlint --edit` and the `/simplify` reminder.

```text
Read docs/state/2026-11-24-1733-harness-h1b-tool-gaps.md in the digital-resources repository, then AGENTS.md, openspec/changes/harness-h1b/tasks.md section 7 and openspec/changes/posthog-setup/. You are the controller. If workflow wf_cf99b812-1c2 has finished, collect its results from tmp/work/guard-impl/ (one folder per decision), re-run pnpm verify and the hook tests yourself, tick only verified tasks, then build the decision page named in section 1 and write the final report. If it has not finished and cannot be resumed, run the remaining decisions one at a time with the same brief shape (tests first, two reviews, a fix round). Limits: no git writes, no deletes or moves without the owner's consent, no env files, no deploys, no request to PostHog, no silenced checks, hand-written expected values; edit with the Edit and Write tools, not shell here-documents. The Q4 search-filter rule, Q3 S1, S2, S4, Q6 evaluate_script and preview_evaluate, and decision N3 wait for the owner.
```

## 2. Original request

The owner, 2026-11-24, after the previous compaction (close to word for word): delete `tmp/.env.probe` and clean up the rest of `tmp/` as the agent sees fit; "i added these rules, will they work?" with a screenshot of the permissions in their user-level Claude Code settings (deny rules for env files, `.dev.vars*`, SSH keys and four credential files; allow rules for `.env.example`); "set up posthog for me and wire up the important events we could capture - but before i can give you mcp access, you need to set up the posthog script itself" with a screenshot of the new PostHog project (EU Cloud, no events yet, the project token); "then i will follow `docs/agent/posthog.md` steps"; "Q3-Q9 = all A" (decisions on `tmp/decisions/tool-gaps.html`).

Standing limits: no git writes; no deletes or moves without consent (the grant covers `tmp/` only); never read env files; no deploys or publishing; label every claim; the last message is the full report; never edit `.codex/config.toml`, `.gemini/settings.json` or `.cursor/mcp.json`; never print the PostHog MCP key variable's value; ask through one local HTML page when blocked.

## 3. Decisions made

- 2026-11-24, owner: Q3 A to Q7 A (guard changes, harness-h1b proposal bullet "Added 2026-11-24"); Q8 A (PostHog scope in the change `posthog-setup`); Q9 A (silenced checks go to Phase 6, L-011).
- 2026-11-24, agent, under N3 pending: PostHog uses `persistence: 'memory'` as the interim (nothing kept in the browser), as the `posthog-setup` design records.
- 2026-11-24, agent: PostHog's snippet is served as `/analytics.js` (an Astro endpoint) instead of inline, because `astro check` type-checks `is:inline` scripts with `define:vars` (30 errors in vendor code) and lint bans `set:html`. Recorded in `openspec/changes/posthog-setup/design.md`.
- 2026-11-24, agent: `data-resource-type` sits on a list's links, not its items, because axe names a known finding by data attributes and the accessibility tests compare those names.
- 2026-11-24, agent: Q4's search-filter rule is held for the owner. The skeptic of its design found it denies honest calls well beyond the "search filtered by `*`" the owner approved (`src/**`, `**/*`, `*.*`, Grok's `glob: '*'`, `rg --files`). The rest of Q4 (path tidying, the string cap) is being built.

## 4. Open decisions

- **N3 (PostHog storage):** A keep memory persistence (built), B cookieless mode (needs a PostHog project setting), C the default cookie with a consent banner, D remove PostHog. Recommendation A.
- **Q4 filter rule:** build it as approved, a narrower form, or leave it; facts come from the Q4 worker's `owner_questions`.
- **Q3 held items:** S1 (line-editor keys), S2 (history recall; closing it blocks arrow-key menus), S4 (pagers and editors), the `Set-Alias g git` bypass.
- **Q6 held items:** chrome-devtools `evaluate_script` and T3 `preview_evaluate`; glob deny rules for any Playwright server.
- **Q5 held item:** Grok's `toolInputTruncated` flag.
- **Q7 held items:** whatever of F4 (xargs) and F6 (`gh.exe.`) the worker could not close in one shared change.
- **L-012 check:** let the state hook print the clock's time and the file name it implies (a hook change).

## 5. Plan

1. Wait for `wf_cf99b812-1c2`; verify its work myself.
2. Tick harness-h1b 7.1 to 7.5 for what holds; 7.6 needs the owner's live probes.
3. Decision page; final report; commit message; `/simplify` reminder (base `e52747e` unless `docs/change-log.md` names a later one).

## 6. Facts established

- Verified (this run, at `215e86e` + 25 paths): `pnpm verify` exit 0 (ESLint 0 problems, `astro check` 123 files 0/0/0, 1202 unit tests passed and 1 skipped, harness mirrors in sync, Prettier clean); `pnpm build` exit 0 with no warning line; `pnpm test:e2e` 120 passed, 1 skipped (the narrow-only menu test on desktop); `openspec validate posthog-setup --strict` valid.
- Verified: the build comparison (`tmp/work/compare-posthog.mjs`, log `tmp/work/compare-posthog-3.log`) leaves 0 pages different once scripts and the two new attributes are taken out; 56 of 56 pages load `/analytics.js` once; no page carries a PostHog key; `analytics.js` holds the new key once and never the old one; the old key appears only in the client bundle that removes its data; the one renamed icon has the same bytes (`cmp`).
- Verified: no style rule selects `data-resource-type` or `data-help-links`; the sitemap does not list `/analytics.js`; `vercel.json` allows it through `script-src 'self'`.
- Not run: the screenshot comparison, which runs only in CI (`playwright.config.ts`, `E2E_SHOTS`).
- Verified: the MCP server `posthog-digital-resources` currently rejects its token (HTTP 401); expected until the owner follows `docs/agent/posthog.md`.
- Historical (2026-11-24, reviewer of the docs page `code.claude.com/docs/en/permissions` plus live probes): in Claude Code a deny rule beats every allow rule; a deny pattern starting with `!` placed after the rules it carves, in the same list, reopens a path. So the owner's `.env.example` allow rules do nothing; the fix is `Read(!.env.example)` right after `Read(**/.env.*)` and `Edit(!.env.example)` after `Edit(**/.env.*)`. `**/` patterns cover only the working directories; `.dev.vars*` also catches `.dev.vars.example`.

## 7. Subagent and external research results

- Workflow `wf_893d3672-06d` (earlier today): PostHog docs and source research, the site's event inventory, the five guard designs with a skeptic each, and the Claude permissions research. Reports in `tmp/work/wf3/`.
- Workflow `wf_cf99b812-1c2` (running): results will be in `tmp/work/guard-impl/<q>/`.

## 8. Owner context and preferences

- Options side by side, recommended first as A; decision pages are local HTML shown in T3, never published.
- The owner commits; suggested messages carry no double quotes, no backticks, no AI attribution, and pass commitlint.
- Run `pnpm verify:fix` then `pnpm verify` before suggesting a commit message; name every warning.

## 9. Pending owner actions

- `Remove-Item G:\_Projects\digital-resources\tmp\.env.probe` (the guard blocks the agent from deleting a file with an env name).
- Add `Read(!.env.example)` and `Edit(!.env.example)` to the deny list of the user-level Claude Code settings, each right after its env rule.
- Remove AVG's exception for the old `init.json` (its folder is gone).
- Deploy, then in PostHog: check "IP data capture configuration", add a test-account filter; then the steps of `docs/agent/posthog.md`, checking the key with `Select-String -Path src\utils\analytics.ts -SimpleMatch (Get-Clipboard)`.
- After the Q3 change: trust the Codex hooks again. Live probes for Antigravity, Codex and Grok (harness-h1b 7.6).
- Earlier, still open: N1, N2, N4, D6 and walkthroughs g and h on `tmp/decisions/phase-5b.html`; PR 394.

## 10. Caveats and unverified claims

- The workflow's state files are named `2026-11-24-HHMM-guard-<q>.md`; `docs/state/README.md` asks workers for `YYYY-MM-DD-<worker-slug>.md` without a time. The controller's brief was wrong; renaming needs the owner.
- Unverified: why the icon's file name changed (likely Vite naming a shared asset after one of its identical sources).
- `tmp/work/guard-impl/` and `tmp/work/wf3/` are scratch; nothing there is proof until the controller re-runs the checks.

## 11. Suggested skills for the next session

`openspec-verify-change` for `posthog-setup` before archiving; `simplify` (the owner runs it).

## 12. Files written or changed in this session

Since the previous compaction: `src/pages/analytics.js.ts` (new), `src/components/PostHog.astro`, `src/components/ResourceList.astro`, `src/utils/analyticsClient.ts`, `openspec/changes/posthog-setup/` (design, proposal, spec, tasks), `docs/agent/posthog.md`, `docs/lessons.md` (L-012), `docs/state/README.md` (index row notes), this file; scratch `tmp/work/compare-posthog.mjs` and logs. Earlier in the session: `AGENTS.md` line 2, `src/utils/analytics.ts`, `test/analytics.test.ts`, `e2e/analytics.spec.ts`, `e2e/site.ts`, `src/components/Analytics.astro`, `Header.astro`, `ResourceFilter.astro`, `HelpfulLinks.astro`, `src/pages/r/[slug].astro`, the harness-h1b and phase-5b-owner-answers OpenSpec files, the three earlier state files.
