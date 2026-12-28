# Audit clean-up: code nobody uses

## Why

An audit of the code (2026-12-26 to 2026-12-28, read at `c573db9`) found parts that no page uses. Most of them wait for a feature that is still planned but will not reuse them. The owner decided each one on 2026-12-28, option A every time. This answers the deletion list the owner had put off on 2026-11-11 ("keep all files for now") for two of its files.

## What Changes

- **The "mark as done" button of the resource lists.** Hidden since October 2024 and never connected to anything, because the site has no accounts. The button, its styles and the `mark_done` action of the `resource:action_click` event go; the event could not fire with the button hidden.
- **The switched-off picture of the section pages.** The commented-out code goes, with the commented-out demo picture of the home page. The empty box beside the title stays as it is until Phase 6 brings the pictures back.
- **The Romanian and English switch.** `src/components/LanguagePicker.astro` and its styles go. The plan for an English version stays in the README and in issue 22.
- **The mock-up of the comments section.** `src/components/CommentList.astro` and its styles go, with the one style rule only it extended (`.ResourceCategory`). The plan for comments stays in issue 14.
- **The invitation to comment** at the end of the page about the book Resilient Web Design goes until comments work.
- **The command guard's own entry for Cursor hooks.** No hook file configures it, and Cursor hooks are out of scope (`harness-h1b`). What Cursor itself needs stays: it also reads Claude Code's settings, so the guard still detects it there, does nothing and answers `{}`.

What a visitor sees change: the last sentence on `/r/resilient-web-design`. Every other page must look exactly as before.

What changes in the HTML and the styles without a visible effect: the hidden button leaves every resource list, an HTML comment leaves the home page, and the stylesheet loses the rules above.

## Kept, although the audit listed it

`src/components/ResponsiveImage.astro`. The audit found it unused, but on the same day the owner had the stored pictures of the resource pages switched back on, and that code uses it.

## Dependencies

None added, removed or upgraded.

## Out of scope

- The picture of the resource pages (`src/pages/r/[slug].astro`), which is separate work of the same day.
- The prototype in `static/`, which keeps the look of the button, the switch and the comments.
- Issues 13, 14 and 22, which stay open.

## Impact

- Deleted files, with the owner's consent of 2026-12-28: `src/components/CommentList.astro`, `src/components/LanguagePicker.astro`.
- No requirement changes, so this change has no specs: no spec names the button, the switch, the comments or the Cursor entry.
- Page weight: a smaller stylesheet on every page.
- Accessibility, SEO and security headers: no effect.
