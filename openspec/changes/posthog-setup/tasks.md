# Tasks

Every change lists its failing test first.

## 1. Baseline

- [x] 1.1 Build the site as it is and keep a copy for the comparison in 4.2. Check: `pnpm build` exit 0, 56 pages, no warning or error line, copied to `tmp/compare/before-posthog/` (2026-11-24)

## 2. Tests first

- [x] 2.1 `test/analytics.test.ts`: the PostHog options, the production hosts, the page kinds and ids, the event details, the old project's names and their removal, with hand-written expected values; it fails first (the module does not exist). Check: failed first at 17:04 ("Cannot find module '../src/utils/analytics'", `tmp/work/analytics-unit-red.log`); 16 of 16 passed at 17:21. One expectation was changed in its own step before the code: the snippet is expected in `/analytics.js`, not inline (design.md, "The snippet") (2026-11-24)
- [x] 2.2 `e2e/analytics.spec.ts`: page views with their kind, the events of a list, a resource page, a search, the menu, a missing page; no PostHog request on the local host; the real snippet on `https://resurse.dev/` queues `init` with the new key and removes the old project's data. `e2e/site.ts` blocks other hosts for the whole browser context. They fail first. Check: 10 failed and 1 skipped at 17:07 (`tmp/work/analytics-e2e-red.log`); all pass in 4.3 (2026-11-24)

## 3. The change

- [x] 3.1 `src/utils/analytics.ts` and `src/utils/analyticsClient.ts`; PostHog's current snippet served as `/analytics.js` by `src/pages/analytics.js.ts` and loaded by `PostHog.astro` (design.md says why not inline); `Analytics.astro` imports the client module. Check: 2.1, 2.2 and section 4 (2026-11-24)
- [x] 3.2 `data-resource-type` on a list's resource links and the resource hero, `data-help-links` on the help list; the five old capture calls leave `Header.astro` and `ResourceFilter.astro`. Check: the unit test finds no bare capture and no `@ts-ignore` in either file; no style rule selects the two attributes (2026-11-24)
- [x] 3.3 `docs/agent/posthog.md`: where the key lives, the events, the owner's PostHog settings; `AGENTS.md` line 2 says what is true after this change. Check: read against the code; Prettier clean (2026-11-24)

## 4. Checks

- [x] 4.1 `pnpm verify` with 0 errors, 0 warnings, 0 hints. Check: after `pnpm verify:fix` (it reformatted four files), `pnpm verify` exit 0: ESLint 0 problems with `--max-warnings=0`, `astro check` 123 files 0 errors, 0 warnings, 0 hints, 34 unit test files with 1202 passed and 1 skipped, harness mirrors in sync, Prettier clean; at `215e86e` + 25 changed or new paths (2026-11-24)
- [x] 4.2 `pnpm build`, then the build compared with 1.1: only the differences this change names. Check: build exit 0, no warning line, 56 pages. `tmp/work/compare-posthog.mjs`: 3 files added (`analytics.js`, the client module's bundle, the icon below), 1 removed, 56 pages changed, and 0 pages still different once the scripts, `data-resource-type` and `data-help-links` are taken out. The icon `front-end.CpLfI9HW.svg` is now `security.CpLfI9HW.svg`, the same bytes (`cmp`); only its name changed (unverified cause: Vite names an asset shared by identical images after one of them, and the order moved with the new module). 56 of 56 pages load `/analytics.js` once and no page carries a key; `analytics.js` holds the new key once and the old key never; the old key appears only in the client bundle, which removes its data (2026-11-24)
- [x] 4.3 `pnpm test:e2e`, all passed. Check: 120 passed, 1 skipped (the menu test on the desktop project, narrow screens only), exit 0, about 50 s. The screenshot comparison runs only in CI (`playwright.config.ts`, `E2E_SHOTS`): not run here (2026-11-24)
- [x] 4.4 `pnpm exec openspec validate posthog-setup --strict`. Check: "Change 'posthog-setup' is valid" (2026-11-24)

## 5. After comparing PostHog's pull request 396

- [x] 5.1 Tests first: the options expect `autocapture: false` and `capture_exceptions: false` (changed in its own step, reason in design.md); `maskSearchWords` masks `s` and `inner-s` in every string of an event, with hand-written cases; `posthogScript` writes a given `before_send` source into `init`; the endpoint passes `maskSearchWords`; the production-host browser test calls the real `before_send`. They fail first. Check: unit 6 failed and 13 passed before the code (`tmp/work/pr396-fix/unit-red.log`); the browser test's new check was not run before the code (2026-11-24)
- [x] 5.2 The code: the options, `maskSearchWords`, `posthogScript`, the endpoint. Check: unit 19 of 19; `pnpm typecheck` 0/0/0; ESLint clean on the four files; build exit 0 with no warning line; the built `/analytics.js` passes `node --check` and carries `maskSearchWords` as plain JavaScript with no outside reference; the comparison with 1.1 still leaves 0 pages different once the named changes are taken out; `pnpm test:e2e` 120 passed, 1 skipped, including the production-host test that calls the real `before_send` (2026-11-24)
- [x] 5.3 `docs/agent/posthog.md`: the options, and what the PostHog project can still switch on. Check: Prettier clean; `openspec validate posthog-setup --strict` valid (2026-11-24)
- [ ] 5.4 Checks: unit, typecheck, lint, build and the comparison, `pnpm test:e2e`, `pnpm verify`, `openspec validate posthog-setup --strict`
