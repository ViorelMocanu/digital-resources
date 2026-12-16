# Tasks

Every change of a requirement lists its test first.

## 1. Pentest-Tools scan

- [x] 1.1 Delete `.github/workflows/ptt-light-scan.yml` (owner, 2026-12-16, 1A). Check: no other file names it; the two other workflows remain (2026-12-16)

## 2. Node 26

- [x] 2.1 Separate step, with the reason: `test/nodeVersion.test.ts` pinned `^24.16.0`; the owner changed the requirement to Node 26. The test changed to `^26.15.0`. Check: it failed first (received `^24.16.0`) (2026-12-16)
- [x] 2.2 Test first: `vercel.json` has an `installCommand` that runs the exact `packageManager` pnpm with a frozen lockfile. Then `vercel.json`. Check: the test failed first (no `installCommand`), then 4 of 4 passed (2026-12-16)
- [x] 2.3 `.nvmrc` to `26`, `engines.node` to `^26.15.0`. Check: the tests of 2.1 and 2.2 pass; `pnpm verify`, `pnpm build` and `pnpm test:e2e` pass; the built HTML matches the build before the change. Result: `pnpm verify` pass (1,923 passed, 1 skipped, 0 lint warnings), `pnpm build` 56 pages, identical to the build before once one icon name (same bytes) is normalized, `pnpm test:e2e` 131 passed, 2 skipped (2026-12-16)

## 3. pnpm 11

- [x] 3.1 Baseline build kept for the comparison: the static output of the build at `226b6fa`, kept outside the repository's tracked files (2026-12-16)
- [x] 3.2 `packageManager` to `pnpm@11.29.1`; settings pnpm 11 ignores in `.npmrc` move into `pnpm-workspace.yaml`; packages whose install scripts must run are allowed by name. Done: `shamefullyHoist: true` moved (without it pnpm 11 builds an isolated `node_modules` and `pnpm typecheck` cannot find `vite/client`); `.npmrc` keeps one comment line; the `$astro` override value, which pnpm 11 deprecates, became a `catalog:` entry, and the stale-override check reads the catalog (its three new tests failed first, then 21 of 21 passed). No install script has to run: the one in the tree, from `@vercel/speed-insights`, only prints a hint for Next.js projects, so `allowBuilds` names it as `false`. Check: an install that runs scripts, in a scratch copy without the root `husky` script, failed with `ERR_PNPM_IGNORED_BUILDS` for `@vercel/speed-insights@1.0.12` before that line and exited 0 from a clean folder after it (2026-12-16)
- [x] 3.3 Check: `pnpm install --frozen-lockfile --ignore-scripts`, `pnpm audit` (all and prod), `pnpm audit:bulk`, `pnpm verify`, `pnpm build`, `pnpm test:e2e`; the built HTML matches 3.1. Result, on pnpm 11.29.1 and Node 26.15.0: the install passes pnpm's lockfile supply-chain check and changes no package version (only peer suffixes and a `catalogs` section in the lockfile); both audits report no known vulnerabilities; `pnpm audit:bulk` reports no advisory in 623 versions of 545 production packages; `pnpm verify` pass (1,926 passed, 1 skipped, 0 lint errors or warnings); `pnpm build` 56 pages, the same 163 files as 3.1, and all 69 text files identical once the one icon name (same bytes) is normalized; `pnpm test:e2e` 131 passed, 2 skipped (2026-12-16)
- [x] 3.4 `README.md` names Node 26.15 and pnpm 11 as the minimum versions (2026-12-16)

## 4. Owner

- [ ] 4.1 Remove `ENABLE_EXPERIMENTAL_COREPACK` from the Vercel project, then push.
- [ ] 4.2 Read the production build log: Node 26 and the pinned pnpm.
