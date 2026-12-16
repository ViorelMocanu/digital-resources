# PostHog on the new project, with the site's events

## Why

On 2026-11-24 the owner asked for PostHog to be set up on a new project (EU Cloud) and for the important events to be wired, before giving agents access to it through its MCP server (`docs/agent/posthog.md`). The site still loads PostHog with an old project's key, an outdated snippet with eight silenced type checks, `person_profiles: 'always'` and the default storage. Its five capture calls throw when PostHog is missing, one sends a page element as a value, and pages reached through the client router are probably not counted at all.

The same day the owner answered Q8 A on `tmp/decisions/tool-gaps.html`, which gave decision N3 more scope: `person_profiles: 'identified_only'`, removing the old cookie, capture calls that cannot throw, and a unit test of the PostHog options. This change carries that scope.

Later that day PostHog's setup wizard opened pull request 396 with its own setup. The owner preferred this change and asked for anything it missed. A comparison (workflow `wf_543e0c32-5bf`) found three gaps here, fixed in tasks section 5: autocapture was left on, exception capture was left to the project's settings, and search words could still reach PostHog through the referrer and stack frames.

That evening the owner answered three questions of `tmp/decisions/posthog-guards.html`, built in tasks section 6:

- **N3 A:** storage stays `persistence: 'memory'`. No code change; the interim choice becomes the decision.
- **X1 A:** exception capture on, with the `before_send` scrub: unhandled errors and unhandled promise rejections on, console errors off, written as one `capture_exceptions` object with all three fields (PostHog fills a missing field with `false`). Until then the code pinned it off.
- **X2 A:** session replay and surveys pinned off in the code (`disable_session_recording: true`, `disable_surveys: true`). Everything else the project switches on stays with the project; the owner keeps console log capture off there.

**Added 2026-11-24 (owner): the product events and dashboards.** Later that evening the owner asked to "implement all the relevant product analytics events in the code and build some custom dashboards to track all the relevant analytics you suggest should be tracked at this point". A review of the site's analytics questions found no new event worth adding and five changes to existing ones, built in tasks section 7: how each page was reached, a resource page's type, section, language and cost, middle clicks on links, whether a resource link opens in this tab, and page views for reloads, history loads and pages restored from the back-forward cache. The dashboards follow as a later step.

## What Changes

What a visitor's browser does:

- **Only on `resurse.dev` and `www.resurse.dev`.** Local builds, the browser tests and other hosts run no PostHog code and send nothing.
- **The new project.** PostHog's current snippet (it loads `array.js` from `eu-assets.i.posthog.com`), the new project key, `api_host` `https://eu.i.posthog.com`, `defaults: '2026-08-30'`, `person_profiles: 'identified_only'`.
- **Nothing stored (decided: N3 A, 2026-11-24).** `persistence: 'memory'`: no cookie and no local or session storage. A visitor keeps one identity while moving through the site with the client router; a reload or a new tab starts a new one. No cookieless mode: the code sets no `cookieless_mode`.
- **The old project's data is removed** from returning visitors' browsers: its cookie on `resurse.dev` and `.resurse.dev` and its entries in local and session storage.
- **Search words stay out.** The `s` and `inner-s` address parameters are masked in every URL PostHog records, and no event carries what a visitor typed. PostHog's own masking does not reach the referrer or stack frames, so a `before_send` step masks the two parameters in every string an event carries.
- **The site's own events, and its errors.** PostHog's autocapture is off (it would send full outbound addresses, link text and e-mail addresses). Exception capture is on for unhandled errors and promise rejections, console errors off (X1 A): PostHog sends each as `$exception`, through the same `before_send` step, and loads one more script per full load from PostHog's assets host, the one `array.js` comes from. Errors thrown by browser extensions and injected browser scripts are dropped only while the project's error tracking leaves their capture off: the code does not pin it.
- **No replay and no surveys.** `disable_session_recording` and `disable_surveys` pin both off (X2 A), so a setting in the PostHog project cannot start them. Product tours and the conversations widget are not pinned: the project decides (Impact).
- **Events.** A page view for every page, including those reached through the client router and those the browser restores from its back-forward cache, with the kind of page and its ids, how it was reached (`nav_area` after a client-router navigation; `load_type` after a reload, a full load from the history or a restore) and, on a resource page, the resource's type, section, language and cost; and eleven events: a resource opened from a list, the resource's own link, a search, a filter or sort change, a filter panel, a resource action button, a link of the help list, a link that leaves the site (host only), the menu and the categories panel. A middle click on a link counts as a click; a resource opened from a list and the resource's own link say whether they open in this tab. The list is in `design.md` and `docs/agent/posthog.md`.
- **HTML.** A list's resource links and the resource page's hero carry `data-resource-type`; the hero also carries `data-section-id`, `data-resource-language` and `data-resource-cost`; lists of help links carry `data-help-links`. The inline snippet becomes `<script src="/analytics.js">`, a new static file of the build. The five old capture calls leave `Header.astro` and `ResourceFilter.astro`, with their five `@ts-ignore`; the snippet's eight go with it.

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
- **Privacy:** less than before: no storage, no person profiles for anonymous visitors, no search words. Errors in the page's scripts are now sent (X1 A), with the search words masked. `AGENTS.md` line 2 (item 2 of "The project in five lines") now says PostHog keeps nothing in the browser, without "until decision N3 lands" (task 6.6, done 2026-11-24).
- **Security headers:** none changed. `vercel.json` already allows `https://*.posthog.com` for scripts and connections, which covers `eu-assets.i.posthog.com`.
- **Waits for the owner:** deploying, then in PostHog:
    - a test-account filter;
    - switching off session replay, which the code does not use (it pins replay off anyway); it was still on at 19:30;
    - keeping dead clicks off, since they send element details whatever autocapture says, until a decision covers `capture_dead_clicks`;
    - keeping the capture of errors from browser extensions and injected browser scripts off, since their messages can carry page text or typed text that `before_send` does not mask, until a decision covers `error_tracking: { captureExtensionExceptions: false }`;
    - keeping product tours and the conversations widget off (the widget sends what a visitor types), until a decision covers `disable_product_tours` and `disable_conversations`; the X2 options page did not list them;
    - then the MCP steps of `docs/agent/posthog.md`.
    - In this repository: `AGENTS.md` line 2 without "until decision N3 lands" (task 6.6, done 2026-11-24).
    - Done already, as read through the MCP connection on 2026-11-24 at 19:30: IP addresses discarded (since about 18:50), the authorized URLs limited to `https://resurse.dev` and `https://www.resurse.dev`, autocapture opted out, and cookieless tracking (N3 A), dead clicks and console log capture (for replay and for the Logs product, X2 A) off.
- **Out of scope, listed for Phase 6:** the back button of the help list, which the site's own `script-src-attr 'none'` blocks in production; the action buttons, filters and search, which do nothing yet (the events measure demand for them); `console.log` in `ResourceActionList.astro`; a reverse proxy for PostHog.
