---
state_id: 2026-12-16-1240-security-roundup
created: 2026-12-16T12:40+02:00
trigger: pause-point
task: December 2026 security follow-ups; waiting on the owner's choice for the Pentest-Tools scan, Node 26 and pnpm 11 or 12
agent: Claude Code, claude-opus-5-5, in T3 Code
branch: main
head: 226b6fa
working_tree: docs/state/2026-12-16-1156-security-roundup.md and this file (new), docs/state/README.md (index rows)
supersedes: 2026-12-16-1156-security-roundup
---

# State: December security follow-ups, waiting on three decisions (2026-12-16 12:40)

## 1. Resume here

Status: the security update (`081af7b`) is pushed and CI on main passed; the seventh simplify run is committed as `226b6fa` (pushed or not: unverified at this time; it was ahead 1 at 11:50). The owner reported on 2026-12-16 that they did 1.1 (push), 1.2 (F9: Cloudflare token and four secrets), 2.1 (closed the 18 bot PRs) and 2.2 (F8: read-only default token), and chose 2.3 A (turn off Snyk's fix PRs, keep its check; the owner's own step). No agent work is running.

The agent showed a decision page (scratch copy at `tmp/upgrade/decisions.html`, gitignored) and is waiting for a reply such as "1A, 2A, 3A". Next action: act on that reply as section 4 describes.

```text
Read docs/state/2026-12-16-1240-security-roundup.md in the digital-resources repository (and AGENTS.md first).
You are the controller for the December 2026 security follow-ups. The owner owns every git write, push, GitHub,
Vercel, Cloudflare and Snyk setting. No git writes. Your next action: if the owner has answered decisions 1 to 3
in section 4, carry out the chosen options in this order: Pentest-Tools workflow, then Node, then pnpm (pnpm
through a new OpenSpec change), running the project's full checks after each and reporting with receipts.
If the owner has not answered, ask them for "1A, 2A, 3A" or their own choice, showing section 4.
```

## 2. Original request

On 2026-12-16 the owner, after the security fixes and the seventh simplify run:

- "done 1.1, 1.2, 2.1, 2.2 (btw how does this help?)"
- "1.3 they appear fixed but are still here" (Dependabot alerts 177 and 183, with a screenshot showing #177 as Fixed)
- "2.3 A"
- "can we upgrade the repo node version to latest or something more recent? same for pnpm?"
- "disable pentest action completely"

Earlier in the session: the read-only security audit, then the approved fixes ("all A except 5"), then `/simplify since the last simplify run in this repo` (section 12 of the superseded snapshot, and below).

## 3. Decisions made

- 2026-12-16, owner: the approved security plan "all A except 5", with pnpm 10.34.10 as the only age exception and tar removed through an override.
- 2026-12-16, owner: 2.1 done (18 outdated bot PRs closed), 2.2 done (F8), 2.3 A (Snyk fix PRs off, check kept; owner's step).
- 2026-12-16, agent: alerts 177 and 183 are a GitHub index fault (section 6); recommended leaving them or reporting them to GitHub Support.

## 4. Open decisions

Shown to the owner on 2026-12-16 at 12:40, recommended option first:

- Decision 1, Pentest-Tools scan "disable completely". A (recommended): delete `.github/workflows/ptt-light-scan.yml` (the only file that references it; deletion needs the owner's yes, which choosing A gives) and add a change-log line. B: keep the file, manual runs only. C: disable it in the GitHub Actions UI (owner's step).
- Decision 2, Node. A (recommended): Node 26 now, alone: `.nvmrc` 26, `engines.node` `^26.15.0`, update `test/nodeVersion.test.ts` to the new requirement (it pins `^24.16.0` and the .nvmrc major on purpose; changing it follows a new owner requirement, as a separate step), `@types/node` to 26 (locked 24.19.2), a small OpenSpec entry, full checks; then the owner pushes a branch and reads the Vercel preview build log for Node 26 and pnpm 10.34.x. If Vercel picks another pnpm, set its Install Command to install the pinned pnpm. B: Node 26 together with pnpm 11. C: stay on Node 24.
- Decision 3, pnpm. A (recommended): pnpm 11.29.1 after Node 26, through an OpenSpec change: move `shamefully-hoist` from `.npmrc` into `pnpm-workspace.yaml`, add a build-script allow list (check husky, sharp, esbuild), keep the overrides; frozen install, audit, verify, build, browser tests, compare built HTML; the owner checks a Vercel preview log. B: straight to pnpm 12 (also catalogs in place of the `$astro` override; 12.29.0 is 7 days old only on 2026-12-17). C: stay on 10.34.10.
- Still open from before: the simplify findings left for the owner (in-process launcher spelling tests, `defer` on `/analytics.js`, deleting `isAnalyticsHost` and two redundant tests, `!X!` as not literal for git, a tool registry and an `unreadable` rule kind, data attributes for analytics); linkify-it refresh from 2026-12-21 ~22:50 and the markdown-it override `'markdownlint-cli>markdown-it': '^15.1.0'` from 2026-12-22 ~02:20.

## 5. Plan

After the owner's reply: decision 1 first (one file), then Node (decision 2), then pnpm (decision 3), each as its own reviewable change with its checks. No plan file outside the repository.

## 6. Facts established

- Node release data (verified 2026-12-16 from nodejs.org/dist/index.json and the nodejs/Release schedule.json): 26.15.0 (2026-12-07, security release, LTS "Lithium"; v26 Active LTS since 2026-10-28, maintenance from 2027-10-20, end 2029-04-30); 24.24.0 (2026-12-07, "Krypton"; v24 maintenance since 2026-10-20, end 2028-04-30); 22.24.0.
- pnpm (verified from the npm registry): latest 12.29.0 (2026-12-10), latest-11 11.29.1 (2026-12-10, engines node >=22.13), latest-10 10.34.10; 12.0.0 published 2026-08-26.
- Why Node 24 was pinned (historical, commit `f1871bf`, 2026-11-16): Vercel turns an open engines range into the newest Node it offers (26), which ships no corepack, and the Vercel build relied on corepack to honour `packageManager`; `test/nodeVersion.test.ts` pins `^24.16.0` and the .nvmrc major.
- Vercel and Node 26 (unverified, web search 2026-12-16): Vercel's docs list 26.x, 24.x and 22.x with 26.x the default for new projects; the major comes from `engines.node`. Without corepack, reports say Vercel picks pnpm by lockfile version (v9: pnpm 9 or 10) unless corepack is on; reports on `ENABLE_EXPERIMENTAL_COREPACK` conflict. Only a preview build log settles it.
- pnpm 11 and 12 (unverified, web search; pnpm.io/migration named as the primary source): settings moved to `pnpm-workspace.yaml`; unapproved build scripts are an error; 12 is a Rust rewrite of the install engine with few breaking changes and deprecates `$` overrides in favour of catalogs. Vercel's package-manager docs list pnpm 6 to 12; detection reports conflict.
- Local checks already pass on Node 26.12.1 (verified throughout this session: verify, build, browser tests).
- Dependabot alerts 177 and 183 (verified with `gh api`, 2026-12-16 ~12:30): each reads `state: fixed`, `fixed_at` 2026-11-16T17:44:04Z, yet `?state=open` returns both and `?state=fixed` returns neither. A fixed alert has no Dismiss button. Code scanning and secret scanning: 0 open.
- Only `.github/workflows/ptt-light-scan.yml` references the Pentest-Tools scan (verified by grep, state files aside).

## 7. Subagent and external research results

- Web searches on 2026-12-16 (standard tool, extended mode): Vercel Node versions; Vercel and pnpm 11/12 detection; pnpm 12 migration; Vercel, Node 26 and corepack. Summaries are in section 6, all unverified against live Vercel builds. Sources named there: vercel.com/docs/functions/runtimes/node-js/node-js-versions, vercel.com/docs/package-managers, vercel/vercel issue 17434 and PR 17450, pnpm.io/migration.
- The four simplify reviewers' findings stay in `tmp/simplify7/*.md` (gitignored); summary in the superseded snapshot and in docs/change-log.md.

## 8. Owner context and preferences

- The owner commits and pushes; agents never run git writes or change hosted settings.
- Options are shown on one HTML page with the recommended option first as A, lanes marked auto, manual and risk, and a comparison table.
- The owner prefers waiting a little after a push for bots to settle.

## 9. Pending owner actions

1. Reply to decisions 1 to 3 (section 4).
2. 2.3 A in Snyk: Settings > Integrations > GitHub > Edit settings, turn off automatic fix and upgrade PRs, keep the status check (menu names unverified).
3. Optional: report the stale alerts 177 and 183 to GitHub Support.
4. Commit the two state snapshots and the index rows: suggested message, commitlint passed for the first: `docs(state): record the december security round-up and the seventh simplify run`.

## 10. Caveats and unverified claims

- Whether `226b6fa` is pushed was not re-checked after 11:50.
- Everything about Vercel's Node 26 and pnpm 11/12 behaviour is from web reports, not a build.
- Turning Dependabot alerts off and on might rebuild the index but may drop history; unverified, not recommended.

## 11. Suggested skills for the next session

- `openspec-new-change` or `openspec-propose` for the pnpm change; `simplify` before the commit.

## 12. Files written or changed in this session

- Committed by the owner: the security change in `081af7b` (package.json, pnpm-lock.yaml, pnpm-workspace.yaml, scripts/lib/pnpm-overrides.test.ts, .github/workflows/ptt-light-scan.yml) and the simplify run in `226b6fa` (scripts/hooks/guard.ts, guard.test.ts, hook-config.test.ts, state-snapshot.mjs, scripts/lib/pnpm-overrides.ts, test/lockfileAdvisories.test.ts, src/utils/analyticsClient.ts, scripts/audit-bulk.ts, docs/change-log.md). Receipts for both: pnpm verify pass, pnpm build 56 pages, pnpm test:e2e 131 passed and 2 skipped.
- Uncommitted: `docs/state/2026-12-16-1156-security-roundup.md`, this file, and their rows in `docs/state/README.md`.
- Scratch (gitignored): `tmp/upgrade/` (release script, decision page), `tmp/simplify7/`, `tmp/sec/`.
