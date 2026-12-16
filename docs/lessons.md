# Lessons

Mistakes this project has already made, so that no agent makes them again. Read the entries for the area you are about to work in.

## The rule

- The **first** time a mistake happens, it gets an entry here and a rule in the right document.
- The **second** time, a note has failed. The mistake becomes a test, a lint rule or a hook, and the entry is updated to name that check.
- An entry is never deleted. When its check exists, its status changes from "rule" to "check".

## Format

```markdown
### L-000: <the mistake, in a few words>

- **Date and area:** YYYY-MM-DD, <harness | content | design | build | tests | security>
- **What happened:** <facts, with the file or commit that shows it>
- **Why it matters:** <what it cost or could have cost>
- **Do instead:** <the rule, and where it is written>
- **Check:** <the test, lint rule or hook that now prevents it, or "rule only" and the check to build if it happens again>
- **Status:** rule | check
```

## Entries

### L-001: a build that needed a package's install script

- **Date and area:** 2026-11-11, build
- **What happened:** a manifest plugin pulled in an image library whose binary arrives only through an install script, so the site could not be built after an install with scripts off. Commit `f7f92d8` replaced the plugin with a static manifest.
- **Why it matters:** install scripts are how a compromised package runs code on the machine; a build that depends on them forces them on.
- **Do instead:** install with `--frozen-lockfile --ignore-scripts`, and the build must work after it (`AGENTS.md`, Commands).
- **Check:** rule only. To build with the test and CI phase: a CI job that installs with scripts off and builds.
- **Status:** rule

### L-002: package scripts that downloaded an unpinned tool

- **Date and area:** 2026-11-11, build
- **What happened:** the lint scripts called `pnpx`, which downloads the latest release and ignores the lockfile. It fetched a new major version and failed on rules the config still used. Fixed in `f7f92d8`.
- **Why it matters:** the lint result did not depend on the repository, and unpinned code ran on every lint.
- **Do instead:** scripts call the locally installed binary (`AGENTS.md`, Always 2).
- **Check:** rule only. If it happens again: a unit test that fails on `pnpx`, `npx` or `dlx` in any package script.
- **Status:** rule

### L-003: scratch files that broke the checks

- **Date and area:** 2026-11-11, harness
- **What happened:** an agent's scratch folder was type-checked, linted and format-checked with the project, and produced thousands of errors that were not the project's.
- **Why it matters:** a red check that is not about the code hides the ones that are.
- **Do instead:** scratch lives only in `tmp/` (`AGENTS.md`, Always 8).
- **Check:** `tmp/` is in `.gitignore`, `.prettierignore`, the ESLint ignore list, the `tsconfig.json` exclude list and the Vitest exclude list.
- **Status:** check

### L-004: an image endpoint open to any remote host

- **Date and area:** 2026-11-11, security
- **What happened:** the image configuration allowed every `https` host, so the site's image endpoint would fetch and re-serve any remote image.
- **Why it matters:** it is the precondition of a published critical advisory, and it lets others use the site as a proxy.
- **Do instead:** remote image patterns always name a host; a static site needs no image endpoint at all.
- **Check:** rule only. To build with the fixes phase: a test that fails on a remote pattern without a hostname.
- **Status:** rule

### L-005: debug output in production

- **Date and area:** 2026-11-11, build
- **What happened:** every page shipped a line with the template name and the build time, and the homepage showed placeholder counters.
- **Why it matters:** it tells visitors the site is unfinished and tells everyone how old the build is.
- **Do instead:** debug output is rendered only in development.
- **Check:** rule only. To build with the test phase: an end-to-end test that fails on the debug element in the built pages.
- **Status:** rule

### L-006: a session compacted with only a scratch note as cover

- **Date and area:** 2026-11-11, harness
- **What happened:** the planning session was compacted before any state file existed; a note in the scratch folder and the compaction summary carried it.
- **Why it matters:** decisions made only in the chat are lost at a compaction.
- **Do instead:** write a state file at each trigger in `docs/state/README.md`.
- **Check:** `scripts/hooks/state-snapshot.mjs` warns at 350,000 tokens and captures the session before every compaction; its tests are in `scripts/hooks/state-snapshot.test.ts`.
- **Status:** check

### L-007: a command script written through a shell here-document

- **Date and area:** 2026-11-11, harness
- **What happened:** scripts written to disk through a here-document lost their backslashes, three times: regular expressions broke, and one patch script stopped before changing anything.
- **Why it matters:** a script that differs from what was written can do the wrong thing silently.
- **Do instead:** write a script with the file tool, then run it; keep here-documents for plain text without backslashes.
- **Check:** rule only. If it happens again: the worker brief gains the rule.
- **Second time, 2026-11-14:** a long Markdown section was appended to a scratch file through a here-document, and the shell refused the whole command over an apostrophe. Nothing was written, so nothing was lost. The worker brief now carries the rule (rule 8 of `docs/agent/worker-brief.md`). No hook checks it yet; a third time means the command guard refuses here-documents that write files.
- **Status:** rule

### L-008: an upgrade that kept every screenshot and lost page navigation

- **Date and area:** 2026-11-13, site, Astro 7 upgrade
- **What happened:** after the upgrade all 112 screenshots, the text and the head tags of every page matched the baseline, yet every link caused a full page load. `astro-capo` turns the head into text before sorting it, and since Astro 5 that step drops component scripts, so the client router's script never reached the page.
- **Why it matters:** a comparison of what pages look like says nothing about what they do. The regression would have shipped as "nothing changed".
- **Do instead:** compare behaviour as well as appearance after any upgrade: navigation, the back button and the mobile menu in a real browser, against the build before.
- **Check:** until 2026-11-14 `astro-capo` was patched and `test/layoutHead.test.ts` failed if the patch was dropped. Phase 5 removed `astro-capo` (the layout writes a plain `<head>`): `test/layoutHead.test.ts` now fails if the layout imports it again, and a step of `e2e/smoke.spec.ts` fails if a built page carries `data-capo` or does not carry exactly one client router script. Since 2026-11-13 the navigation test of the end-to-end suite (`e2e/navigation.spec.ts`, run with `pnpm test:e2e` after a build) fails when a link causes a full page load; it was run against a copy of the site without the router script and failed.
- **Status:** check

### L-009: a formatter upgrade that changed what the code means

- **Date and area:** 2026-11-14, tooling, Prettier 3.9 with the older Astro plugin
- **What happened:** the new Prettier was expected to change spacing only. It also dropped a type argument inside an Astro template (`CollectionEntry<'subcategories'>` became `CollectionEntry`), and it decoded an HTML entity in the label of a Markdown link definition while leaving the link that uses the label, which broke the link. The type check caught the first and markdownlint the second; a unit test caught a third effect, text that a script generates and a test compares.
- **Why it matters:** a formatter is trusted to be safe, so its diff is the one nobody reads. Both faults are still in the tool: the same input is damaged again.
- **Do instead:** after a formatter upgrade, run `pnpm verify` before reading anything, then read every change that is not in a Markdown file. Keep type annotations out of Astro templates (annotate in the component script), and write a character, not an entity, in a link label.
- **Second time (2026-11-14, Phase 5):** `prettier-plugin-astro` 1.1.2 kept the type argument, but it formats for Astro 7's default `compressHTML: 'jsx'` while this site builds with `compressHTML: true`, so it moved link text in ways that showed a space inside the footer links and before a full stop on every page. The screenshots of the two builds caught it (110 of 110 differed). The fix is `"astroCompressHTML": "html"` in `.prettierrc`; the spaces it had already written were removed by hand.
- **Check:** the first time, `pnpm verify` (the type check and markdownlint) caught both faults. Since the second, `scripts/formatter.test.ts` formats with the repository's settings and fails if a type argument in a template is dropped or if the visible text of a paragraph with links changes. The two habits stay rules; after any formatter change, compare the screenshots of every page with the build before it.
- **Status:** check

### L-010: a check that passed with warnings, reported as clean

- **Date and area:** 2026-11-14, tooling, harness part two
- **What happened:** `pnpm verify` exited 0 while ESLint printed four warnings (import order in three files the agent had just written). The report gave the exit code and the test count and called the run clean; the owner found the warnings.
- **Why it matters:** a warning that nobody fixes becomes noise, and the next real one hides in it. A report that says clean when the output says otherwise cannot be trusted.
- **Do instead:** before writing a commit message, run `pnpm verify:fix`, then `pnpm verify`, and read the whole output: the exit code, and also every warning line. Fix each warning or name it in the report.
- **Check:** since 2026-11-15 (the owner's answer D5) ESLint runs with `--max-warnings=0` in `pnpm lint:js`, so a warning fails `pnpm lint`, `pnpm verify` and the CI workflow. Checked on a file with one `no-console` warning: exit 0 without the flag, exit 1 with it. With `--quiet` the warning lines are hidden but the run still fails (exit 1, "ESLint found too many warnings"): run without `--quiet` to see which warning it was.
- **Second time:** 2026-11-20, the reports of Phase 5b gave the exit code of `pnpm verify` while `astro check` printed two hints as warning lines (JSDoc types in two TypeScript files), Astro printed a deprecation for the Markdown plugin keys, and the build logged an error for the home page's tweet. They were written down in earlier records, not in the reports; the owner found them in the push output. Checks since: `astro check` fails on a hint (`--minimumFailingSeverity hint` in `pnpm typecheck`), and `test/astroConfig.test.ts` fails when an integration sets the deprecated Markdown keys. Not a check yet: an error line in the build log, as Astro still exits 0.
- **Status:** check

### L-011: silenced checks that no check could see

- **Date and area:** 2026-11-24, tooling
- **What happened:** `AGENTS.md` forbids silencing a check (Never 5), yet the code carried 14 `@ts-ignore` comments in four `.astro` files (`PostHog.astro` 8, `ResourceFilter.astro` 3, `Header.astro` 2, `Analytics.astro` 1), all from the old site (7 October 2024), an `eslint-disable` in `src/env.d.ts`, a file ESLint ignores, and an `@ts-expect-error` inside a commented-out block of `astro.config.mjs`. `pnpm lint` never reads the `<script>` bodies of `.astro` files: the `.astro` block of `eslint.config.js` sets no processor. That hid 13 of the comments and 31 other problems. A review of the site found it on 2026-11-24 (workflow `wf_f2115eb0-738`), after Grok pointed at the analytics code.
- **Why it matters:** a rule that no check enforces holds only while someone remembers it, and a lint that skips script bodies passes code nobody linted.
- **Do instead:** fix the type instead of hiding it, in every file type (`AGENTS.md`, Never 5).
- **Check:** rule only. Phase 6 builds it (owner, 2026-11-24, Q9 A): lint the script bodies, ban these comments in every file type, fix the 31 problems, remove the comments and clean the two inert ones.
- **Status:** rule

### L-012: state files named from a guessed time

- **Date and area:** 2026-11-24, harness
- **What happened:** in one session three state files were named ahead of the clock: `2026-11-24-1710-posthog-setup.md` (written at 17:06), `2026-11-24-1715-posthog-setup.md` (17:12) and `2026-11-24-1735-posthog-setup.md` (17:19, its `created` field said 17:35 as well). Each time the agent named the file from its own estimate of the time instead of reading the clock first. It had happened before: the index notes that `2026-11-14-2035-phase-5-due-fixes.md` was written at 20:30. `AGENTS.md` (Always 9) already asks for the system clock.
- **Why it matters:** the index is sorted by the name, so a guessed time can put a snapshot above a newer one, and the next agent resumes from the wrong file.
- **Do instead:** read the clock (`date '+%Y-%m-%d %H:%M'`) in the same turn, before naming a state file or writing its `created` field.
- **Check:** since 2026-11-24 (the owner's decision L-012 A, after the rule in `AGENTS.md` had failed four times) the state hook, `scripts/hooks/state-snapshot.mjs`, ends its context-pressure warning and every re-warning with the clock's local time and the file name it implies, `docs/state/YYYY-MM-DD-HHMM-<slug>.md`, to use as given. Its request for a snapshot after a compaction includes the compaction's time and that name, and asks the agent to read the clock first, because its turn can start much later. The slug is the one of the last snapshot the session itself wrote, else the placeholder `<slug>`. The tests under "the clock and the state file name (L-012)" in `scripts/hooks/state-snapshot.test.ts` fix the clock and fail if the time or the name is missing, unpadded, wrong or not local, or if the slug comes from a state file the session only named. A snapshot written at a natural pause, with no hook message, and the clock read after a compaction still rely on the rule.
- **Status:** check
