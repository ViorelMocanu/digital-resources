---
state_id: 2027-01-02-1015-package-updates
created: 2027-01-02T10:15+02:00
trigger: pause-point
task: The package updates of January 2027, done except Sass 2
agent: Claude Code, claude-opus-5-6, in T3 Code
branch: main
head: d9a742a
working_tree: the files of section 12, uncommitted
supersedes: 2026-12-31-0540-package-updates
---

# State: the January package updates are in, except Sass 2 (2027-01-02 10:15)

## 1. Resume here

Status: the OpenSpec change `package-updates-january-2027` is done except task 3.3 (`sass-embedded` 2). Two decisions wait for the owner (section 4).

```text
Read AGENTS.md, docs/state/2027-01-02-1015-package-updates.md and the OpenSpec change package-updates-january-2027 in the
digital-resources repository. Look for the owner's answers to the two decisions of section 4 and carry them out: the glob
override, and when sass-embedded 2 comes in. Each with the checks that tasks.md names and a comparison with the build
before it. No exception to the seven-day wait, no git writes, nothing on GitHub.
```

## 2. Original request

2026-12-30, the owner: "are all the packages up to date?" 2026-12-31, the owner: "A" (every update inside the ranges with minimatch, then four new major versions). The T3 task of 2027-01-02, 10:00, started the work.

## 3. Decisions made

- 2026-12-31, owner (A): the scope of the change, as in its proposal.
- 2027-01-02, agent: `sass-embedded` 2 was tried and put back, because Vite 8.4.6 accepts only version 1. This was not known when the owner chose it. TypeScript 7 stayed out of the plan for the same kind of reason.
- 2027-01-02, agent: the `glob` advisories are not fixed, because the task allowed no fix outside the plan.

## 4. Open decisions

- **The `glob` advisories.** `pnpm audit --prod` fails on them, so CI stops there. A (recommended): one override, `'@vercel/nft>glob': '^15.0.14'`, until `@vercel/nft` asks for it itself. B: wait for `@vercel/nft`; its newest version, 1.11.23, asks for `^14.0.7`.
- **`sass-embedded` 2.** A (recommended): wait for a stable Vite that accepts it. B: take it now.

## 5. Plan

None beyond section 4.

## 6. Facts established

All verified on 2027-01-02, at `d9a742a` plus the files of section 12.

- New versions: `minimatch` 11.0.27, `astro` 7.5.3, `@astrojs/vercel` 12.0.3, `@vercel/speed-insights` 2.1.1, `sass-embedded` 1.109.0, `stylelint` 18.3.0, `stylelint-config-standard-scss` 18.0.0, `eslint-plugin-jsdoc` 65.10.1, `actions/setup-node` 7.2.0.
- After every step that stayed: lint, types, unit tests (1,905 passed, 1 skipped), generated files and format pass, run as the separate parts of `pnpm verify`; the build passes; `pnpm test:e2e` passes (137 passed, 2 skipped). In step 3.2 one unit test first failed (`connect ETIMEDOUT 127.0.0.1`, its own test server); the full rerun passed.
- 112 screenshots (56 pages at 390 and 1440 pixels) are identical between the first and the last build.
- In the browser, library scripts changed (Speed Insights, Astro's page transitions and prefetch, the YouTube player of the home page), and the player's play button now disappears after a click instead of staying transparent. Five pages ask for the same addresses as before.
- `pnpm audit` and `pnpm audit --prod` exit 1 with two advisories for `glob` 14.0.9, under `@astrojs/vercel` > `@vercel/nft`: GHSA-ph72-6qx5-m2gq (moderate) and GHSA-w4g8-mp59-hhc3 (low), published on 2026-12-30 and 2026-12-31. A static build never runs that tracer.
- The `glob` override in a scratch copy: it resolves to 15.0.15 (seven days old), both audits are clean, and the tracer lists the same number of files for `sharp` as with 14.0.9 (81).
- `sass-embedded` 2.3.0: the same styles and pages, no warning. Vite 8.5.0-beta.0 (2026-12-24) accepts it; the newest stable Vite, 8.4.6, does not.
- An install that runs install scripts, as Vercel's does, passes in a clean scratch folder.

## 7. Subagent and external research results

None.

## 8. Owner context and preferences

The owner reads only the last message, hours later: short, in plain words, every open decision explained with "A (recommended)" first.

## 9. Pending owner actions

- The two decisions of section 4, and the commit.
- Delete `ENABLE_EXPERIMENTAL_COREPACK` in the Vercel project if it is still there, and read the production build log for Node 26 and pnpm 11.29.1.
- Dependabot's pull request 404 (`eslint-plugin-jsdoc` 65.10.1) is obsolete once this is on `main`.

## 10. Caveats and unverified claims

- Not run: CI's own screenshot comparison, and a build on Vercel.
- The browser tests and the screenshots did not run with `sass-embedded` 2.
- `engines.pnpm` in `package.json` still allows pnpm 10; it waits for what Vercel's log shows.
- Known warning, unchanged: eslint-plugin-jsx-a11y 6.10.2 officially supports ESLint only up to 9; there is no newer version.

## 11. Suggested skills for the next session

None.

## 12. Files written or changed in this session

- Changed: `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.github/workflows/ci.yml`, `.stylelintrc.json`, `openspec/changes/package-updates-january-2027/proposal.md` and `tasks.md`, `docs/state/README.md` (one row).
- New: this file.
