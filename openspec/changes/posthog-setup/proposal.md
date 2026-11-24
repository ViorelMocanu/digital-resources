# PostHog on the new project, with the site's events

## Why

On 2026-11-24 the owner asked for PostHog to be set up on a new project (EU Cloud) and for the important events to be wired, before giving agents access to it through its MCP server (`docs/agent/posthog.md`). The site still loads PostHog with an old project's key, an outdated snippet with eight silenced type checks, `person_profiles: 'always'` and the default storage. Its five capture calls throw when PostHog is missing, one sends a page element as a value, and pages reached through the client router are probably not counted at all.

The same day the owner answered Q8 A on `tmp/decisions/tool-gaps.html`, which gave decision N3 more scope: `person_profiles: 'identified_only'`, removing the old cookie, capture calls that cannot throw, and a unit test of the PostHog options. This change carries that scope.

Later that day PostHog's setup wizard opened pull request 396 with its own setup. The owner preferred this change and asked for anything it missed. A comparison (workflow `wf_543e0c32-5bf`) found three gaps here, fixed in tasks section 5: autocapture was left on, exception capture was left to the project's settings, and search words could still reach PostHog through the referrer and stack frames.

## What Changes

What a visitor's browser does:

- **Only on `resurse.dev` and `www.resurse.dev`.** Local builds, the browser tests and other hosts run no PostHog code and send nothing.
- **The new project.** PostHog's current snippet (it loads `array.js` from `eu-assets.i.posthog.com`), the new project key, `api_host` `https://eu.i.posthog.com`, `defaults: '2026-08-30'`, `person_profiles: 'identified_only'`.
- **Nothing stored (interim, until N3).** `persistence: 'memory'`: no cookie and no local or session storage. A visitor keeps one identity while moving through the site with the client router; a reload or a new tab starts a new one. N3 decides whether this stays.
- **The old project's data is removed** from returning visitors' browsers: its cookie on `resurse.dev` and `.resurse.dev` and its entries in local and session storage.
- **Search words stay out.** The `s` and `inner-s` address parameters are masked in every URL PostHog records, and no event carries what a visitor typed. PostHog's own masking does not reach the referrer or stack frames, so a `before_send` step masks the two parameters in every string an event carries.
- **Only the site's own events.** PostHog's autocapture is off (it would send full outbound addresses, link text and e-mail addresses), and exception capture is pinned off, so a setting in the PostHog project cannot start it; turning it on waits for the owner.
- **Events.** A page view for every page, including those reached through the client router, with the kind of page and its ids; and eleven events: a resource opened from a list, the resource's own link, a search, a filter or sort change, a filter panel, a resource action button, a link of the help list, a link that leaves the site (host only), the menu and the categories panel. The list is in `design.md` and `docs/agent/posthog.md`.
- **HTML.** A list's resource links and the resource page's hero carry `data-resource-type`; lists of help links carry `data-help-links`. The inline snippet becomes `<script src="/analytics.js">`, a new static file of the build. The five old capture calls leave `Header.astro` and `ResourceFilter.astro`, with their five `@ts-ignore`; the snippet's eight go with it.

What the checks do:

- A unit test reads the PostHog options, the hosts, the page kinds and the event details, with hand-written expected values.
- Browser tests record the events through a stand-in for PostHog, and one test serves the build as `https://resurse.dev` to check the real snippet: it queues `init` with the new key and options and removes the old project's data. The browser tests block other hosts for the whole browser context, so a link that opens a new tab cannot reach the network.

## Capabilities

### New Capabilities

- `analytics`: what the site sends to PostHog, from which hosts, and what it keeps in the browser.

### Modified Capabilities

None.

## Impact

- **Dependencies:** none added. The snippet loads PostHog's current `array.js` from its CDN, as before; the npm package `posthog-js` would pin it in the lockfile and is an option for later.
- **Pages:** the HTML changes named above; the build comparison lists every difference.
- **Privacy:** less than before: no storage, no person profiles for anonymous visitors, no search words. `AGENTS.md` line 2 says what is true after this change.
- **Security headers:** none changed. `vercel.json` already allows `https://*.posthog.com` for scripts and connections, which covers `eu-assets.i.posthog.com`.
- **Waits for the owner:** decision N3 (storage); deploying; in PostHog, checking the project's "IP data capture configuration" and adding a test-account filter; then the MCP steps of `docs/agent/posthog.md`.
- **Out of scope, listed for Phase 6:** the back button of the help list, which the site's own `script-src-attr 'none'` blocks in production; the action buttons, filters and search, which do nothing yet (the events measure demand for them); `console.log` in `ResourceActionList.astro`; a reverse proxy for PostHog.
