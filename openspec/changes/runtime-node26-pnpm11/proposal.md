# Runtime: Node 26 and pnpm 11, and no more Pentest-Tools scan

## Why

The owner chose these on 2026-12-16 (decisions 1A, 2A and 3A of the follow-up page to the December security round-up).

- Node 26 has been the Active LTS line since 2026-10-28; Node 24, which the site was pinned to on 2026-11-16, entered maintenance on 2026-10-20. The pin to 24 was there only because Vercel's Node 26 has no corepack, and corepack was what made Vercel install the pnpm that `packageManager` names. On 2026-11-16 a build on Node 26 used Vercel's own pnpm 9.15.9 instead (owner's screenshots).
- pnpm 11 is the current line two of the owner's other sites moved to in the same round-up. pnpm 10.34.10 has no known advisory, but the gap grows with each major.
- The Pentest-Tools light scan ran a container built from an unpinned image on every push to `main`, and its findings (three low CSP notes) never led to a change. The owner wants it gone.

## What Changes

1. `.github/workflows/ptt-light-scan.yml` is deleted (owner, 2026-12-16, 1A). Its past runs stay in the Actions history.
2. Node 26: `.nvmrc` holds `26` and `engines.node` is `^26.15.0` (26.15.0, 2026-12-07, is a security release). CI reads `.nvmrc`, Vercel reads the major from `engines.node`.
3. Vercel installs with the exact pnpm that `packageManager` names, through `installCommand` in `vercel.json`, because Node 26 has no corepack. A unit test keeps the two versions equal.
4. pnpm 11.29.1, in a second step after the Node change is checked: settings that pnpm 11 no longer reads from `.npmrc` move into `pnpm-workspace.yaml` (`shamefullyHoist`); `allowBuilds` decides every install script in the tree, because pnpm 11 stops an install on one it does not name; the overrides stay, and the one that used the `$astro` form, which pnpm 11 deprecates, refers to a `catalog:` entry instead, which the stale-override check now reads. `README.md` names the new minimum versions.

What does not change: the pages. The built HTML is compared with the build before each step.

## Impact

- Files: `.nvmrc`, `package.json`, `vercel.json`, `test/nodeVersion.test.ts`, `pnpm-workspace.yaml`, `.npmrc`, `pnpm-lock.yaml`, `scripts/lib/pnpm-overrides.ts` and its test, `README.md`, the deleted workflow, and this change's spec delta of `core-platform` (the "Declared runtime" scenario).
- Owner steps: remove `ENABLE_EXPERIMENTAL_COREPACK` from the Vercel project before the push (Node 26 has no corepack to enable); after the push, read the production build log for Node 26 and the pinned pnpm. Preview builds are skipped by the project's ignored-build step, so the first real check is the production deploy; a failed build leaves the previous deploy live.
- Unverified until that log is read: how Vercel's build image behaves on Node 26 with a custom install command.
