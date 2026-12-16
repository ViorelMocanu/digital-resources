# Design: PostHog setup and events

Sources: PostHog's documentation and the posthog-js source, read on 2026-11-24 (workflow `wf_893d3672-06d`, a docs lane and a skeptic); the site's code, read the same day (a code lane and a skeptic).

## Where the code lives

| Part | File | Why there |
| --- | --- | --- |
| Constants, options, page kinds, event details | `src/utils/analytics.ts` | Pure and typed: unit-tested, and linted (lint never reads `<script>` bodies in `.astro` files, L-011) |
| Listeners and sending | `src/utils/analyticsClient.ts` | One bundled module, imported once from `Analytics.astro`; it runs once per full page load |
| The snippet | `posthogScript` in `src/utils/analytics.ts`, served as `/analytics.js` by `src/pages/analytics.js.ts`; `src/components/PostHog.astro` loads it with `<script is:inline src="/analytics.js">` | PostHog's current snippet with the host check and the guard against a second run under the client router (PostHog's Astro guide). Not inline in the component, as the guide does: `astro check` type-checks an `is:inline` script with `define:vars` (30 errors in PostHog's minified code), and lint bans `set:html` (`astro/no-set-html-directive`). As a string in a `.ts` module it is unit-tested; the CSP's `script-src 'self'` already allows it |

## Choices

|  | A (built) | B | C |
| --- | --- | --- | --- |
| Page views | Sent by our module on load and after every client-router swap, with the page's kind and ids (`capture_pageview: false`) | `capture_pageview: 'history_change'` | Default: the first page of each full load only |
| Where event details come from | The page's address, the body's template class and the existing markup; one new attribute, `data-resource-type`, on a list's resource links and the resource page's hero | A `data-*` attribute for everything | PostHog's `data-ph-capture-attribute-*` |
| Search words | Never sent: `has_term` and `term_length` only; `s` and `inner-s` masked in URLs | Cleaned words | Raw words |
| Search words outside the page address | A `before_send` step masks `s` and `inner-s` in every string of an event: the referrer, nested properties, stack frames | A stricter `Referrer-Policy` for the whole site | Nothing |
| Autocapture | Off: the site's own events cover links, menus and lists | PostHog's default (on): full outbound addresses, link text and `mailto:` addresses in `$autocapture` | Off by a project setting only |
| Exception capture (owner, X1 A, 2026-11-24) | On: `capture_exceptions` with `capture_unhandled_errors` and `capture_unhandled_rejections` true and `capture_console_errors` false, all three written because PostHog fills a missing field with false; `before_send` masks each exception. Errors from browser extensions and injected browser scripts stay with the project's error tracking settings | Pinned off (`capture_exceptions: false`), as built until X1 | Unset: the project's setting decides at every load |
| Replay and surveys (owner, X2 A, 2026-11-24) | Pinned off: `disable_session_recording: true`, `disable_surveys: true` | The project decides | `disable_external_dependency_loading`: blocks every lazy feature, exception capture included |
| Storage (owner, N3 A, 2026-11-24) | `persistence: 'memory'`, decided | The default cookie and storage | `cookieless_mode: 'always'` (needs a project setting) |
| Project settings | Everything the code does not pin stays with the project: heatmaps, web vitals, performance capture, dead clicks, the Logs product's console capture (owner keeps it off, X2 A), the capture of errors from browser extensions and injected scripts, error suppression rules, product tours and the conversations widget | Pin each in code | Block all lazy features |
| Non-production hosts | The snippet never runs: `/analytics.js` checks the host first | `opt_out_capturing_by_default` | A filter in PostHog |
| Outbound links in tests | Blocked for the whole browser context | Blocked per test | Not tested |

Reasons: A for page views because B cannot be checked in a browser test (PostHog's library is never loaded there) and stamps the old title; the details in A need no PostHog-specific HTML; the search words in A cannot carry an e-mail address or a name; memory in A adds no storage key, which the project rules reserve for the owner; a snippet that never runs off production in A means local builds, CI and the browser tests never reach PostHog. The attribute sits on the list's links, not its items: axe names its findings by data attributes, and on the items it renamed a known finding that the accessibility tests compare.

## Events

Names follow PostHog's guidance: lower case, `category:object_action`, verbs from its list; properties `object_adjective`, booleans `is_` or `has_`. Every event also gets `page_kind` and the page's ids; on a resource page also `resource_type`, `section_id` (the resource's own section, from its hero), `resource_language` and `resource_cost`.

| Event | When | Properties |
| --- | --- | --- |
| `$pageview` | Load, after every client-router swap, and when the browser restores the page from its back-forward cache | `page_kind` (`home`, `section`, `category`, `subcategory`, `resource`, `resource_index`, `tag`, `tag_index`, `search`, `login`, `not_found`, `text`), `section_id`, `category_id`, `subcategory_id`, `resource_id`, `tag_id`, `list_page`, `list_count` (0 marks an empty list), `previous_path`; `nav_area` after a client-router swap (`history`, `search_form`, `logo`, `main_menu`, `account`, `breadcrumb`, `category_nav`, `classification`, `tag`, `pagination`, `resource_list`, `help`, `footer`, `header`, `content`), `load_type` (`reload`, `back_forward`, `back_forward_cache`) only after a reload, a full load from the history or a restore from the back-forward cache, never with `previous_path`; a plain full load carries no `load_type`, `previous_path` or `nav_area` |
| `list:resource_click` | A resource's title in a list (a click or a middle click) | `resource_id`, `resource_type`, `list_position` (from 1, across pages), `list_count`, `is_same_tab` |
| `resource:link_click` | The resource's own link on its page, title or image (a click or a middle click) | `resource_id`, `resource_type`, `link_place` (`title`, `image`), `destination_host`, `is_same_tab` |
| `search:form_submit` | The header search or the list's search | `search_place` (`header`, `list`), `has_term`, `term_length` |
| `list:filter_update` | A filter checkbox | `filter_group` (`tip`, `nivel`, `costuri`), `filter_option`, `is_checked` |
| `list:sort_update` | A sort choice | `sort_option` |
| `list:panel_click` | The filter or sort panel opens or closes | `panel` (`filter`, `sort`), `is_open` |
| `resource:action_click` | Share, save, report, or the check mark in a list | `action` (`share`, `save`, `report`, `mark_done`), `resource_id` |
| `help:link_click` | A link of the help list, on the not-found page and empty lists (a click or a middle click) | `help_link` (`back`, `home`, `search`, `contact`, `email`) |
| `outbound:link_click` | Any other link that leaves the site (a click or a middle click) | `destination_host` (no path, no address), `link_area` (`header`, `footer`, `content`), `is_mailto` |
| `menu:button_click` | The menu button | `is_open` |
| `categories:panel_click` | The categories panel's open or close button | `is_open`, `via` (`trigger`, `close_button`) |

## The old project

PostHog names its storage after the project key (`ph_<key>_posthog`) and offers nothing to remove another project's entries (docs and source, 2026-11-24). The module expires the old cookie on the host and on `.resurse.dev`, and removes `ph_<key>_posthog`, its `__flags` and `__surveys` entries, `__ph_opt_in_out_<key>`, and the session entries `ph_<key>_posthog`, `ph_<key>_window_id` and `ph_<key>_primary_window_exists`. The old cookie lasts 365 days, so this can go after 2027-12-01.

## PostHog's wizard (pull request 396)

On 2026-11-24 PostHog's setup wizard opened pull request 396. Workflow `wf_543e0c32-5bf` compared it with this change (a lane in this repository, a lane on PostHog's documentation and source, and a skeptic; verified by reading the source and by browser experiments). The pull request keeps PostHog's defaults (a 365-day cookie and local storage, autocapture, no masking, page views only on full loads), has no host check, adds eight `@ts-ignore` and one `@ts-nocheck`, adds no tests, leaves the old project's data, and installs `posthog-js`, which no code imports. Its six events each have a counterpart here. What it showed about this change:

- Autocapture was still on, so the event table's promise of no full outbound address and no e-mail address held only for the site's own events. Now off.
- PostHog masks `s` and `inner-s` in the page address but not in `$referrer`, error messages or stack frames. A visit that starts with a full load of a search address (a reload, a new tab, a shared link) put the words in the next page's referrer, and in the frames of any error in an inline script. Now scrubbed by `before_send`; `maskSearchWords` is written without outside references, because `posthogScript` copies its source into `/analytics.js`.
- Exception capture, left unset, follows the project's remote setting, which the wizard may have switched on. It was pinned off; taking the pull request's exception capture was the owner's decision (a new analytics call and one lazy script per full load, AGENTS.md, Ask first 3), made as X1 A below.
- Not taken: PostHog Logs (records carry the unmasked address and repeat the events), the two `PUBLIC_POSTHOG_` variables (the key is public by design, a constant is unit-tested, and CI builds without them), the dependency, the event names.
- Still decided in the PostHog project, not in code: session replay, surveys, heatmaps, web vitals and console log capture. Only `disable_external_dependency_loading` blocks console capture, and it blocks every lazy feature with it. The owner decided as X2 A below.

## The owner's decisions N3 A, X1 A and X2 A (2026-11-24)

Answers to `tmp/decisions/posthog-guards.html`, checked against the posthog-js 1.454.2 source the same evening (the npm release; that PostHog's CDN serves the same release is unverified).

- **N3 A, storage:** `persistence: 'memory'` stays. The code sets no `cookieless_mode`, so the project's cookieless server hash setting changes nothing in the browser (`_inCookielessMode` reads only the client option).
- **X1 A, exception capture:** `capture_exceptions` is an object with `capture_unhandled_errors: true`, `capture_unhandled_rejections: true` and `capture_console_errors: false`. PostHog starts from all three false and merges the object over them, and it reads the project's flag only when the option is unset, so the object wins. The object pins which kinds of error are captured, not every error: the project's error tracking settings still decide whether errors thrown by browser extensions and injected browser scripts are sent (`errorTracking.captureExtensionExceptions`, which PostHog reads whenever the client leaves `error_tracking.captureExtensionExceptions` unset, as the code does; dropped by default), and its suppression rules can drop errors. Such an error's message can carry page text or text a visitor typed, which `before_send` does not mask. `error_tracking: { captureExtensionExceptions: false }` would pin it off; not in the decisions, so not added (proposal, Impact). Each exception goes through `capture()`, so `before_send` masks `s` and `inner-s` in its message and frames. Console errors stay off: a `console.error` call is a log line, not a failure, and any script on the page (Simple Analytics, Vercel's) can write one with whatever arguments it logs.
- **X2 A, replay and surveys:** `disable_session_recording: true` and `disable_surveys: true`. Replay starts only when the project's flag and the client agree; surveys return before reading the project's flag. Neither script loads.
- **Left with the project, from the same source:** `autocapture: false` does not stop dead clicks (`capture_dead_clicks` alone does, and a `$dead_click` carries the element's text and attributes, a full `href` included), heatmaps, or web vitals. The Logs product's console capture starts whenever the project's flag is on; no client option stops it short of `disable_external_dependency_loading` (a `logs.beforeSend` function can drop records but not mask their `url.full`). Product tours and the conversations widget start whenever the project switches them on: each loads one more script and adds to the page, and the widget sends what a visitor types into it; only `disable_product_tours` and `disable_conversations` stop them. The X2 options page did not list these two, so X2 A did not weigh them. These wait for the owner's settings in PostHog, or a new decision (proposal, Impact).

## The product events (2026-11-24 evening)

The owner asked for all the relevant product events and dashboards (proposal, Why). The full design, with its sources and the answers to a critique, is `tmp/work/events/design-final.md` (20:21). The rule: a change goes in only when it answers a named question that a `$pageview` with `page_kind`, the page ids and `previous_path` cannot. That gave no new event and five changes to existing ones (tasks section 7).

|  | A (built) | B | C |
| --- | --- | --- | --- |
| How a page was reached | `nav_area` on `$pageview`, read from `astro:before-swap` (its `navigationType` and `sourceElement`) | A `navigation:link_click` event on the page the click came from | Nothing |
| Reading the router's event | A structural guard (`'navigationType' in event`, `sourceElement instanceof Element`) with `import type` only | Importing `TransitionBeforeSwapEvent` as a value: under `verbatimModuleSyntax` it pulls the router module, with its listeners, into the analytics bundle | Class names only |
| Errors by kind of page | A join on `$pageview_id` in SQL, no code | The page details as super properties (`register`): they would label `$web_vitals` and `$$heatmap`, captured up to 5 s later, with the next page | Nothing |
| New tabs | `is_same_tab`, by the client router's own rule (button 0, no Ctrl, Meta, Alt or Shift, target empty or `_self`) | `is_new_tab` (counts an Alt click, a download, as a same-tab open) | Nothing |
| A resource's cost | `resource_cost` in the list filter's words, `gratuit` and `premium` | `is_free` | Nothing |
| Reloads and returns | `load_type` on the page view, and one new page view on a restore from the back-forward cache | `nav_area` `history` on a restore | Nothing |

Reasons, in short:

- **`nav_area`** answers how visitors move, by element, on the page view itself, next to the target's kind and ids; a click event would need the target worked out from its address and would double the events. Order: `history` (back and forward), `search_form` (the source is a form or inside one), then the link's class (`Logo`, `MainMenuLink`, `Login`, `BreadcrumbLink`, `ListNavLink` and `ListSubNavLink`, `ClassificationLink`, `ResourceTagLink`, `PaginationLink`, `ResourceLink`), then its place (`[data-help-links]`, `footer`, `header`, else `content`). It is not set on a full load, a restore, a browser without View Transitions, a same-page hash, a new-tab open, or a navigation that starts before the analytics module runs (rare, and older than this change). A unit test checks that the ten classes are still written in the components.
- **The resource's details** come from three data attributes on the resource page's hero, next to `data-resource-type`. On a list page `section_id` comes from the address; on a resource page it is the resource's own section from the hero. The two never meet on one event, so section tiles stay split by `page_kind`. `category_id` stays off resource pages: a resource can be in several categories.
- **Middle clicks** fire `auxclick`, not `click`; the click listener now takes `auxclick` with button 1 on a link too. A right click, a click with another button, and an open from the context menu or a long press send nothing, so new-tab shares are desktop figures.
- **`load_type`** marks the chains that are not new visits under memory storage: a reload or a full load from the history starts a new distinct ID. PostHog sends nothing when the browser restores a page from its back-forward cache, and the next exit would send a second `$pageleave` for the old page view; the new page view gives it a new id. A page view with `load_type` carries no `previous_path`. A new tab opened from the site needs no code: PostHog's own `$referrer` and `$referring_domain` show it.
- **Privacy:** the site's own classes and structure, build-time content, a browser enum and one boolean (`is_same_tab`). No new storage key, host, dependency or timer; nothing per keystroke or scroll tick; every call goes through `track`, which cannot throw.
- **Edge rules**, which with the order above are the source of the unit tests' expected values: `resource_cost` is `gratuit` for a price of 0, `premium` for any price above 0, and left out when the resource has no price; a hero attribute that is empty, and a cost in any other word, is left out; `nav_area` is `history` for back and forward whatever started them, is left out when no link or form started the navigation, and treats a `replace` like a `push`; `load_type` is left out for a `navigate` or `prerender` entry and when the browser reports none (the site sets no speculation rules), and is `back_forward_cache` on a restore whatever the entry says.

Deliberately not tracked, each for want of a question that needs it, or by an earlier decision:

- The hero's "Citește mai mult" details, the home page's videos and share links, the skip link, a focus on the search field, the search words (and `has_term` on the search page view), "apply filters" told apart from an empty search, `link_area` `author`.
- `list_page_count`: no list has a second page yet, and no page past the end exists; to add from a data attribute on the pagination when a list passes 10.
- `category_id` on resource pages; which resource's chip in a list item led to a page (a stated limit of `nav_area`); internal links opened in a new tab, by area; `previous_path` filled from the referrer on full loads; `is_same_tab` on `outbound:link_click` and `help:link_click`; which pagination bar was used.
- A fix for the `list:panel_click` closes the site's code sends when it closes the other panel: older noise, and the dashboards count only `is_open` true.
- Retention and returning visitors (N3 A); comments, the newsletter and a language picker (no entry point yet, an owner decision); path cleaning (a PostHog setting); time on page, scroll, frustration clicks and UTM under memory storage (checks once data arrives); dead clicks, extension exceptions, product tours and the conversations widget (owner settings or decisions not taken).

## Not built

- A reverse proxy (`/ingest` rewrites in `vercel.json`): it changes the hosts the site contacts and hides PostHog from blockers, an owner decision.
- `posthog-js` from npm: pinned by the lockfile, a new dependency, an owner decision.
- Heatmaps, web vitals, dead clicks, console log capture and the other remote features apart from replay and surveys: they stay as the project's settings say; with memory storage nothing persists between full loads.
- Source maps for readable exception frames (option C of X1): a build secret and a changed build output.
