# Change log

The project's milestones, newest first. It answers "what happened, and what did we learn"; `docs/state/` holds the detail and `docs/lessons.md` holds the mistakes.

## Rules

1. **Each major milestone gets an entry with a short retrospective:** what was delivered, what went well, what to do differently, what comes next. A milestone is a finished phase, a review round, a launch, or a decision that changes the plan.
2. **Each `/simplify` run records its range** in the table below: the base commit, the end commit, the date, and what it covered. A run covers everything changed since the previous run's end, committed or not. If the table is empty, the agent asks the owner for the base before it starts.
3. Entries are added, never rewritten. A correction is a new entry that names the old one.
4. An entry states facts with their evidence: a commit, a file, a command and its result. No secrets and no personal details: the repository is public.

## Simplify runs

| Date | Base commit | End commit | Covered |
| --- | --- | --- | --- |
| 2026-11-11 | `cce652e` | `07e2491` plus the uncommitted fixes of this run | The build fix (`f7f92d8`) and the first harness part (`07e2491`). The next run starts at the commit that holds these fixes. |
| 2026-11-12 | `b6bb524` (holds the fixes of the run above) | `9637f04` plus the uncommitted fix of this run | The static output switch and the disabled deep scan (`9637f04`). The next run starts at the commit that holds this fix. |
| 2026-11-13 | `080cb3c` (holds the fix of the run above) | `f72a0b4` plus the uncommitted fix of this run | Harness part one's OpenSpec content and Phase 1 (`f72a0b4`), with four foreground reviewers. One fix: `openspec/config.yaml` no longer repeats `AGENTS.md`. The next run starts at the commit that holds this fix. |
| 2026-11-13 | `9ff8be8` (holds the fix of the run above) | `5fec300` plus the uncommitted fixes of this run | The port script (`957dbbf`), Phases 2 and 3 and the end-to-end suite (`53a7117`), the lint fixes (`5fec300`), with four foreground reviewers. Fixes: one source for the served folder, the port and the built-site check; the network block compares origins; one `narrow` option per project; one table of page kinds; the notice hooks return 0 in their shared function; `requireMinWidth` builds its message from the minimum. The next run starts at the commit that holds these fixes. |
| 2026-11-14 | `24d034b` (holds the fixes of the run above) | `f934586` plus the uncommitted fixes of this run | The follow-ups of the run above (`d6f1e18`) and the rest of Phase 4 (`f934586`), with four foreground reviewers. Fixes: the section menu reads its collections from the shared cache; the browser tests do not request the host's own addresses at all, where they had filtered the answers; a guard that could no longer be true, three repeated guards and a leftover of the deleted deploy workflow are gone. The next run starts at the commit that holds these fixes. |
| 2026-11-16 | `515b802` (holds the fixes of the run above) | `f1871bf` plus the uncommitted fixes of this run | Harness part two (`74f143e` to `6545861`), Phase 5 and the owner's answers (`6545861`, `18a3c3a`) and the Node pin (`f1871bf`): code only, with documents and OpenSpec text left out. A workflow (`wf_ea9c827a-07d`): four reviewers, a skeptic per finding (30 findings, 17 kept), one fixer. Fixes: the page tests find built files with the server's `resolveFile`; one `withoutSlash` in `e2e/site.ts`; the share card accent reads `ACCENT_COLOR`; one `isValidDate`; one `RUNNER_ROOT`; the state pointer uses the shared hook message limit; one loop over page groups in the pagination and one list-page type; plain lookups in the resource and location lists; no copy before sorting a collection; `highlightUrl` accepts a path with or without a leading slash. Skipped: ISO dates in the content schema, which changed the article times of five pages. The build is byte-identical to the one before the fixes. The next run starts at the commit that holds these fixes. |
| 2026-12-16 | `e52747e` (holds the fixes of the run above) | `081af7b` plus the uncommitted fixes of this run | Everything from `05743d8` to `081af7b`: the audit fixes and the second CI audit check, the build warnings, the Antigravity file and search tools in the guard, the PostHog analytics and the December security update. Code only, with documents and OpenSpec text left out. Four foreground reviewers (reuse, simplification, efficiency, altitude): 47 findings. Fixes: the guard's raw-text gh and vercel read lists are built from the `GH` and `VERCEL` tables (same regex sources, checked); one key-record reason; `judgeCall` builds its scope once; `toolStrings` walks the input in one closure and takes a required limit; the outbound link event uses `linkPlace`; one `mainToolCalls` for the three transcript scans of the state hook; one `lockedPackages` for the override check and the lockfile test; one `judgePayload` in the guard tests; one Codex payload helper, two deny helpers and one `readJson` in the hook-config tests; `audit-bulk` keeps its endpoint private. Skipped for the owner: deleting `isAnalyticsHost`, one browser test and one unit test; moving launcher spelling tests in process (about 27 of the suite's 41 seconds); `defer` on `/analytics.js`; data attributes instead of classes for analytics; one tool registry and an `unreadable` rule kind in the guard; `!X!` read as not literal for git. The next run starts at the commit that holds these fixes. |
| 2026-12-30 | `226b6fa` (holds the fixes of the run above) | `5d556d1` plus the uncommitted fixes of this run | Everything from `c573db9` to `5d556d1`: Node 26 and pnpm 11, the unused code removed after the audit, the stored resource pictures, more time for the slow hook tests and the package updates. Code only, with documents and OpenSpec text left out. Four foreground reviewers (reuse, simplification, efficiency, altitude). Fixes: one `STARTS_PROCESSES` in `scripts/lib/scratch-git.ts` for the time limit and its reason, which ten `describe` blocks repeated; the host hints are listed once in `hook-io.ts`; `ResponsiveImage` requires its alt text, as Astro does; the empty picture box of the section pages says why it is there; a commented-out import and a misplaced indent are gone. Skipped for the owner: `pnpm audit:bulk`, which repeats pnpm 11's own audit; the `$name` form in the override check, which has no user left; `engines.pnpm`, which still allows pnpm 10. Skipped: the minimatch range in the catalog (Dependabot may then propose it on its own), one time limit for every test, the unread class `InternalImage`, `workspace_roots` in the hook payload. The next run starts at the commit that holds these fixes. |

## Milestones

### 2026-12-28: code nobody uses removed after an audit

**Delivered**

- `openspec/changes/audit-clean-up/`: the owner decided every open point of a code audit (read at `c573db9`) with option A. Gone are the hidden "mark as done" button with its `mark_done` event action, the switched-off picture code of the section pages, the Romanian and English switch, the mock-up of the comments section, the sentence on `/r/resilient-web-design` that invited comments, and the command guard's own entry for Cursor hooks. This settles, for two of its files, the deletion list the owner put off on 2026-11-11 (D13).
- Kept, against the audit: `src/components/ResponsiveImage.astro`. The audit found it unused, but the owner had the stored pictures of three resource pages switched back on the same day, and they use it.
- Checks: lint, types, generated files, format and `pnpm build` (56 pages) pass. Every unit and browser test passed on the final code, though not in one run: under full processor load 13 of 1,926 unit tests and 6 of 139 browser tests ran into time limits and passed in a rerun. Build comparison and 112 screenshots: only `/r/resilient-web-design` looks different; the styles shrink from 52,808 to 49,012 bytes.

**What went well**

- Looking at the working tree and the other running threads before the first deletion showed that a file on the approved list had come back into use minutes earlier.

**What to do differently**

- With the processor at 100%, unit tests failed on time alone (5-second limits, a 1.5-second budget and an "n min ago" text whose start is set when `scripts/hooks/guard.test.ts` loads), and page loads stalled for 30 seconds. A failed run under load is rerun in part before anybody reads it as a fault, and the report names both runs.

**Next**

One complete run of the checks on a calmer machine (task 4.1), then the owner's commit; Phase 6 brings the pictures of the section pages back, and five of the six sections still share one drawing.

### 2026-11-15: the owner's answers to Phase 5 built, with a share card for every page

**Delivered**

- `openspec/changes/phase-5b-owner-answers/`: a `/login` placeholder page; a 1200 x 630 share card for every page, drawn at build time from the built page (`satori` 0.63.2 and `sharp`); share tags platforms read; dates printed as the day in Bucharest; lint warnings fail the checks; screenshot references for one page of each kind; the Phase 5 findings in `vercel.json`, the breadcrumbs and the sitemap fixed; four unused files archived in `tmp/archive/`. The findings not fixed are placed in Phases 6 and 7.
- Checks: `pnpm verify` exit 0 with no warning (1,131 unit tests), `pnpm build` 56 pages and 56 cards, `pnpm test:e2e` 110 passed, the build compared with `6545861`.

**What went well**

- `--max-warnings=0` caught four warnings in this change's own new files the same day it was added (L-010 is now a check).
- Looking at the first cards before trusting the size test found a layout fault (the padding pushed the chip and the footer off the card).

**What to do differently**

- The first card design put its data source in an endpoint; reading the routes showed it would repeat them. Read how pages are routed before choosing where generated files come from.
- State files written at the hook's request got estimated times in their names; the clock read 25 minutes earlier. Write the time as unknown rather than guess it.

**Next**

The owner's walkthroughs (the Vercel variable before the push, the first CI run, hook trust), decisions N1 to N4 and D6, then Phase 6 through `/opsx-explore`.

### 2026-11-14: Phase 5 built, the faults that were due are fixed (harness part two finished)

**Delivered**

- Harness part two is finished apart from the owner's step of trusting the hooks in the other agents' tools (`openspec/changes/harness-h1b/`, task 4.5).
- `openspec/changes/phase-5-due-fixes/` fixes the faults Phases 1 to 4 had listed. What a visitor sees: the 14 subcategory pages show their own text; no internal link is dead apart from `/login`; the current tag chip and footer link are marked; the book shows the book icon; the seven category images load; ratings read `10/10`. In the head: canonicals without the final slash, no build time posing as a publication date, ISO dates, a plain `<head>` without `astro-capo`, and `/README/` is gone.
- For the real content of Phase 7: a build stops with a named message on a broken reference, an unresolved image or an out-of-range rating; optional fields no longer break it; every list has one stable order; pagination survives a segment that starts with a digit.
- Tooling: `prettier-plugin-astro` 1.1.2 with `astroCompressHTML: 'html'`; the OpenSpec port formats its output; accessibility findings compared by rule and element; a stricter overrides check.
- Checks: `pnpm verify` exit 0 with no warning (1,113 unit tests), `pnpm build` 55 pages, `pnpm test:e2e` 105 passed, and the build compared tag by tag with the baseline of task 1.1: every difference is one the proposal names.

**What went well**

- Every fix had its failing test first, and the tests that asserted the old behaviour were changed in separate, reasoned steps.
- The formatter upgrade was checked by screenshots before it was trusted: 110 of 110 differed, against 0 for a build compared with itself. The cause was a setting, and a test now guards it (`docs/lessons.md`, L-009, now a check).

**What to do differently**

- A unit test that imports an `.astro` file passed in vitest and failed in `tsc`; only the full `pnpm typecheck` shows it. Run the whole check after adding a new kind of test, not only the test.
- A test written minutes earlier changed with its code (`sortEntries` on an empty list): the requirement was wrong, not the test. Settle the empty case before writing the test.

**Next**

The owner's commit (with the untracked generated mirrors), the decisions on the decision page (the share image, the analytics script, `/login`, four deletions), then Phase 6 (the typed content model) and Phase 7 (the real content).

### 2026-11-14: the pipeline is written and the upgrade is reviewed (Phase 4, the rest)

**Delivered**

- The owner answered twenty pending decisions; the ones due now are built as `openspec/changes/phase-4-pipeline/`. One task is open: the workflow's first run on GitHub.
- `.github/workflows/ci.yml` gates every push and pull request with the fast checks, the audit, the build, the browser tests and a screenshot comparison whose references are taken on the runner. Dependabot waits seven days and proposes direct dependencies only. Two dead workflows are deleted.
- A review round of four reviewers read Phases 2 to 4 for bugs before the push. The upgrade broke no page; the round found nine faults in the checks and the setup, fixed here, and fifteen further findings, most of them faults on the pages that are older than the upgrade, which wait for Phase 5.
- The browser suite now fails on a build with a missing file. On its first run that check found seven category pages whose image has never loaded.
- Prettier 3.9.10. Six files the owner approved are deleted. A content phase is appended to the roadmap after a first reading of the owner's spreadsheet: 2,329 links on 1,279 hosts.

**What went well**

- Each new check was shown to fail before it was trusted: a copy of the site without a style sheet, a copy with one changed colour, seven unit tests that failed before their fixes.
- The reviewers were given questions, not expected answers, and each had to mark a finding as confirmed or only plausible. The one that could have failed the first build after the push (the host may install with an older pnpm than the lockfile settings need) came with the documentation that says how to prevent it.

**What to do differently**

- The formatter upgrade was treated as a spacing change and changed code in two places (`docs/lessons.md`, L-009). After a formatter upgrade the checks run before anything else, and every change outside Markdown is read.
- A here-document was used to append a long text and the shell refused it: the second time for L-007. The worker brief now carries the rule.
- "No script error" had been read as "the page loaded what it needs". A test's name is a claim; a reviewer asked what the test could not see, and the answer was every missing file.

**Next**

The owner's push and the workflow's first run; the reference screenshots; then harness part two and Phase 5, whose list grew by the review's findings. The stalls with several browsers at once are measured (24 of 89 tests time out with four browsers) and wait for a trial with the machine's security software.

### 2026-11-13: the approved findings of the fourth simplify run are built

**Delivered**

- Four of the five findings the owner approved, as `openspec/changes/phase-4-e2e-followups/`, all tasks ticked. The fifth, the navigation test as a gate, goes into the CI workflow by the owner's decision.
- The browser suite runs 88 tests in about 37 seconds (190 tests and about 70 seconds before): each page is loaded once at the desktop size with its head checks as a step, the narrow project loads one page of each kind, and no trace is recorded.
- `src/utils/collections.ts` fetches each collection once per build for the header, the footer and the resource lists. All 106 built files equal the build before.
- `scripts/lib/pnpm-overrides.ts` and its test fail `pnpm verify` when an override has nothing left to override. The `minimatch` override names its four parents. `pnpm audit` still reports nothing.
- The port script uses the harness sync's frontmatter parser.

**What went well**

- The overrides check was wrong at first (a package without the dependency counted as asking for any version), and its hand-written cases said so before it ran on the repository.
- Each reduction of the suite was followed by a broken copy of the site: without the router script, with an image without a text alternative, and with a page without its robots tag. All three still fail.

**What to do differently**

- A first survey of the installed packages started one process per package and ran for five minutes. A survey of many files is one script, written with the file tool.
- pnpm's store keeps packages of earlier installs and shortens long folder names. What is installed is read from the lockfile; the store is only where the manifests are.

**Next**

The rest of Phase 4: the CI workflow (with the navigation test as its gate), committed screenshots and the dependency bot.

### 2026-11-13: the end-to-end suite exists (Phase 4, first part)

**Delivered**

- `pnpm test:e2e` runs 190 browser tests of the built site with Playwright 1.65.0: every page loads with a title and a main heading and no script error, every head has its language, canonical address and `noindex` tag, navigation works without full page loads at two sizes, and the axe engine finds nothing beyond a written list. The change is `openspec/changes/phase-4-e2e-suite/`, all tasks ticked.
- The lesson of Phase 2 (L-008) has its check: against a copy of the site without the router script the navigation test fails.
- `scripts/serve-static.ts` serves the build output for the tests, with 9 unit tests. `pnpm verify` exit 0 with 871 tests; the built pages are unchanged; `pnpm audit` still reports nothing.

**What went well**

- Each test was shown to fail before it was trusted: a broken copy of the site made the navigation test and the accessibility test fail.
- Today's accessibility findings became a list the test holds both ways: a new finding fails, and so does a listed one that no longer happens.

**What to do differently**

- A run stopped from outside left its test runners alive, and they disturbed the next hour of diagnosis. A long run is started in the background and waited for, never cut short with a time limit around it.
- More than one browser at a time made page loads stop for 30 seconds on this machine. Three ways of starting the server did not change it and the cause is not known; the suite runs with one worker. This is an open problem, not a solved one.
- Two scratch runs loaded pages without blocking outside requests, so the browser asked three third-party hosts the pages name (an analytics script and two status badges). Scratch browser runs block outside requests from the first line.

**Next**

The owner's decisions; then the rest of Phase 4 (the pipeline, committed screenshots, the dependency bot) and the second harness part.

### 2026-11-13: Phase 3 finished, the tools are current and the audit is empty

**Delivered**

- The linters and commit tools moved to their current lines: `eslint` 9 to 10.14.0 with `typescript-eslint` 8.72.1, `eslint-plugin-astro` 3.2.1 and `eslint-plugin-jsdoc` 65.4.4; `stylelint` 16 to 17.16.0; `markdownlint-cli` 0.50.0; commitlint 21.2.4. The change is `openspec/changes/phase-3-tooling/`, all tasks ticked.
- `eslint.config.js` states its shared rules once. ESLint covers the same 77 files and reports the same 16 warnings.
- The git hooks are light: the pre-commit hook lints and checks the format, the pre-push hook runs `pnpm verify`, and no hook builds the site or rewrites a file.
- `pnpm audit` reports no known vulnerability (68 before the phase), through in-range updates and five commented overrides in `pnpm-workspace.yaml`.
- The pages did not change: all 106 built files equal the build before the phase. `pnpm verify` exit 0 with 862 tests.

**What went well**

- The comparison was made stricter before it was used. Two builds of one tree turned out to differ in asset names and in a build time printed in every page; with those two set aside the comparison is byte for byte, and it caught the next point at once.
- The prettier upgrade was tried and measured instead of applied: the new Astro plugin changed the HTML of every page, so it was taken back and left as a decision.

**What to do differently**

- The three state snapshots written earlier this night carry times ahead of the system clock (the newest says 03:45; the clock said 03:12 after it). The time in a snapshot name is read from the clock at the moment of writing, not estimated.
- The plan named versions (stylelint 18, prettier 3.9) months before the work. A plan names the line to reach; the version is chosen on the day, by age and by trial.

**Next**

The owner's decisions (the prettier upgrade, activating the hooks), then the second harness part and Phase 4: the end-to-end suite, CI and the dependency bot.

### 2026-11-13: Phase 2 finished, the site runs on Astro 7

**Delivered**

- The core moved in one step: `astro` 4.16.7 to 7.4.7, the Vercel adapter 7 to 11, `typescript` 5 to 6, `vitest` 2 to 5, `sharp` 0.33 to 0.35, `sass` replaced by `sass-embedded`, Node floor 24. The collections use the Content Layer. The change is `openspec/changes/phase-2-core-upgrade/`, all tasks ticked.
- Against the build before the phase: the same 56 pages and 57 sitemap addresses, the same head tags in the same order, 112 of 112 screenshots identical, and the same behaviour in a browser run over navigation, the back button and the mobile menu. One hidden word is new on the home page (a "Play" label for screen readers, from the embed package).
- `pnpm verify` exit 0 with 862 tests; `pnpm audit` reports no critical advisory (68 in all, 3 in what the site ships, all under a build tool of the adapter).
- pnpm now refuses any release younger than seven days (`pnpm-workspace.yaml`).

**What went well**

- The order of work paid off: the content migration was built and compared before anything else changed, so the first Astro 7 build already matched the baseline pixel for pixel, and each later step had one cause.
- The browser run found what no screenshot could: the head sorter had dropped the client router's script, and every link had become a full page load (`docs/lessons.md`, L-008).

**What to do differently**

- The behaviour check was the last comparison to run. It belongs in the baseline step of every phase, next to the screenshots, and in the end-to-end suite of Phase 4.
- `pnpm dedupe` was used to repair one peer dependency and moved `prettier` six minor versions on the way. A narrow fix (`packageExtensions`) was the right tool from the start.
- One shell command put backticks inside a double-quoted string and lost them, the mistake L-007 already describes. Text with backticks goes through the file tool.

**Next**

Phase 3, the tooling: eslint 10, stylelint 18, prettier 3.9, commitlint 21, the husky hooks, and overrides for the three advisories left under the adapter's build tool.

### 2026-11-12: harness part one and Phase 1 finished

**Delivered**

- The first harness part is complete: twelve OpenSpec skills and workflows in `.agents/` with their Claude Code copies, `openspec/config.yaml`, and the changes `harness-h1a` and `phase-1-prune-static`, both valid under `openspec validate --strict`.
- Phase 1 is complete: nine unused packages removed, the image host wildcard removed, every page marked `noindex, nofollow` through one switch in `src/config.ts`, the debug line and the placeholder view count removed, the two test resources deleted with the owner's consent.
- The site is static and live since `9637f04`; the open image endpoint answers 404.
- `pnpm verify` passes for the first time: 815 unit tests, 24 generated files fresh, format clean.

**What went well**

- The phase was checked in two steps. After the package removal alone, all 116 screenshots matched the baseline, so every later difference could be traced to a named change: 32 pages stayed identical, 24 pages that show resources changed, 2 pages were removed.
- A spec scenario caught its own mistake: "no page contains the text partytown" failed on a page that only mentions the package in prose, and was rewritten to test for the shipped files.

**What to do differently**

- The static switch went in before its change folder existed. An urgent fix still gets its change written in the same session, as happened here, not later.
- The stock OpenSpec text was ported with a scratch script. If the port is needed again at the next OpenSpec upgrade, the script moves into `scripts/` with a test.

**Next**

Phase 2, the core upgrade (Astro 7.4, Node 24, TypeScript 6, vitest 5), written as an OpenSpec change before any code.

### 2026-11-11: plan approved, build fixed, first harness part started

**Delivered**

- A scan of the repository and its 226 dependency alerts, and a phased upgrade plan with the owner's decisions on it.
- The build works again after an install with scripts off (commit `f7f92d8`): the manifest plugin was replaced by a static manifest, and the lint scripts call the local stylelint.
- The first harness part, in progress: the command guard with a read-only git policy, the state hook, the Claude Code settings, the agent contract and these documents. State: `docs/state/2026-11-11-1521-harness-h1a.md`.

**What went well**

- A baseline of every built page and 116 screenshots was recorded before the first change, so "nothing changed" is a comparison, not an opinion.
- The hook scripts came with their tests; running those on this repository's older test runner settled in minutes whether they could be adopted now.

**What to do differently**

- Write the first state file at the start of long work, not when the hook asks (`docs/lessons.md`, L-006).
- Write scripts with the file tool, never through a here-document (L-007).

**Next**

Finish the first harness part (the OpenSpec skills and workflows, and one change per phase), then Phase 1: remove unused dependencies and switch to static output.
