---
state_id: 2026-11-24-1808-harness-h1b-tool-gaps
created: 2026-11-24T18:08+02:00
trigger: pause-point
task: PostHog change plus fixes found by comparing PostHog's wizard PR 396; owner decisions Q3 to Q7 being built by workflow wf_cf99b812-1c2
agent: Claude Code, Claude Opus 5.5, via T3 Code
branch: main
head: 215e86e
working_tree: the PostHog change and documents (25 paths at 17:33), plus the guard workflow's edits under scripts/hooks/, the matcher files, docs/agent/guardrails.md and its state files; tmp/decisions/posthog-guards.html drafted
supersedes: 2026-11-24-1733-harness-h1b-tool-gaps
---

# State: PR 396 compared; PostHog fixes next; guard workflow running (2026-11-24 18:08)

## 1. Resume here

**Status.** The owner asked (2026-11-24, after 17:33) to look at PostHog's wizard PR 396 (`https://github.com/ViorelMocanu/digital-resources/pull/396`, branch `posthog/wizard-01a20dcd80af`), take anything the local change misses, and give an opinion; the owner prefers merging the local change over PostHog's. Read-only workflow `wf_543e0c32-5bf` compared them (runtime lane, docs lane, skeptic; results in its journal under the session folder; an extract in `tmp/work/pr396/lanes-extract.txt`, the PR diff in `tmp/work/pr396/pr396.diff`). Verdict: keep the local change; the PR is not merged. The comparison found three gaps in the local change that break its own spec or docs. Guard workflow `wf_cf99b812-1c2` is still running (Q5, Q7, Q6, Q3, Q4 in order; results in `tmp/work/guard-impl/<q>/`).

**Next (tests first, in this order).**

1. OpenSpec `posthog-setup`: write the fixes into proposal, design, spec (options requirement, a referrer scenario) and a new tasks section 5, before code.
2. `test/analytics.test.ts`: change the `POSTHOG_OPTIONS` expectation in its own step (add `autocapture: false`, `capture_exceptions: false`; reason: the comparison of PR 396); new tests for `maskSearchWords` (hand-written cases: `$referrer`, nested `$set_once`, arrays such as exception frames, a `Date` kept as is, `null` passed through, an outside `q=` left alone, an already masked value unchanged); `posthogScript` gains a fourth parameter, the `before_send` source text, and its output becomes `posthog.init(<token>,Object.assign(<options>,{before_send:<source>}))`; the endpoint test expects `posthogScript(POSTHOG_PROJECT_TOKEN, POSTHOG_OPTIONS, ANALYTICS_HOSTNAMES, maskSearchWords.toString())`.
3. `e2e/analytics.spec.ts` production-host test: `before_send` is a function and masks `s` and `inner-s` in a sample event.
4. Code: `src/utils/analytics.ts` (`autocapture: false`, `capture_exceptions: false`, self-contained `maskSearchWords` that recurses only into plain objects and arrays, replaces `/([?&](?:s|inner-s)=)[^&#]*/g` with `$1<masked>`), `src/pages/analytics.js.ts`.
5. Docs: `docs/agent/posthog.md` (options, what project settings can still switch on), `design.md`.
6. Checks: unit, typecheck, lint, build, comparison, `pnpm test:e2e`, then `pnpm verify` once the guard workflow is done.
7. Fill `tmp/decisions/posthog-guards.html` (placeholders `@@H1@@`, `@@LEAD@@`, `@@STATUS@@`, `@@STEPS@@`, `@@QSECTIONS@@`, `@@ANSWER@@`) with: PR 396 verdict and steps, exception capture on (A recommended, with the scrub) versus off, replay and surveys pins, console logs, the dashboard mapping, the guard workflow's held items; then `html_preview` and `html_render`.

```text
Read docs/state/2026-11-24-1808-harness-h1b-tool-gaps.md in the digital-resources repository, then AGENTS.md and openspec/changes/posthog-setup/. You are the controller. Do section 1's numbered steps in order, tests first, then collect workflow wf_cf99b812-1c2's results from tmp/work/guard-impl/ (re-run its checks yourself) and build the decision page. Limits: no git writes, no deletes or moves without the owner's consent, no env files, no deploys, no request to PostHog, do not close or comment on PR 396 (the owner's), no silenced checks, hand-written expected values; edit with the Edit and Write tools. Exception capture stays off until the owner says yes (AGENTS.md Ask first 3).
```

## 2. Original request

As in `2026-11-24-1733-harness-h1b-tool-gaps.md` section 2, plus the owner's message after 17:33 (close to word for word): "it appears that PostHog also created a PR you should look at and get inspired from if we're missing anything in this local change - i prefer merging your changes to PostHog's, but let me know what you think about this" with the PR link.

## 3. Decisions made

- All of the 1733 snapshot's section 3.
- 2026-11-24, agent, from the comparison: keep the local change; fix autocapture (off), exception capture (pinned off), referrer and frame masking (a `before_send` scrub); do not take Logs, the two environment variables, the unused `posthog-js` dependency, the PR's event names or its silencing comments. Exception capture on, replay and surveys pins, and console logs go to the owner.

## 4. Open decisions

- All of the 1733 snapshot's section 4.
- Exception capture: on with the scrub (recommended A, since the owner asked what is missing), or off. A new analytics call and one lazy script request per full load from `eu-assets.i.posthog.com`; no source maps, so frames stay minified; noise from Simple Analytics and Vercel scripts.
- Project settings that bypass the code: pin session replay and surveys off (`disable_session_recording`, `disable_surveys`), or let the project decide; console log capture can be blocked only by `disable_external_dependency_loading`, which also blocks the toolbar and every lazy feature.
- PR 396: the owner closes it and deletes its branch; the Cloudflare Pages preview of the PR stays up and may send events if that Pages project holds the two variables.

## 5. Plan

Section 1's steps, then the 1733 snapshot's plan (guard results, decision page, final report, commit message checked by commitlint, `/simplify` reminder with base `e52747e`, verified in `docs/change-log.md` and `git log`).

## 6. Facts established

- All of the 1733 snapshot's section 6.
- Verified by workflow `wf_543e0c32-5bf` (2026-11-24): PR 396 uses PostHog's defaults (cookie and local storage for 365 days, autocapture on, no masking, page views only on full loads), has no host check, adds 8 `@ts-ignore` and one `@ts-nocheck` (which hides 19 type errors), no tests, nothing for the old project, and a `posthog-js` dependency no code imports (12 packages). Its six events all map to local events. Under Astro 7.4.7 an inline script runs once per visit (the router records run scripts), and the header gets a new search form on each swap.
- Verified (same workflow, source and an offline Chromium experiment): the local change leaves autocapture on (full outbound addresses, link text, `mailto:` in `$autocapture`); `$referrer` is not masked; `capture_exceptions` unset lets the project's remote flag start exception capture; stack frames of inline scripts carry the page address with its query; log records carry `location.href` unmasked; a project setting can switch on console log capture whatever the code says.
- Verified (docs lane): `capture_exceptions` false or an object pins the behaviour; an object is merged over all-false, so list all three fields; exception capture lazy-loads `exception-autocapture.js` from `eu-assets.i.posthog.com`, allowed by the CSP; 100K exceptions a month are free.
- Unverified: which project the wizard's dashboard and environment variables point to; the Cloudflare Pages and Vercel environment settings; the project's remote settings.

## 7. Subagent and external research results

- `wf_543e0c32-5bf`: as section 6. The lanes could not write report files (the file tool refused subagent reports); their structured output is the record, extracted to `tmp/work/pr396/lanes-extract.txt`; experiment files in `tmp/work/pr396/runtime/`, `docs/src/` (downloaded public posthog-js source, never run) and `skeptic/`.
- `wf_cf99b812-1c2`: running.

## 8. Owner context and preferences

As in the 1733 snapshot's section 8.

## 9. Pending owner actions

- All of the 1733 snapshot's section 9.
- Close PR 396 without merging and delete its branch; remove its Cloudflare Pages preview if that project holds the PostHog variables.
- Compare `PUBLIC_POSTHOG_PROJECT_TOKEN` in the local env file with `POSTHOG_PROJECT_TOKEN` in `src/utils/analytics.ts`, then remove both `PUBLIC_POSTHOG_` variables wherever the wizard set them; nothing reads them.
- Rebuild the wizard's four dashboard insights with the local event names (mapping on the decision page).

## 10. Caveats and unverified claims

- As in the 1733 snapshot's section 10.
- The comparison's claim that `defer` would keep the order of `/analytics.js` and the module script is training knowledge; the controller chose not to change the tag (a script at the end of the body does not block rendering above it).

## 11. Suggested skills for the next session

As in the 1733 snapshot.

## 12. Files written or changed in this session

As in the 1733 snapshot, plus this file, `docs/lessons.md` (L-012 names the 2026-11-14 case), `tmp/decisions/posthog-guards.html` (draft), `tmp/work/pr396/`.
