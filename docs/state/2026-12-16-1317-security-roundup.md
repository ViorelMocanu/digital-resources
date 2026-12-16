---
state_id: 2026-12-16-1317-security-roundup
created: 2026-12-16T13:17+02:00
trigger: handoff
task: OpenSpec change runtime-node26-pnpm11 (owner decisions 1A, 2A, 3A of 2026-12-16), all agent tasks done
agent: Claude Code, claude-opus-5-5, in T3 Code
branch: main
head: 226b6fa (pushed)
working_tree: uncommitted change runtime-node26-pnpm11 plus three state snapshots; see section 12
supersedes: 2026-12-16-1307-security-roundup
---

# State: Node 26 and pnpm 11 done and checked, waiting on the owner (2026-12-16 13:17)

## 1. Resume here

Status: every agent task of `openspec/changes/runtime-node26-pnpm11/tasks.md` (1.1, 2.1 to 2.3, 3.1 to 3.4) is ticked with receipts. Only the owner's tasks 4.1 and 4.2 remain. Nothing is committed.

Next steps belong to the owner (section 9). An agent picking this up has nothing to do until the owner reports the production build log; if that build fails, read the log the owner pastes and fix the cause in this change.

```text
Read docs/state/2026-12-16-1317-security-roundup.md in the digital-resources repository (AGENTS.md first).
OpenSpec change runtime-node26-pnpm11 is done on the agent side. Wait for the owner's report of the Vercel
production build log (tasks 4.1 and 4.2); if it failed, diagnose from that log. No git writes.
```

## 2. Original request

Owner, 2026-12-16: "1.3 A / decisions: all A": leave the stale Dependabot alerts 177 and 183; delete the Pentest-Tools workflow; Node 26 now; pnpm 11.29.1 after it, through an OpenSpec change.

## 3. Decisions made

As in 2026-12-16-1307, plus:

- 2026-12-16, agent within 3A: `allowBuilds: { '@vercel/speed-insights': false }` in pnpm-workspace.yaml. pnpm 11's `strictDepBuilds` (on by default) fails an install that runs scripts on any dependency script the list does not name, and Vercel's install runs scripts. The only such script in the tree is that package's postinstall, which reads `.env` files to print a Next.js hint. Reproduced: `ERR_PNPM_IGNORED_BUILDS` before, exit 0 after (scratch copy without the root husky script).
- 2026-12-16, agent: `README.md` minimum versions changed to Node 26.15 and pnpm 11 (they named 24.16 and 10).

## 4. Open decisions

- None in this change. Still open from before: the simplify findings left for the owner, the linkify-it refresh from 2026-12-21 ~22:50 and the markdown-it override from 2026-12-22 ~02:20 (see 2026-12-16-1307 section 4).
- Not done: a `docs/change-log.md` entry for this upgrade; add one if the owner counts it as a milestone.

## 5. Plan

The change folder is the plan; `pnpm exec openspec validate runtime-node26-pnpm11 --strict` reports valid (the usual INFO about phase-2's unarchived spec).

## 6. Facts established

Verified 2026-12-16 on pnpm 11.29.1 and Node 26.15.0, with the tree as in section 12:

- `pnpm install --frozen-lockfile --ignore-scripts`: passes the lockfile supply-chain check; no package version changed against the pnpm 10 lockfile.
- `pnpm audit` and `pnpm audit --prod`: no known vulnerabilities. `pnpm audit:bulk`: no advisory in 623 versions of 545 production packages.
- `pnpm verify`: pass (1,926 passed, 1 skipped; eslint 0 errors, 0 warnings; harness mirrors fresh; Prettier clean). The first run failed only on Prettier wrapping of `staleOverrides`' signature, fixed with `prettier --write`.
- `pnpm build`: 56 pages; the same 163 files as the baseline at 226b6fa, all 69 text files identical after normalizing the one icon name.
- `pnpm test:e2e`: 131 passed, 2 skipped.
- Commit message below passes `pnpm exec commitlint --edit`.

## 7. Subagent and external research results

pnpm docs (pnpm.io/settings/build and the 11.0 release notes, read through Context7): `allowBuilds` is a map from package matcher to boolean and replaces `onlyBuiltDependencies` and its siblings, which pnpm 11 removed; unlisted builds fail the install with `ERR_PNPM_IGNORED_BUILDS` while `strictDepBuilds` is true (the default).

## 8. Owner context and preferences

Unchanged: the owner commits and pushes and changes hosted settings; options on one HTML page, recommended first.

## 9. Pending owner actions

1. Remove `ENABLE_EXPERIMENTAL_COREPACK` from the Vercel project, then commit and push (task 4.1).
2. Read the Vercel production build log: Node 26.x, the `npm exec ... pnpm@11.29.1` install, no `ERR_PNPM_IGNORED_BUILDS` (task 4.2).
3. Snyk: automatic fix and upgrade PRs off (2.3 A).
4. Suggested commit message (checked):

```text
build: move to node 26 and pnpm 11 and remove the pentest-tools scan

- Node 26.15 in .nvmrc and engines; vercel.json installs the exact pnpm of packageManager,
  since Node 26 on Vercel has no corepack, and a unit test keeps the two equal
- pnpm 11.29.1: shamefullyHoist moves from .npmrc to pnpm-workspace.yaml, allowBuilds turns
  off the one install script in the tree, and the astro override uses a catalog entry,
  which the stale-override check now reads
- delete the Pentest-Tools light scan workflow
- README names the new minimum versions
- OpenSpec change runtime-node26-pnpm11 and the security round-up state snapshots
```

## 10. Caveats and unverified claims

- Unverified: Vercel's behaviour with the custom `installCommand` on Node 26 (it runs `npm exec`, which agents may not run locally), and whether the corepack variable would interfere if left in place.
- CI (GitHub Actions) reads `.nvmrc` and `packageManager` through pnpm/action-setup; not run for this tree yet (it runs on the owner's push).

## 11. Suggested skills for the next session

`simplify` before the commit (base: 226b6fa, the seventh run's commit).

## 12. Files written or changed in this session

Uncommitted: deleted `.github/workflows/ptt-light-scan.yml`; `.nvmrc`; `.npmrc`; `package.json`; `pnpm-lock.yaml`; `pnpm-workspace.yaml`; `vercel.json`; `README.md`; `test/nodeVersion.test.ts`; `scripts/lib/pnpm-overrides.ts` and its test; `openspec/changes/runtime-node26-pnpm11/` (3 files); state snapshots 2026-12-16-1156 (staged), -1240, -1307, this file, and `docs/state/README.md` rows. Scratch: `tmp/upgrade/` (baseline build, logs, commit-msg.txt), `tmp/pnpm11-check/` (scratch install copy, node_modules removed).
