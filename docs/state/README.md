# State snapshots

A state snapshot is a file that lets any agent, model, session or vendor continue a task without the conversation that produced it. T3 Code compacts a session somewhere above 400,000 tokens, sessions end, and workers finish: what is not written here by then is gone.

This folder is the trail of how the project got where it is. Files in it are added, never rewritten.

## When to write one

Write a new snapshot, in this folder, every time one of these happens:

1. **Manual compaction.** Before it. Not needed if nothing happened since this session's newest snapshot.
2. **Automatic compaction.** In the first turn after it, if no snapshot covered the session. Use `trigger: auto-compact` and say in section 10 that detail may have been lost.
3. **Handoff.** The owner asks for a handoff, a handover or a resume note.
4. **Context-pressure warning.** The hook warns 90,000 tokens before the compaction point (at 350,000 until it has measured a compaction here) and again every 40,000. Write the snapshot before any other tool call, with `trigger: pause-point`, then carry on.
5. **Major work finished.** Before handing back a turn that changed many files or used workers.
6. **A usage limit is close.** Finish the smallest safe step, start nothing new, and write a `pause-point` snapshot that marks each changed path "implemented, unverified" or "verified" and gives the exact next command.

A snapshot at each natural pause of a long session is recommended. Frequent snapshots are the only real protection against what a compaction drops.

## Names

`docs/state/YYYY-MM-DD-HHMM-<task-slug>.md`, in the owner's local time, taken from the system clock. The state hook's context-pressure warning gives that time and the name it implies; after a compaction, read the clock before naming the file.

- Reuse one slug for every snapshot of the same task; an OpenSpec change name is a good slug.
- Several files a day are normal.
- **Worker progress files** are the one exception. A delegated worker keeps a single file, `YYYY-MM-DD-<worker-slug>.md` with no time, writes it at the start, updates it in place while it runs, and leaves it as it is once it has reported.

## Rules

- **Append-only.** Never edit or delete an older snapshot. A correction is a new file that names the old one in `supersedes:`. Fixing a broken link is the only permitted edit.
- **Self-contained.** A snapshot never says "see the previous file" for something the next agent needs. Copy in what lives outside the repository or only in the chat: plan files, memory notes, decisions, workers' reports, research results. Link to files in the repository instead of copying them.
- **All twelve sections, in order.** A section with nothing to say holds "None", so the reader knows nothing was left out.
- **Decisions carry their origin:** the date, who decided (the owner, or an agent with the owner's approval), the options, and why.
- **Every fact is labelled** verified (and how), historical (date and source) or unverified.
- **Check receipts name what they ran against:** the command, the result, the commit and the tree state. Example: `pnpm verify: pass, at f7f92d8 + 12 changed files`.
- **This repository is public.** No secrets, tokens or `.env` values. No personal details about the owner or anyone else, even if they came up in the chat. No access links, local network addresses or pairing codes. No names or paths from other repositories. When in doubt, leave it out and say that something was left out.
- **Update the index** below in the same turn, newest first.
- Format with `pnpm exec prettier --write <file>`.

## Reading state at the start of a session

Open the top row of the index, or the newest row with your task's slug. Read the frontmatter and section 1 first; read the rest only when the task needs it.

## The resume prompt

Section 1 ends with a fenced `text` block that can be pasted as the first message of a new session or thread, for any vendor. It must work with no other context, so it names:

- the snapshot to read (and any file that must be read with it),
- the role the new agent takes and the exact next action,
- the limits that must survive the handoff (no git writes, the scope, what waits for the owner).

## Template

```markdown
---
state_id: YYYY-MM-DD-HHMM-<task-slug>
created: YYYY-MM-DDTHH:MM+TZ
trigger: manual-compact | auto-compact | handoff | pause-point
task: <one line>
agent: <tool, model, harness>
branch: <branch>
head: <short sha>
working_tree: <clean, or the changed files>
supersedes: <previous state_id for this task, or none>
---

# State: <task> (<date and time>)

## 1. Resume here

Status, the exact next action, and the resume prompt in a fenced `text` block.

## 2. Original request

The owner's request, close to word for word, with its constraints.

## 3. Decisions made

Dated, with who decided, the options and the reason.

## 4. Open decisions

What the owner still has to decide, each with the agent's recommendation as option A.

## 5. Plan

The current plan, copied in full if it lives outside the repository.

## 6. Facts established

Repository, environment and external facts, each labelled verified, historical or unverified.

## 7. Subagent and external research results

What each worker, other agent or research session produced: the path, a summary, and how far it was verified.

## 8. Owner context and preferences

Preferences and constraints stated in the conversation that change how the work should be done. Nothing personal.

## 9. Pending owner actions

What only the owner can do: commits, approvals, deletions, accounts.

## 10. Caveats and unverified claims

What could be wrong, what was not checked, and what was left out on purpose.

## 11. Suggested skills for the next session

## 12. Files written or changed in this session
```

## What the hook does

`scripts/hooks/state-snapshot.mjs` (Claude Code only; Codex and Antigravity get only a pointer to the index, from `scripts/hooks/state-pointer.ts`) warns when the context is within 90,000 tokens of the compaction point, saves a private word-for-word capture to `tmp/compact-summaries/` before every compaction, and after a compaction says which snapshot covers the session or asks for one. It never blocks anything and never writes into this folder: a snapshot is always written by an agent, which applies the rules above. The script's opening comment is the full description.

## Index (newest first)

| File | Trigger | What it holds |
| --- | --- | --- |
| [2027-01-02-1015-package-updates.md](2027-01-02-1015-package-updates.md) | pause-point | The package updates of January 2027 are in and checked, uncommitted, except `sass-embedded` 2, which Vite does not accept yet; the audits now fail on two new advisories for `glob`, and the owner decides on the one-line fix |
| [2026-12-31-0540-package-updates.md](2026-12-31-0540-package-updates.md) | pause-point | The owner chose option A for the packages: on 2027-01-02 every update inside the ranges with minimatch, then four new major versions one at a time; the plan is the OpenSpec change `package-updates-january-2027`, and the T3 task of that day follows it |
| [2026-12-30-2227-pnpm-10-leftovers.md](2026-12-30-2227-pnpm-10-leftovers.md) | pause-point | The second security audit and the `$name` form of the override check removed (owner's A), checked, uncommitted; which packages have newer versions, and the decision which of them come after minimatch on 2027-01-02 |
| [2026-12-30-2153-simplify-8.md](2026-12-30-2153-simplify-8.md) | pause-point | The eighth simplify run (base `226b6fa`) applied and checked, uncommitted; the minimatch update is scheduled for 2027-01-02, 10:00; the owner decides whether the second audit and the `$name` form of the override check, both leftovers of pnpm 10, go |
| [2026-12-30-2138-dependabot-403.md](2026-12-30-2138-dependabot-403.md) | manual-compact | The 19 updates are committed as `5d556d1`, not pushed; the owner chose to wait with minimatch: the update is to be scheduled for 2027-01-02, then the eighth `/simplify` run with base `226b6fa` |
| [2026-12-30-0521-dependabot-403.md](2026-12-30-0521-dependabot-403.md) | pause-point | The 19 updates of Dependabot's pull request 403 made on `main`, two overrides gone, the pages pixel-identical, uncommitted; a new minimatch advisory fails the CI audits until its fix passes the seven-day wait (2027-01-02) or the owner makes an exception |
| [2026-12-30-0336-parse5-advisory.md](2026-12-30-0336-parse5-advisory.md) | manual-compact | The parse5 fix is pushed and CI is green on `46e1ad3`; why Dependabot's pull request 403 fails (two overrides no longer needed); `/simplify` is due from `226b6fa`; the Vercel corepack variable is not confirmed as removed |
| [2026-12-28-1806-audit-clean-up.md](2026-12-28-1806-audit-clean-up.md) | manual-compact | The clean-up is committed as `96bc0df`; the parse5 advisory closed by an update inside the allowed ranges (no override), both audits clean, the built pages compared; the unit and browser tests, the format check and the report remain |
| [2026-12-28-1659-code-graph-pilot.md](2026-12-28-1659-code-graph-pilot.md) | pause-point | Code graph pilot measured, verdict no: every run correct with and without it, no real saving; the report is `docs/agent/code-graph-pilot.md`; the owner decides about the integration; `parse5` fails the CI audits on `main` |
| [2026-12-28-1647-code-graph-pilot.md](2026-12-28-1647-code-graph-pilot.md) | pause-point | Pilot of a local code graph for agents (SpannerCG, change code-graph-pilot) in its own worktree: questions frozen, runs without the tool done, integration built; the runs with it, the report and the checks remain |
| [2026-12-28-1625-audit-clean-up.md](2026-12-28-1625-audit-clean-up.md) | pause-point | Change audit-clean-up: edits made, build and screenshots compared (only the book page differs), every failed test passed in a rerun; one complete run of verify and the browser tests left, then the report; waits for /simplify and the owner's commit |
| [2026-12-28-1557-audit-clean-up.md](2026-12-28-1557-audit-clean-up.md) | pause-point | Change audit-clean-up: all edits made (done button, section picture code, language switch, comments mock-up, Cursor guard entry; ResponsiveImage kept, in use again) and the build compared; screenshots, hook tests with a longer limit and browser tests still to finish |
| [2026-12-16-1317-security-roundup.md](2026-12-16-1317-security-roundup.md) | handoff | Change runtime-node26-pnpm11 done on the agent side: Node 26, pnpm 11.29.1 (allowBuilds, catalog, shamefullyHoist), scan deleted; all checks pass; owner removes the Vercel corepack variable, pushes and reads the production log |
| [2026-12-16-1307-security-roundup.md](2026-12-16-1307-security-roundup.md) | pause-point | Change runtime-node26-pnpm11: Pentest workflow deleted, Node 26 done and checked; pnpm 11.29.1 applied (catalog, shamefullyHoist, vercel.json install command) but not yet checked; install scripts under pnpm 11 next |
| [2026-12-16-1240-security-roundup.md](2026-12-16-1240-security-roundup.md) | pause-point | Owner did the push, F9, F8 and the PR clean-up; Snyk PRs off (owner); waiting on three decisions: delete the Pentest-Tools workflow, Node 26, pnpm 11 or 12; alerts 177 and 183 are a stale GitHub index |
| [2026-12-16-1156-security-roundup.md](2026-12-16-1156-security-roundup.md) | pause-point | December security round-up done and pushed (pnpm 10.34.10, tar removed, audit clean, CI green, alerts 34 to 2); seventh simplify run committed, not pushed; owner actions and decisions D1 to D5 open |
| [2026-11-24-2339-harness-h1b-tool-gaps.md](2026-11-24-2339-harness-h1b-tool-gaps.md) | pause-point | All three workflows done: decisions N3 A, X1 A, X2 A and L-012 A; product events and a 5-dashboard spec; guard Q3 to Q7 (Q7 re-check leaves one vercel case open); integration, `pnpm verify` and the report remain |
| [2026-11-24-2226-guard-q4.md](2026-11-24-2226-guard-q4.md) | pause-point | Worker file, guard workflow: Q4 A built tests first without the held search-filter rule (path spellings tidied before the env check, a file-tool call over 1,000 strings denied); two reviews, a fix round; seven questions held for the owner |
| [2026-11-24-2047-guard-q3.md](2026-11-24-2047-guard-q3.md) | pause-point | Worker file, guard workflow: Q3 A built tests first (text typed through `manage_task` and `write_stdin` judged as shell text); two reviews, a fix round; S1, S2, S4, S8 and other items held; the Codex hooks need trusting again |
| [2026-11-24-2003-guard-q6.md](2026-11-24-2003-guard-q6.md) | pause-point | Worker file, guard workflow: Q6 A built tests first (`run_workflow`, MCP and resource names reach the guard; Playwright's two code tools denied in Antigravity and Claude Code); a fix round; six questions held; the Antigravity probe waits |
| [2026-11-24-1935-harness-h1b-tool-gaps.md](2026-11-24-1935-harness-h1b-tool-gaps.md) | pause-point | Decisions N3 A, X1 A, X2 A and L-012 A built and checked (workflow `wf_e8595653-e7f`); product events and dashboards in workflow `wf_b02e5819-f42`; guard workflow `wf_cf99b812-1c2` at Q7; decision page D1 and X3 |
| [2026-11-24-1834-harness-h1b-tool-gaps.md](2026-11-24-1834-harness-h1b-tool-gaps.md) | pause-point | PR 396 fixes done and checked (autocapture off, exception capture pinned off, `before_send` scrub); PostHog project read through MCP; decision page shown; guard workflow `wf_cf99b812-1c2` resumed after a T3 restart |
| [2026-11-24-1833-guard-q7.md](2026-11-24-1833-guard-q7.md) | pause-point | Worker file, guard workflow, second run of Q7 A (supersedes the 1818 file): gh and vercel reads run, every other call is blocked, tests first; two reviews, a fix round; eleven questions held and live probes P1 to P6 |
| [2026-11-24-1818-guard-q7.md](2026-11-24-1818-guard-q7.md) | pause-point | Worker file, guard workflow, first run of Q7 A: only started (the before copy made, tests next); superseded by the 1833 file |
| [2026-11-24-1808-harness-h1b-tool-gaps.md](2026-11-24-1808-harness-h1b-tool-gaps.md) | pause-point | PostHog's wizard PR 396 compared (workflow `wf_543e0c32-5bf`): keep the local change; three fixes to it next (autocapture off, exception capture pinned off, a scrub of search words in `$referrer` and frames); guard workflow `wf_cf99b812-1c2` still running |
| [2026-11-24-1733-harness-h1b-tool-gaps.md](2026-11-24-1733-harness-h1b-tool-gaps.md) | pause-point | The 1735 file below was written at 17:19. The PostHog change finished with every check green; Q3 to Q7 being built by workflow `wf_cf99b812-1c2`, Q4's filter rule held for the owner |
| [2026-11-24-1733-guard-q5.md](2026-11-24-1733-guard-q5.md) | pause-point | Worker file, guard workflow: Q5 A built tests first (Grok's matcher gains `Grep` and `monitor`, a `grep` pattern read as text); the review fix at 18:11 documented three older gaps; questions held and a Grok live probe |
| [2026-11-24-1735-posthog-setup.md](2026-11-24-1735-posthog-setup.md) | pause-point | PostHog: unit, type check, build, comparison and the new browser tests green; one lint error (`set:html`) and four accessibility selectors being fixed; Q3 to Q7 next, with the skeptics' blockers listed. The file name says 17:35; the file was written at 17:19 (L-012) |
| [2026-11-24-1715-posthog-setup.md](2026-11-24-1715-posthog-setup.md) | pause-point | The PostHog change's code written (`src/utils/analytics.ts`, `analyticsClient.ts`, the new snippet, the markup), its checks next; sections 2 to 12 point to the 1710 file. The file name says 17:15; the clock said 17:12 |
| [2026-11-24-1710-posthog-setup.md](2026-11-24-1710-posthog-setup.md) | pause-point | The owner's Q3 to Q9 all A; `tmp/` cleaned; the answer on their Claude permission rules; PostHog on a new project with the site's events (new change `posthog-setup`), tests written first; research workflow `wf_893d3672-06d` with the Q3 to Q7 guard designs. The file name says 17:10; the clock said 17:06 |
| [2026-11-24-0106-phase-5b-owner-answers.md](2026-11-24-0106-phase-5b-owner-answers.md) | pause-point | The Antigravity probe and walkthrough f passed (harness-h1b 4.7, phase-5b 7.11); a second review (30 agents) of the tools no guard sees and of the site's contract; the Antigravity `edit_file` false block fixed, tests first (4.8); the guardrails page names each matcher's gaps; Q3 to Q9 on `tmp/decisions/tool-gaps.html` |
| [2026-11-20-2307-phase-5b-owner-answers.md](2026-11-20-2307-phase-5b-owner-answers.md) | pause-point | Codex passed its live push probe; the owner's Q1 A built (the Antigravity matcher covers every file and search tool, tests first) and Q2 B recorded (Grok waits on the account's switch to Privacy Mode); the review fixed two faults of the change and found three older guard gaps, put to the owner as Q3 and Q4 |
| [2026-11-20-2115-phase-5b-owner-answers.md](2026-11-20-2115-phase-5b-owner-answers.md) | pause-point | Walkthroughs c to e recorded (the ruleset verified, Antigravity passed, Codex short of its live push probe); research on the Grok 403 and the Antigravity file-tool names; a decision page for both is next |
| [2026-11-20-1954-phase-5b-owner-answers.md](2026-11-20-1954-phase-5b-owner-answers.md) | pause-point | The owner's push followed (every check green, the screenshots compared); the warnings of the push output fixed: hints fail the typecheck, the astro-embed integration and the demo tweet removed; the engine warning explained |
| [2026-11-20-1456-phase-5b-owner-answers.md](2026-11-20-1456-phase-5b-owner-answers.md) | pause-point | The owner's 1A and 2A built (Greetings on issues only; a second audit check against the bulk advisory endpoint, in CI); four review findings to apply, then the checks and the OpenSpec records |
| [2026-11-20-1335-phase-5b-owner-answers.md](2026-11-20-1335-phase-5b-owner-answers.md) | pause-point | The open security alerts fixed: path-to-regexp under routing-utils overridden (hidden from pnpm 10's audit by an alias), four CodeQL alerts in the scripts; walkthrough a passed; the after-audit page asks about Greetings and a second audit check |
| [2026-11-19-2017-phase-5b-owner-answers.md](2026-11-19-2017-phase-5b-owner-answers.md) | pause-point | The owner's all A built: fflate under satori overridden to 0.7.5 (audit clean, build unchanged, 110 browser tests), the engine warning left; walkthroughs a to h and decisions N1 to N4, D6 remain |
| [2026-11-19-1930-phase-5b-owner-answers.md](2026-11-19-1930-phase-5b-owner-answers.md) | pause-point | The engine warning is local and cosmetic; CI fails at the audit (fflate under satori); an override tried in a copy clears it with a byte-identical site; the before-push page waits for the owner |
| [2026-11-19-1910-phase-5b-owner-answers.md](2026-11-19-1910-phase-5b-owner-answers.md) | manual-compact | The sixth simplify run committed as `e52747e`, the Node pin pushed; the owner asks whether the local Unsupported engine warning needs a fix before the next push |
| [2026-11-16-1935-phase-5b-owner-answers.md](2026-11-16-1935-phase-5b-owner-answers.md) | pause-point | Node pinned to `^24.16.0` (owner's A, committed `f1871bf`); the sixth simplify run (base `515b802`) running as a workflow; next re-run its checks and record its row |
| [2026-11-16-1901-phase-5b-owner-answers.md](2026-11-16-1901-phase-5b-owner-answers.md) | manual-compact | The decision page redesigned for a plain browser and checked; the owner working through the walkthroughs one by one, on walkthrough a (the Vercel variable) |
| [2026-11-15-1900-phase-5b-owner-answers.md](2026-11-15-1900-phase-5b-owner-answers.md) | pause-point | The owner's answers built and checked, the OpenSpec change valid, the decision page shown; blocked on the owner's walkthroughs, decisions and commit (time estimated) |
| [2026-11-15-1845-phase-5b-owner-answers.md](2026-11-15-1845-phase-5b-owner-answers.md) | pause-point | The answers built and checked (verify, build with 56 share cards, 110 browser tests, comparison with the build at 6545861); the decision page being written; the OpenSpec change and the change log remain (newer than the 1855 file, whose name is wrong) |
| [2026-11-15-1855-phase-5b-owner-answers.md](2026-11-15-1855-phase-5b-owner-answers.md) | pause-point | The owner's answers to the Phase 5 page half built: /login, archive, lint warnings fail, Bucharest dates, screenshot references per kind, Phase 5 findings, share-card renderer; the layout tag and the build step for the cards still to do (written at 18:30; the name's time is wrong) |
| [2026-11-14-2053-phase-5-due-fixes.md](2026-11-14-2053-phase-5-due-fixes.md) | pause-point | Phase 5 built and checked (verify, build, 105 browser tests, tag-by-tag comparison); the formatter's whitespace fixed by one setting; blocked on the owner's decisions and commit |
| [2026-11-14-2034-phase-5-due-fixes.md](2026-11-14-2034-phase-5-due-fixes.md) | pause-point | Newest (the 2035 file below was misnamed, written at 20:30). Phase 5 up to 5.6 done; 5.7 applied but the reformat adds whitespace to every page; next a screenshot comparison of the two builds, then documents, final checks, the decision page |
| [2026-11-14-2035-phase-5-due-fixes.md](2026-11-14-2035-phase-5-due-fixes.md) | pause-point | Phase 5 task 5.3 done (accessibility by rule and element, 21 passed); next 5.5, 5.7, documents, final checks, the decision page |
| [2026-11-14-2027-phase-5-due-fixes.md](2026-11-14-2027-phase-5-due-fixes.md) | pause-point | Phase 5 groups 1 to 4 done, group 5 half done; task 5.3 in progress (accessibility lists by element, received lists in a scratch file); next 5.3, 5.5, 5.7, documents, final checks, the decision page |
| [2026-11-14-2019-phase-5-due-fixes.md](2026-11-14-2019-phase-5-due-fixes.md) | pause-point | Harness part two done apart from the owner's trust step; Phase 5 change written, groups 1 to 3 built and tested, group 4 half built; next the build check of group 4, then 4.5, 4.6, group 5 and the decision page |
| [2026-11-14-1947-harness-h1b.md](2026-11-14-1947-harness-h1b.md) | pause-point | The owner's new way of working: unassisted until blocked, then one HTML decision page; harness part two committed as `74f143e`; its lint warnings fixed; next the rest of part two and Phase 5 |
| [2026-11-14-1916-harness-h1b.md](2026-11-14-1916-harness-h1b.md) | pause-point | Harness part two mostly built, `pnpm verify` green: three tasks and the build, browser and Linux checks left; then Phase 5 from its read-only map |
| [2026-11-14-1911-harness-h1b.md](2026-11-14-1911-harness-h1b.md) | pause-point | The spreadsheet stays (owner's B); harness part two half built and checked file by file: guard blocks two more OpenSpec commands, a CI-only lock test fault fixed, scripts wrapped by the lock, Codex hooks, a state pointer |
| [2026-11-14-1721-content-decisions.md](2026-11-14-1721-content-decisions.md) | pause-point | The owner's answers to the five content decisions (images are downloaded); the roadmap part by part; six commits wait for the push; the spreadsheet is in an unpushed commit |
| [2026-11-14-1650-phase-4-pipeline.md](2026-11-14-1650-phase-4-pipeline.md) | pause-point | Phase 4 committed as `f934586`, not pushed; the fifth simplify run about to start, with its base and scope |
| [2026-11-14-1616-phase-4-pipeline.md](2026-11-14-1616-phase-4-pipeline.md) | pause-point | The pipeline, Dependabot and the screenshot test written; the review round done and its fixes checked, uncommitted; the push is fine on two conditions; the Phase 5 list and the content phase |
| [2026-11-14-1536-phase-4-rest.md](2026-11-14-1536-phase-4-rest.md) | manual-compact | The owner's answers to twenty pending decisions, nothing of them built yet; the order of the work; a content phase to append to the roadmap |
| [2026-11-13-1728-phase-4-e2e-followups.md](2026-11-13-1728-phase-4-e2e-followups.md) | pause-point | The approved findings of the fourth simplify run built and checked, uncommitted: a faster suite, collections fetched once, overrides that expire; the rest of Phase 4 next |
| [2026-11-13-0418-phase-4-e2e-suite.md](2026-11-13-0418-phase-4-e2e-suite.md) | pause-point | The night's work finished and checked, uncommitted: Phases 2 and 3 and the end-to-end suite; receipts, seventeen open decisions, stopped for the owner |
| [2026-11-13-0314-phase-3-tooling.md](2026-11-13-0314-phase-3-tooling.md) | pause-point | Phases 2 and 3 finished and checked, uncommitted; the audit is empty and the pages are unchanged; thirteen open decisions. Written after the row below: the three earlier names of this night ran ahead of the clock |
| [2026-11-13-0345-phase-2-core-upgrade.md](2026-11-13-0345-phase-2-core-upgrade.md) | pause-point | Phase 2 finished and checked on Astro 7, uncommitted; receipts, the agent's decisions, nine open decisions, Phase 3 next |
| [2026-11-13-0320-phase-2-core-upgrade.md](2026-11-13-0320-phase-2-core-upgrade.md) | pause-point | Phase 2 built; the navigation regression understood, its fix being reworked as a pnpm patch of the head sorter; exact next steps |
| [2026-11-13-0255-phase-2-core-upgrade.md](2026-11-13-0255-phase-2-core-upgrade.md) | pause-point | Phase 2 mostly built on Astro 7 and checked; one regression open (the client router script is missing); decisions the agent made alone |
| [2026-11-12-2227-phase-1-prune-static.md](2026-11-12-2227-phase-1-prune-static.md) | pause-point | Harness part one and Phase 1 finished and checked, uncommitted; receipts, three small open decisions, Phase 2 next |
| [2026-11-12-1933-harness-h1a.md](2026-11-12-1933-harness-h1a.md) | manual-compact | Static output live, two simplify runs done; OpenSpec content and the rest of Phase 1 open; the list of open decisions |
| [2026-11-11-1527-harness-h1a.md](2026-11-11-1527-harness-h1a.md) | pause-point | Harness part one checked and handed back: hooks, contract, documents, sync engine, OpenSpec CLI; OpenSpec content and changes open |
| [2026-11-11-1521-harness-h1a.md](2026-11-11-1521-harness-h1a.md) | pause-point | Harness part H1a half built: guard, state hook and settings done; documents, OpenSpec and final checks open |
