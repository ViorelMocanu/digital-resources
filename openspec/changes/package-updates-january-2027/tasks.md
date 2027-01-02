# Tasks

Not before 2027-01-02 10:00 (Bucharest). Every step keeps a copy of `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` and any other file it changes from before it in `tmp/`, because git is read-only here. A major version that still fails after three attempts goes back to that copy and into the report; the next step carries on.

"The checks" are: `pnpm install --frozen-lockfile --ignore-scripts`, `pnpm audit`, `pnpm audit --prod`, `pnpm verify`, `pnpm build` and `pnpm test:e2e`, then the comparison with the build before the step: the same HTML and styles apart from what the proposal names, and screenshots of every page at 390 and 1440 pixels when the HTML, the styles or a script differ.

## 1. Baseline

- [x] 1.1 Keep the build from before the change in `tmp/compare/package-updates-january-2027/before`; check: built at the current commit. Result: built at `d9a742a`, 171 files, 56 pages (2027-01-02)

## 2. Inside the ranges

- [x] 2.1 Raise the four `minimatch` overrides to `^11.0.25` and correct the comment above them; remove the `allowBuilds` entry of `@vercel/speed-insights` and correct its comment. The `packageExtensions` entry of `@astrojs/astro2tsx@0.1.3` goes after 2.2, if the lockfile then holds 0.1.4 or later; `pnpm typecheck` is its check, because `astro check` crashed without it. Result: all three done; the lockfile holds 0.1.6 and the type check passes (2027-01-02)
- [x] 2.2 `pnpm update --depth Infinity --lockfile-only --ignore-scripts`, then `pnpm exec prettier --write pnpm-workspace.yaml` (pnpm rewrites that file with another indentation). Tried in a scratch copy on 2026-12-31, without 2.1: it resolves, with 289 new package versions and 312 gone. Check: `package.json` has no new major version, and a read-only diff shows that every comment of `pnpm-workspace.yaml` is still there. Result: 310 new package versions, 318 gone; `minimatch` is 11.0.27 (2027-01-02)
- [x] 2.3 `actions/setup-node` to 7.2.0 in `.github/workflows/ci.yml`, by the full commit of that tag (`8fccf15`, 2027-01-02)
- [x] 2.4 No new package version has an install script. Check: the registry data of every new version (none of the 289 had one on 2026-12-31), again after each major version below. Result: none in what is installed, and an install that runs scripts passes in a clean scratch folder. Of all 1,027 versions in the final lockfile only `fsevents`, for macOS, has one (2027-01-02)
- [x] 2.5 The checks. Result: all pass except the two audits. The `minimatch` advisory is gone; `glob` 14.0.9 (under `@astrojs/vercel` > `@vercel/nft`) has two newer ones, published on 2026-12-30 and 2026-12-31: GHSA-ph72-6qx5-m2gq (moderate) and GHSA-w4g8-mp59-hhc3 (low). Outside this plan, so reported to the owner. Only library scripts and the styles of the closed video player differ; 112 screenshots identical (2027-01-02)

## 3. New major versions, one at a time

- [x] 3.1 `@astrojs/vercel` 12, then the checks and 2.4; also compare `.vercel/output/config.json` with the one before. Result: 12.0.3; the checks pass except the `glob` audits; `config.json` and the pages are the same, apart from the file name of one shared drawing; 112 screenshots identical (2027-01-02)
- [x] 3.2 `@vercel/speed-insights` 2, then the checks and 2.4; also check in the built script that the address is still `/_vercel/speed-insights/script.js`. A new address or request stops this step: the owner decides. Result: 2.1.1; the same address and attributes, apart from the version number; five pages ask for the same addresses as before. The checks pass except the `glob` audits; one unit test lost its connection to its own test server, and a full rerun passed; 112 screenshots identical (2027-01-02)
- [ ] 3.3 `sass-embedded` 2, then the checks and 2.4; compile `src/style/style.scss` directly with the warnings on, because the build hides them (`vite.logLevel` is `silent`). Tried on 2027-01-02 with 2.3.0: no warning, the same styles and pages, and the checks up to the browser tests pass except the `glob` audits. Put back, because Vite 8.4.6 accepts only `sass-embedded` 1; the owner decides
- [x] 3.4 `stylelint` 18 with `stylelint-config-standard-scss` 18, and the removed rule out of `.stylelintrc.json`; then `pnpm lint:css`, the checks and 2.4. A rule that reports something new is fixed in the styles, never switched off. Result: 18.3.0 and 18.0.0; the other 102 rules are unchanged, the new `selector-no-deprecated` reports nothing, and a bad style is still caught; all 171 built files are the same as after 3.2; the checks pass except the `glob` audits; 112 screenshots identical to the ones of 1.1 (2027-01-02)

## 4. Close

- [x] 4.1 `pnpm outdated` lists only what the proposal leaves out. Result: `@fission-ai/openspec`, `sass-embedded` and `typescript` (2027-01-02)
- [x] 4.2 `pnpm exec openspec validate package-updates-january-2027 --strict`, a state file, and the report
