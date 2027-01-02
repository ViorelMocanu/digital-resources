# Package updates of January 2027

## Why

- `pnpm audit` fails on `minimatch` 11.0.12 (GHSA-p9q2-3w37-w9wr, moderate; fixed in 11.0.25), and CI stops there. The fix is seven days old on 2027-01-02, the wait this repository keeps for every release (`minimumReleaseAge`).
- On 2026-12-30 the owner asked whether every package is current. Seven direct dependencies had a newer version, and nearly 300 indirect ones could move inside the ranges already allowed.
- The owner chose on 2026-12-31 (option A): on 2027-01-02 take every update inside the ranges together with `minimatch`, then four new major versions, one at a time, with the pages compared each time.
- Result on 2027-01-02: everything is in except `sass-embedded` 2, which was tried and put back (item 4).

## What Changes

1. **Every update inside the allowed ranges**, with the four `minimatch` overrides raised to `^11.0.25` and the GitHub Action `actions/setup-node` moved to 7.2.0 (pinned by commit, as now).
2. **`@astrojs/vercel` 12.** Its functions run on Node 26 by default. Every page of this site is built ahead of time.
3. **`@vercel/speed-insights` 2.** The licence becomes MIT, and settings can come from the build's environment. Read in the published code of 2.1.1: without such a setting it loads the same script from the same address as 1.0.12 (`/_vercel/speed-insights/script.js`).
4. **`sass-embedded` 2.** It drops old syntax. `src/style/style.scss`, the only Sass file, compiles with every deprecation warning turned on and prints none (1.107.1, 2026-12-31). **Put back on 2027-01-02, for the owner to decide:** it builds the same pages and styles, but Vite 8.4.6, which Astro builds with, accepts only `sass-embedded` 1 (`^1.70.0`). Vite 8.5.0-beta.0 accepts 2. TypeScript 7 waits for the same kind of reason.
5. **`stylelint` 18 with `stylelint-config-standard-scss` 18.** Version 18 no longer has the rule `declaration-block-single-line-max-declarations`, which `.stylelintrc.json` sets to 20, so that line goes. The longest one-line rule today has 16 declarations, so the limit reports nothing.

Two entries of `pnpm-workspace.yaml` go in step 1, because the new versions no longer need them:

- `allowBuilds` for `@vercel/speed-insights`: the package has no install script in 1.3.1 or 2.1.1.
- `packageExtensions` for `@astrojs/astro2tsx@0.1.3`: the update brings 0.1.6, which names both of its `@emnapi` halves itself, in the same version.

What does not change: the pages.

## Dependencies

Upgraded: the ones above. None added, none removed. Every version is the newest that is seven days old on the day; no exception to the wait.

## Out of scope

- `typescript` 7: `typescript-eslint` and `@astrojs/check` do not accept it yet.
- `@fission-ai/openspec` 2: it removes the `/opsx:*` commands and installs its skills in `.agents/skills/`, the source folder of the harness sync. It needs a plan of its own and `openspec update`, which only the owner runs.
- pnpm 12.

## Impact

- Files: `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.github/workflows/ci.yml`, `.stylelintrc.json`.
- No requirement changes, so this change has no specs.
- Risk: Vercel's install runs with install scripts allowed, and pnpm 11 stops it on a script that `allowBuilds` does not name. The local install and CI skip the scripts, so neither would show it. Task 2.4 checks it.
- Accessibility, SEO and security headers: no effect expected.
