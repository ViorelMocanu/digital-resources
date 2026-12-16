---
state_id: 2026-12-16-1307-security-roundup
created: 2026-12-16T13:07+02:00
trigger: pause-point
task: OpenSpec change runtime-node26-pnpm11 (owner decisions 1A, 2A, 3A of 2026-12-16): delete the Pentest-Tools workflow, Node 26, pnpm 11.29.1
agent: Claude Code, claude-opus-5-5, in T3 Code
branch: main
head: 226b6fa (pushed; main equals origin/main at 12:40)
working_tree: see section 12; mid-way through section 3 of the change's tasks
supersedes: 2026-12-16-1240-security-roundup
---

# State: Node 26 done, pnpm 11 half done (2026-12-16 13:07)

## 1. Resume here

Status: tasks 1.1 and 2.1 to 2.3 of `openspec/changes/runtime-node26-pnpm11/tasks.md` are done and verified. Section 3 (pnpm 11.29.1) is applied but NOT yet checked: `packageManager` is `pnpm@11.29.1`, settings moved, lockfile regenerated, `vercel.json` installCommand updated to 11.29.1. The last command, `pnpm ignored-builds`, said "no node_modules found" and was not followed up.

Exact next steps:

1. `pnpm install --frozen-lockfile --ignore-scripts` (pnpm 11.29.1 is active through packageManager), then `pnpm ignored-builds`, to see which packages have install scripts (expect sharp, esbuild, maybe sass-embedded, @parcel/watcher). Vercel runs install scripts; pnpm 11 may fail on unapproved builds. Decide with the owner's rule "packages whose install scripts must run are allowed by name": the site builds without any install script (lesson L-001, `--ignore-scripts` in CI), so the likely answer is to list them as not built (pnpm 11 `allowBuilds` with false, or the equivalent setting; check `pnpm help` or pnpm.io/settings for the exact key before writing it).
2. Run task 3.3: `pnpm audit`, `pnpm audit --prod`, `pnpm audit:bulk`, `pnpm verify`, `pnpm build`, compare `.vercel/output/static` with `tmp/upgrade/base-static` (normalize `/_astro/<name>.CpLfI9HW.svg` to one name: the icon is the same bytes under a name that changes between builds), `pnpm test:e2e` (about 55 s; run in the foreground with a 300 s timeout).
3. `test/nodeVersion.test.ts` must pass (it ties vercel.json installCommand to packageManager). `scripts/lib/pnpm-overrides.test.ts` must pass (catalog support added).
4. Tick tasks 3.1 to 3.3 with receipts (3.1's baseline is `tmp/upgrade/base-static`, built at 226b6fa content). Add the 'astro' catalog and shamefullyHoist to the proposal's What Changes if missing.
5. `pnpm exec openspec validate runtime-node26-pnpm11 --strict`.
6. Report to the owner with a commit message checked by commitlint (type and scope: for example `build(deps): move to node 26 and pnpm 11 and drop the pentest scan`), the /simplify reminder, and the owner steps of section 9.

```text
Read docs/state/2026-12-16-1307-security-roundup.md in the digital-resources repository (AGENTS.md first).
You continue OpenSpec change runtime-node26-pnpm11 as the controller: finish section 3 (pnpm 11.29.1) by following
section 1's numbered steps, then report. No git writes; the owner commits and pushes and changes Vercel settings.
Install only with pnpm install --frozen-lockfile --ignore-scripts. Do not touch other files.
```

## 2. Original request

Owner, 2026-12-16: "1.3 A / decisions: all A". That is: leave the stale Dependabot alerts 177 and 183 (GitHub index fault; optionally report to GitHub Support); decision 1A delete `.github/workflows/ptt-light-scan.yml`; 2A Node 26 now, alone, with a Vercel check; 3A pnpm 11.29.1 after Node 26, through an OpenSpec change.

## 3. Decisions made

- 2026-12-16, owner: 1.3 A, 1A, 2A, 3A (above). Earlier the same day: the security plan "all A except 5", 2.3 A (Snyk fix PRs off; owner's step), and F8, F9 and the PR clean-up done by the owner.
- 2026-12-16, agent within 2A: set `installCommand` in vercel.json proactively, because the 2026-11-16 snapshot records that a Vercel build on Node 26 used Vercel's own pnpm 9.15.9 (Node 26 has no corepack; `ENABLE_EXPERIMENTAL_COREPACK=1` is set in the Vercel project). The command is `npm exec --yes --package=<packageManager> -- pnpm install --frozen-lockfile`; a unit test keeps it equal to packageManager.
- 2026-12-16, agent within 3A: replace the deprecated `$astro` override with a catalog (`catalog:` block in pnpm-workspace.yaml, `"astro": "catalog:"` in package.json, override value `'catalog:'`), and extend the stale-override check to read the catalog (tests first). Move `shamefully-hoist` from .npmrc to `shamefullyHoist: true` in pnpm-workspace.yaml (pnpm 11 ignores it in .npmrc and rebuilt node_modules isolated, which broke `tsc` on `vite/client`). .npmrc keeps only a comment line.

## 4. Open decisions

- Install scripts under pnpm 11 (section 1 step 1): the agent applies the rule "allowed by name" from tasks.md 3.2; if the choice would let a script run that does not run today, ask the owner first.
- From before, still open: the simplify findings left for the owner (in-process launcher spelling tests, `defer` on `/analytics.js`, deleting `isAnalyticsHost` and two redundant tests, `!X!` not literal for git, a tool registry and an `unreadable` rule kind, data attributes for analytics); linkify-it refresh from 2026-12-21 ~22:50 and `'markdownlint-cli>markdown-it': '^15.1.0'` from 2026-12-22 ~02:20.

## 5. Plan

`openspec/changes/runtime-node26-pnpm11/` (proposal.md, tasks.md, specs/core-platform/spec.md) holds the plan; validated with `--strict` (one INFO: archive would refuse MODIFIED because phase-2's spec is not archived, as for every change here).

## 6. Facts established

- Node 26 step (verified 2026-12-16): `test/nodeVersion.test.ts` failed first (received `^24.16.0`; no installCommand), then 4 of 4 passed; `pnpm verify` pass (1,923 passed, 1 skipped, 0 lint warnings); `pnpm build` 56 pages, identical to `tmp/upgrade/base-static` once the icon name is normalized; `pnpm test:e2e` 131 passed, 2 skipped. All on pnpm 10.34.10 and local Node 26.12.1.
- pnpm 11.29.1 (verified): installs from the pnpm 10 lockfile, passes its supply-chain check; warned about `$` overrides (fixed) and the hoist change (fixed). After the catalog the lockfile stays `lockfileVersion: '9.0'`, gains a `catalogs:` section, and every package version is unchanged; only peer suffixes `(supports-color@10.2.2)` were added (verified by diffing package keys).
- `scripts/lib/pnpm-overrides.test.ts`: the three new catalog tests failed first, then 21 of 21 passed (before the workspace switch to `catalog:`; the repository test now passes the catalog).
- Local store warning under pnpm 11 (store on another drive) is local only.
- Vercel facts and the alert-index fault: as in the superseded snapshot 2026-12-16-1240 (Vercel lists Node 26.x; reports on pnpm detection conflict; alerts 177 and 183 read `fixed` yet `?state=open` returns them).

## 7. Subagent and external research results

None new since 2026-12-16-1240 (web search summaries there).

## 8. Owner context and preferences

The owner commits and pushes; agents never change hosted settings. Options on one HTML page, recommended first as A. No emojis.

## 9. Pending owner actions

1. Before pushing this change: remove `ENABLE_EXPERIMENTAL_COREPACK` from the Vercel project (Settings > Environment Variables), since Node 26 has no corepack and vercel.json now installs the pinned pnpm.
2. After the push: read the production build log (previews are skipped by the project's ignored-build step) for Node 26 and pnpm 11.29.1; a failed build leaves the previous deploy live.
3. Snyk: turn off automatic fix and upgrade PRs, keep the check (2.3 A).
4. Update the PC to Node 26.15.0 (local is 26.12.1; engines now `^26.15.0`, so pnpm warns until then).
5. Commit the state snapshots (two from 11:56 and 12:40, this one) and their index rows.

## 10. Caveats and unverified claims

- How Vercel's build image runs `npm exec` on Node 26, and whether removing the corepack variable is needed or harmful: unverified until the production log is read.
- pnpm 11 install-script behaviour on Vercel: unverified (section 1 step 1).
- `@types/node` stays at 24.19.2 (transitive only; no direct dependency to raise without adding one).

## 11. Suggested skills for the next session

`openspec-apply-change` to finish the tasks; `simplify` before the commit.

## 12. Files written or changed in this session

Uncommitted, this change: deleted `.github/workflows/ptt-light-scan.yml`; `.nvmrc` (26); `package.json` (engines `^26.15.0`, packageManager `pnpm@11.29.1`, astro `catalog:`); `vercel.json` (installCommand); `.npmrc` (comment only); `pnpm-workspace.yaml` (shamefullyHoist, catalog, override `catalog:`); `pnpm-lock.yaml`; `test/nodeVersion.test.ts`; `scripts/lib/pnpm-overrides.ts` (readBlock, readCatalog, catalog values); `scripts/lib/pnpm-overrides.test.ts`; `openspec/changes/runtime-node26-pnpm11/` (3 files). Uncommitted, state: `docs/state/2026-12-16-1156-security-roundup.md` (staged by the owner), `docs/state/2026-12-16-1240-security-roundup.md`, this file, `docs/state/README.md` rows. Scratch: `tmp/upgrade/` (base-static, lock-pnpm10.yaml, logs, decisions.html).
