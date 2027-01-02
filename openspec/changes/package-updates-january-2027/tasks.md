# Tasks

Not before 2027-01-02 10:00 (Bucharest). Every step keeps a copy of `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` and any other file it changes from before it in `tmp/`, because git is read-only here. A major version that still fails after three attempts goes back to that copy and into the report; the next step carries on.

"The checks" are: `pnpm install --frozen-lockfile --ignore-scripts`, `pnpm audit`, `pnpm audit --prod`, `pnpm verify`, `pnpm build` and `pnpm test:e2e`, then the comparison with the build before the step: the same HTML and styles apart from what the proposal names, and screenshots of every page at 390 and 1440 pixels when the HTML, the styles or a script differ.

## 1. Baseline

- [ ] 1.1 Keep the build from before the change in `tmp/compare/package-updates-january-2027/before`; check: built at the current commit

## 2. Inside the ranges

- [ ] 2.1 Raise the four `minimatch` overrides to `^11.0.25` and correct the comment above them; remove the `allowBuilds` entry of `@vercel/speed-insights` and correct its comment. The `packageExtensions` entry of `@astrojs/astro2tsx@0.1.3` goes after 2.2, if the lockfile then holds 0.1.4 or later; `pnpm typecheck` is its check, because `astro check` crashed without it
- [ ] 2.2 `pnpm update --depth Infinity --lockfile-only --ignore-scripts`, then `pnpm exec prettier --write pnpm-workspace.yaml` (pnpm rewrites that file with another indentation). Tried in a scratch copy on 2026-12-31, without 2.1: it resolves, with 289 new package versions and 312 gone. Check: `package.json` has no new major version, and a read-only diff shows that every comment of `pnpm-workspace.yaml` is still there
- [ ] 2.3 `actions/setup-node` to 7.2.0 in `.github/workflows/ci.yml`, by the full commit of that tag
- [ ] 2.4 No new package version has an install script. Check: the registry data of every new version (none of the 289 had one on 2026-12-31), again after each major version below
- [ ] 2.5 The checks

## 3. New major versions, one at a time

- [ ] 3.1 `@astrojs/vercel` 12, then the checks and 2.4; also compare `.vercel/output/config.json` with the one before
- [ ] 3.2 `@vercel/speed-insights` 2, then the checks and 2.4; also check in the built script that the address is still `/_vercel/speed-insights/script.js`. A new address or request stops this step: the owner decides
- [ ] 3.3 `sass-embedded` 2, then the checks and 2.4; compile `src/style/style.scss` directly with the warnings on, because the build hides them (`vite.logLevel` is `silent`)
- [ ] 3.4 `stylelint` 18 with `stylelint-config-standard-scss` 18, and the removed rule out of `.stylelintrc.json`; then `pnpm lint:css`, the checks and 2.4. A rule that reports something new is fixed in the styles, never switched off

## 4. Close

- [ ] 4.1 `pnpm outdated` lists only what the proposal leaves out
- [ ] 4.2 `pnpm exec openspec validate package-updates-january-2027 --strict`, a state file, and the report
