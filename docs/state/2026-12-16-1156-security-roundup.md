---
state_id: 2026-12-16-1156-security-roundup
created: 2026-12-16T11:56+02:00
trigger: pause-point
task: December 2026 security round-up for this repository (audit, approved fixes), then the seventh simplify run
agent: Claude Code, claude-opus-5-5, in T3 Code
branch: main
head: 226b6fa
working_tree: clean apart from this file and the index row in docs/state/README.md
supersedes: none
---

# State: December security round-up and the seventh simplify run (2026-12-16 11:56)

## 1. Resume here

Status: all agent work is done and committed by the owner. The security update (`081af7b`) is pushed and CI on main passed (verified with `gh api` on the ci.yml runs, 2026-12-16 ~11:50). The simplify commit `226b6fa` is not pushed yet (verified: `git status -sb` shows ahead 1). What is left is owner actions and owner decisions, listed in sections 4 and 9. No agent step is pending.

Next action for an agent: none unless the owner asks. From 2026-12-21 22:50 local, the linkify-it refresh and the markdown-it override (section 4, D4) become possible.

```text
Read docs/state/2026-12-16-1156-security-roundup.md in the digital-resources repository (and AGENTS.md first).
You continue the December 2026 security follow-ups as the controller. The agent work is finished; the owner owns
every git write, push, GitHub setting and PR action. Do not run git writes, do not touch GitHub or Cloudflare
settings, do not close PRs. Your next action: ask the owner which of the open decisions in section 4 to act on;
if it is on or after 2026-12-21 22:50 local time and the owner agrees, refresh linkify-it and add the markdown-it
override described in section 4 D4, then run pnpm audit, pnpm verify, pnpm build and pnpm test:e2e and report.
```

## 2. Original request

From the round-up controller thread (another T3 thread, which spoke for the owner), in two steps on 2026-12-16:

1. A read-only security audit of this public repository: pnpm audit, Dependabot alerts, open PRs, and the GitHub workflows for unsafe patterns (pull_request_target with a checkout of PR code, broad token permissions, untrusted input in run steps). Result written to the round-up's scratch folder outside the repository (path left out).
2. After the owner approved "all A except 5": apply F1 (pnpm 10.34.10) and F3 to F7, plus js-yaml 4.3.3, astro 7.4.14 and svgo's css-select 7; F2 as a removal of tar (`'@mapbox/node-pre-gyp>tar': '-'`), not a forced tar 8; vite to 8.3.7 or later (critical GHSA-p4f5-76q4-ffq7). F8 and F9 are owner steps only. No git writes; leave other uncommitted work untouched.

Then the owner ran `/simplify since the last simplify run in this repo`.

## 3. Decisions made

- 2026-12-16, owner: approve the plan "all A except 5"; take pnpm 10.34.10 although younger than 7 days (the only age exception); remove tar through an override; override css-what now. Decision 5 (closing bot PRs, GitHub settings) on hold.
- 2026-12-16, agent, within the approval: keep the `rollup@<4.59.0` override, because the project's stale-override test still counts it as needed (an optional peer asks for rollup in that range); remove `@vercel/nft>glob` (nft 1.11.22 asks for glob 14 itself); raise the four minimatch override floors to `^11.0.12`; raise package.json floors for astro (^7.4.14), @astrojs/markdown-remark (^7.3.10) and @astrojs/vercel (^11.0.22), the last two by `pnpm update`, to drop exact pins of @astrojs/internal-helpers 0.13.1.
- 2026-12-16, agent: the seventh simplify run reviews code only, documents and OpenSpec left out, as the sixth did; findings that delete or weaken tests, change what the guard allows, or reopen a recorded design decision are left for the owner.

## 4. Open decisions

- D1. Close 18 outdated bot PRs: Dependabot 368, 369, 372, 381; Snyk 373 to 376, 379, 380, 382 to 388, 390. A (recommended): close all now that CI is green. B: wait a few days.
- D2. F8: default workflow token read-only and Actions may not approve PRs (Settings > Actions > General > Workflow permissions). A (recommended): do it. B: leave it; every workflow sets its own narrow permissions today.
- D3. Snyk fix PRs alongside Dependabot. A (recommended): turn off Snyk's fix PRs, keep its check. B: keep both.
- D4. linkify-it 6.1.0 (2 high, dev only, under markdownlint-cli): refresh in range from 2026-12-21 ~22:50 local (6.1.2 published 2026-12-14 20:47 UTC). markdown-it 15.0.3 (1 medium): from 2026-12-22 ~02:20 local, needs `'markdownlint-cli>markdown-it': '^15.1.0'` because markdownlint-cli 0.50.x asks for ~15.0.3. A (recommended): both in one change after the 22nd.
- D5. Simplify findings left for the owner (from `tmp/simplify7/*.md`, gitignored): run most launcher spelling tests in process (about 27 s of the 41 s unit suite; lean yes); `defer` on the `/analytics.js` tag (lean yes; a unit test pins the tag); delete `isAnalyticsHost`, one duplicate e2e test and one redundant unit test (lean yes); read `!X!` as not literal in the cmd reading, closing the git gap in docs/agent/guardrails.md (lean yes); one tool registry and an `unreadable` rule kind in the guard (lean later); data attributes instead of classes for analytics (lean no, it reopens posthog-setup design.md).

## 5. Plan

None beyond sections 4 and 9. The round-up's FIX-PLAN lives in the controller thread's scratch folder; this repository's part of it (wave 1) is done.

## 6. Facts established

- pnpm audit, all and --prod: 35 findings (1 critical, 25 high, 9 moderate) before, none after (verified 2026-12-16 at the security change, and `pnpm audit:bulk`: no advisory in 623 versions of 546 production packages).
- Open Dependabot alerts: 34 before the push, 2 after (verified with `gh api`, 2026-12-16 ~11:50): 183 (tar, GHSA-r292-9mhp-454m) and 177 (brace-expansion, GHSA-3jxr-9vmj-r5cp). Both are fixed in the lockfile (tar is not installed; brace-expansion is at 1.1.22 and 5.1.4) and GitHub has marked them fixed since 2026-11-16, yet lists them as open (verified in the audit). They need a manual dismissal.
- CI on main at `081af7b`: success (verified). The Pentest-Tools light scan on `081af7b`: success (verified).
- Open PRs: 23 (verified).
- The pinned pnpm 10.33.2 had 18 advisories of its own (11 high, 7 medium), fixed from 10.34.5; the pin is now 10.34.10 (verified). CI's pnpm/action-setup reads the version from packageManager (verified in ci.yml).
- tar removal: @mapbox/node-pre-gyp 2.0.3 loads and @vercel/nft 1.11.22 traced 4,805 files with no tar on disk (verified with a smoke script). Unpacking an archive through node-pre-gyp was not tested; nothing here does it.
- svgo 4.1.0 works with css-select 7.0.0 and css-what 8.1.0 (verified with a smoke script).
- Build output after the security change: every page and every file outside `_astro/` byte-identical to the build before it, once the router script's hashed name and one icon name (same bytes) are normalized; the router script itself changed upstream in Astro 7.4.14 (verified by diff).
- The flatted advisory GHSA-2pmx-fqfh-7m9p in the round-up's extra list is a data error in the maintainers' advisory (range ">= 2.0.2", fix 3.5.0); 3.6.1 is installed (verified).
- glob 14.0.9 keeps one low advisory (GHSA-ph72-6qx5-m2gq), fixed only in glob 15, which @vercel/nft (^14.0.7) does not accept (verified).
- Which pnpm version Vercel builds with is unverified.
- `.github/workflows/*.yml` are not Prettier-clean, and the `pnpm format` glob does not reach `.github/` (verified; predates this work).

## 7. Subagent and external research results

- Seventh simplify run, four foreground reviewers on the same model, read-only, briefed from docs/agent/worker-brief.md: reuse (15 findings), simplification (15), efficiency (9), altitude (8). Their files are `tmp/simplify7/reuse.md`, `simplification.md`, `efficiency.md`, `altitude.md` (gitignored). The controller re-ran every check it relied on (section 12). The efficiency reviewer measured the unit suite at 41 s wall, guard.test.ts 32.3 s, of which the spawned entry-point block took 27.4 s (verified by that reviewer, not re-measured).

## 8. Owner context and preferences

- The owner commits and pushes; agents run read-only git only and never list git as a step.
- Options are shown with the recommended one first as A; decisions as a visual HTML page in T3 Code.
- The owner said of the bot PRs: wait a bit after the push, they might clear themselves.

## 9. Pending owner actions

1. Push `226b6fa` (the simplify commit). It runs CI and a Vercel production deploy; pages do not change.
2. F9: in the Cloudflare dashboard, delete the API token from October 2023 after checking nothing else uses it; then delete the Actions secrets CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_ACCOUNT_EMAIL and ASTRO_STUDIO_APP_TOKEN. No workflow on main uses them.
3. Dismiss Dependabot alerts 183 and 177 as inaccurate (section 6).
4. Decide D1 to D5.
5. Optional: check the Vercel build log for the pnpm version it uses.

## 10. Caveats and unverified claims

- Local checks ran on Node 26.12.1; the project and CI use Node 24. CI on main passed at `081af7b`.
- The Pentest-Tools action is pinned to a commit but builds from `pentesttoolscom/ptt-scan:latest`; F7 removed the checkout and the shell injection, but the image itself is not pinned.
- The openspec phase-2 proposal still says pnpm 10.33.2; left as a record of that phase.
- During the security fix no state file was written, because docs/state/README.md was part of other uncommitted work then. This file covers that session.
- The round-up controller's own files (fix brief, plan, results and fixes JSON) live outside the repository and are not copied here; this file holds what this repository needs.

## 11. Suggested skills for the next session

- `security-audit` for the next audit pass; `simplify` before the next commit.

## 12. Files written or changed in this session

Security change (committed by the owner in `081af7b`, verified):

- `package.json`: packageManager pnpm@10.34.10; astro ^7.4.14; @astrojs/markdown-remark ^7.3.10; @astrojs/vercel ^11.0.22.
- `pnpm-workspace.yaml`: tar removed under node-pre-gyp; cross-spawn ^7.1.2 under OpenSpec; svgo's css-select ^7.0.0 and css-what ^8.1.0; terser below 5.51.3 left out; minimatch floors ^11.0.12; `@vercel/nft>glob` removed.
- `pnpm-lock.yaml`: regenerated by pnpm.
- `scripts/lib/pnpm-overrides.test.ts`: a removal override stays needed while its parent depends on the package.
- `.github/workflows/ptt-light-scan.yml`: no checkout; the scan report reaches the shell as an env variable.
- Receipts at that change: frozen install pass, lockfile unchanged; pnpm audit and --prod clean; pnpm verify pass (1,921 unit tests, 1 skipped); pnpm build 56 pages; pnpm test:e2e 131 passed, 2 skipped.

Simplify run (committed by the owner in `226b6fa`, verified): `scripts/hooks/guard.ts`, `scripts/hooks/guard.test.ts`, `scripts/hooks/hook-config.test.ts`, `scripts/hooks/state-snapshot.mjs`, `scripts/lib/pnpm-overrides.ts`, `test/lockfileAdvisories.test.ts`, `src/utils/analyticsClient.ts`, `scripts/audit-bulk.ts`, `docs/change-log.md` (the run's range row). Receipts: pnpm verify pass (0 lint warnings, 1,921 passed, 1 skipped), pnpm build 56 pages, pnpm test:e2e 131 passed, 2 skipped, at `081af7b` plus those 9 files.

This snapshot: `docs/state/2026-12-16-1156-security-roundup.md` and its row in `docs/state/README.md`.
