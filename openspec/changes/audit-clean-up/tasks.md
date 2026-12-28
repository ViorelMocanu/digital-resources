# Tasks

## 1. Baseline

- [x] 1.1 Keep the build from before the change; check: built from `c573db9` plus only the resource picture work, copied to `tmp/compare/audit-clean-up/before` (2026-12-28, 171 files, 56 pages)

## 2. The site

- [x] 2.1 Remove the "mark as done" button from `ResourceList.astro`, its styles and the `mark_done` action. Separate step, with the reason: `test/analytics.test.ts` expected `mark_done` for the button's class; the owner removed the button, so that one expectation goes and the other four stay. Check: `pnpm exec vitest run test/analytics.test.ts` passes; `mark_done` is in no built script (2026-12-28)
- [x] 2.2 Remove the commented-out picture of the section pages and the home page's commented-out demo picture; reword the Phase 6 row in `phase-5b-owner-answers`. Check: the section pages still print their empty `div.HeroVisual`, seen on `/front-end/` and `/marketing/` (2026-12-28)
- [x] 2.3 Delete `LanguagePicker.astro` and its styles; `.LinkText` stays. Check: no file under `src/` names `LanguagePicker` (2026-12-28)
- [x] 2.4 Delete `CommentList.astro` and its styles with `.ResourceCategory`; remove the invitation to comment. Check: no file under `src/` names `CommentList`, and no built page contains `comentarii` (2026-12-28)

## 3. The command guard

- [x] 3.1 Remove the `cursor` hint, the reading of Cursor's top-level `command` and its deny output. Separate step, with the reason: the tests of that entry go, and the tests that used its hint only to reach an allow use another host. Check: `pnpm exec vitest run scripts/hooks/hook-io.test.ts scripts/hooks/guard.test.ts` (2026-12-28; receipts in 4.1)
- [x] 3.2 Under the Claude Code entry, Cursor is still detected, not acted for, and answered `{}`. Check: the tests that cover it keep their Claude Code part unchanged and pass (2026-12-28)

## 4. Final checks

- [x] 4.1 `pnpm verify`, `pnpm build` and `pnpm test:e2e`. So far (2026-12-28): the build, lint, types, generated files and format pass. The unit and browser tests all passed on the final code, but not in one run: with the processor at 100% from other work, 13 of 1,926 unit tests and 6 of 139 browser tests ran into time limits, and every one of them passed in a rerun. A second full run stalled the same way. Closed on 2026-12-28 after the hook tests got longer time limits: `pnpm verify` exit 0 in one run (1,925 passed, 1 skipped) and `pnpm test:e2e` exit 0 (137 passed, 2 skipped), at `809bd20` plus 5 changed files
- [x] 4.2 Compare the build with 1.1: every difference in the HTML, the styles and the scripts is one the proposal names. Result: 44 buttons gone from 14 pages, one HTML comment, one sentence; seven category pages name another copy of the same drawing; styles 52,808 to 49,012 bytes, only rules of the removed parts, none new (2026-12-28)
- [x] 4.3 Compare screenshots of every page at 390 and 1440 pixels with 1.1: only `/r/resilient-web-design` differs. Result: 112 comparisons, 110 identical, the book page shorter by the removed sentence at both widths (2026-12-28)
- [x] 4.4 `pnpm exec openspec validate audit-clean-up --strict`: valid (2026-12-28)
