---
state_id: 2026-12-31-0540-package-updates
created: 2026-12-31T05:40+02:00
trigger: pause-point
task: The package updates of 2027-01-02, chosen by the owner and written down as an OpenSpec change
agent: Claude Code, claude-opus-5-6, in T3 Code
branch: main
head: 5c20dd2
working_tree: the files of section 12, uncommitted
supersedes: 2026-12-30-2227-pnpm-10-leftovers
---

# State: the package updates are planned for 2 January (2026-12-31 05:40)

## 1. Resume here

Status: the owner chose option A of the snapshot before this one. No package has changed yet. The work starts with the T3 task of 2027-01-02, 10:00 (Bucharest).

```text
Read AGENTS.md, docs/state/2026-12-31-0540-package-updates.md and the OpenSpec change package-updates-january-2027 in the
digital-resources repository. Not before 2027-01-02 10:00 (Bucharest): carry out its tasks in order, and tick each one when
it is verified. No exception to the seven-day wait, no git writes, nothing on GitHub. An audit finding other than minimatch,
or a new request in the visitor's browser, goes to the owner first.
```

## 2. Original request

2026-12-30, the owner: "are all the packages up to date?" 2026-12-31, the owner: "A".

## 3. Decisions made

- 2026-12-31, owner (A): on 2027-01-02 every update inside the allowed ranges together with minimatch, then `@astrojs/vercel` 12, `@vercel/speed-insights` 2, `sass-embedded` 2 and `stylelint` 18 with its config, one at a time, with the pages compared each time. TypeScript 7, OpenSpec 2 and pnpm 12 wait. The other options were only the updates inside the ranges (B) and only minimatch (C).
- 2026-12-31, agent: the plan is an OpenSpec change, as `AGENTS.md` asks for more than a small fix.

## 4. Open decisions

None.

## 5. Plan

`openspec/changes/package-updates-january-2027/tasks.md`.

## 6. Facts established

All verified on 2026-12-31.

- `pnpm update --depth Infinity --lockfile-only --ignore-scripts` resolves in a scratch copy: 289 new package versions, 312 gone. The registry shows no install script for any of the 289. pnpm rewrites `pnpm-workspace.yaml` with another indentation, so Prettier has to run on it.
- That update moves `@astrojs/astro2tsx` from 0.1.3 to 0.1.6. The `packageExtensions` entry names 0.1.3 and would stop applying; 0.1.6 names both `@emnapi` packages itself.
- `@vercel/speed-insights` 1.3.1 and 2.1.1 have no install script and, without settings, load the same script address as 1.0.12.
- `src/style/style.scss` compiles directly with 1.107.1 and every deprecation warning turned on: none. The snapshot before this one took "no warning" from the build, which hides them (`vite.logLevel` is `silent`); the result is the same.
- `stylelint` 18 has no `declaration-block-single-line-max-declarations`, which `.stylelintrc.json` uses.
- minimatch 11.0.25 to 11.0.27 are seven days old on 2027-01-02 at 03:36 (Bucharest) at the latest.

## 7. Subagent and external research results

None.

## 8. Owner context and preferences

The owner reads only the last message, hours later: short, in plain words, every open decision explained with "A (recommended)" first.

## 9. Pending owner actions

- Delete `ENABLE_EXPERIMENTAL_COREPACK` in the Vercel project if it is still there, and read the production build log for Node 26 and pnpm 11.29.1.

## 10. Caveats and unverified claims

- `pnpm audit` and `pnpm audit --prod` fail with GHSA-p9q2-3w37-w9wr (minimatch 11.0.12) until the update. CI stops there.
- The new versions were resolved and partly read, not installed or built.
- `engines.pnpm` in `package.json` still allows pnpm 10; it waits for what Vercel's log shows.
- Known warning, unchanged: eslint-plugin-jsx-a11y 6.10.2 officially supports ESLint only up to 9; there is no newer version.

## 11. Suggested skills for the next session

None.

## 12. Files written or changed in this session

- New: `openspec/changes/package-updates-january-2027/` (`proposal.md`, `tasks.md`, `.openspec.yaml`), this file.
- Changed: `docs/state/README.md` (one row).
