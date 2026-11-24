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
| Exception capture | Pinned off (`capture_exceptions: false`) until the owner decides | Pinned on, with the scrub | Unset: the project's setting decides at every load |
| Storage until N3 | `persistence: 'memory'` | The default cookie and storage | `cookieless_mode: 'always'` (needs a project setting) |
| Non-production hosts | The snippet never runs: `/analytics.js` checks the host first | `opt_out_capturing_by_default` | A filter in PostHog |
| Outbound links in tests | Blocked for the whole browser context | Blocked per test | Not tested |

Reasons: A for page views because B cannot be checked in a browser test (PostHog's library is never loaded there) and stamps the old title; the details in A need no PostHog-specific HTML; the search words in A cannot carry an e-mail address or a name; memory in A adds no storage key, which the project rules reserve for the owner; a snippet that never runs off production in A means local builds, CI and the browser tests never reach PostHog. The attribute sits on the list's links, not its items: axe names its findings by data attributes, and on the items it renamed a known finding that the accessibility tests compare.

## Events

Names follow PostHog's guidance: lower case, `category:object_action`, verbs from its list; properties `object_adjective`, booleans `is_` or `has_`. Every event also gets `page_kind` and the page's ids.

| Event | When | Properties |
| --- | --- | --- |
| `$pageview` | Load, and after every client-router swap | `page_kind` (`home`, `section`, `category`, `subcategory`, `resource`, `resource_index`, `tag`, `tag_index`, `search`, `login`, `not_found`, `text`), `section_id`, `category_id`, `subcategory_id`, `resource_id`, `tag_id`, `list_page`, `list_count` (0 marks an empty list), `previous_path` |
| `list:resource_click` | A resource's title in a list | `resource_id`, `resource_type`, `list_position` (from 1, across pages), `list_count` |
| `resource:link_click` | The resource's own link on its page (title or image) | `resource_id`, `resource_type`, `link_place` (`title`, `image`), `destination_host` |
| `search:form_submit` | The header search or the list's search | `search_place` (`header`, `list`), `has_term`, `term_length` |
| `list:filter_update` | A filter checkbox | `filter_group` (`tip`, `nivel`, `costuri`), `filter_option`, `is_checked` |
| `list:sort_update` | A sort choice | `sort_option` |
| `list:panel_click` | The filter or sort panel opens or closes | `panel` (`filter`, `sort`), `is_open` |
| `resource:action_click` | Share, save, report, or the check mark in a list | `action` (`share`, `save`, `report`, `mark_done`), `resource_id` |
| `help:link_click` | A link of the help list (not-found page, empty lists) | `help_link` (`back`, `home`, `search`, `contact`, `email`) |
| `outbound:link_click` | Any other link that leaves the site | `destination_host` (no path, no address), `link_area` (`header`, `footer`, `content`), `is_mailto` |
| `menu:button_click` | The menu button | `is_open` |
| `categories:panel_click` | The categories panel's open or close button | `is_open`, `via` (`trigger`, `close_button`) |

## The old project

PostHog names its storage after the project key (`ph_<key>_posthog`) and offers nothing to remove another project's entries (docs and source, 2026-11-24). The module expires the old cookie on the host and on `.resurse.dev`, and removes `ph_<key>_posthog`, its `__flags` and `__surveys` entries, `__ph_opt_in_out_<key>`, and the session entries `ph_<key>_posthog`, `ph_<key>_window_id` and `ph_<key>_primary_window_exists`. The old cookie lasts 365 days, so this can go after 2027-12-01.

## PostHog's wizard (pull request 396)

On 2026-11-24 PostHog's setup wizard opened pull request 396. Workflow `wf_543e0c32-5bf` compared it with this change (a lane in this repository, a lane on PostHog's documentation and source, and a skeptic; verified by reading the source and by browser experiments). The pull request keeps PostHog's defaults (a 365-day cookie and local storage, autocapture, no masking, page views only on full loads), has no host check, adds eight `@ts-ignore` and one `@ts-nocheck`, adds no tests, leaves the old project's data, and installs `posthog-js`, which no code imports. Its six events each have a counterpart here. What it showed about this change:

- Autocapture was still on, so the event table's promise of no full outbound address and no e-mail address held only for the site's own events. Now off.
- PostHog masks `s` and `inner-s` in the page address but not in `$referrer`, error messages or stack frames. A visit that starts with a full load of a search address (a reload, a new tab, a shared link) put the words in the next page's referrer, and in the frames of any error in an inline script. Now scrubbed by `before_send`; `maskSearchWords` is written without outside references, because `posthogScript` copies its source into `/analytics.js`.
- Exception capture, left unset, follows the project's remote setting, which the wizard may have switched on. Now pinned off. Taking the pull request's exception capture is the owner's decision: a new analytics call and one lazy script per full load (AGENTS.md, Ask first 3).
- Not taken: PostHog Logs (records carry the unmasked address and repeat the events), the two `PUBLIC_POSTHOG_` variables (the key is public by design, a constant is unit-tested, and CI builds without them), the dependency, the event names.
- Still decided in the PostHog project, not in code: session replay, surveys, heatmaps, web vitals and console log capture. Only `disable_external_dependency_loading` blocks console capture, and it blocks every lazy feature with it. The owner decides.

## Not built

- A reverse proxy (`/ingest` rewrites in `vercel.json`): it changes the hosts the site contacts and hides PostHog from blockers, an owner decision.
- `posthog-js` from npm: pinned by the lockfile, a new dependency, an owner decision.
- Session replay, surveys, heatmaps and the other remote features: they stay as the project's settings say; with memory storage nothing persists between full loads.
