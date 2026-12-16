# Spec Delta

## Purpose

What the site sends to PostHog, from which hosts, and what it keeps in a visitor's browser.

## ADDED Requirements

### Requirement: PostHog runs only on the production hosts

The PostHog snippet SHALL run only when the page's host is `resurse.dev` or `www.resurse.dev`; on any other host the site SHALL run no PostHog code and send nothing to PostHog.

#### Scenario: A local build

- **WHEN** a built page is opened on the local test server
- **THEN** `window.posthog` is undefined
- **AND** no request goes to a `posthog.com` host
- **AND** no page error occurs

#### Scenario: The production host

- **WHEN** a built page is served as `https://resurse.dev/`
- **THEN** PostHog's stub queues `init` with the new project key and the options of the `analytics` module
- **AND** the browser asks for `https://eu-assets.i.posthog.com/static/array.js`

### Requirement: The PostHog options

PostHog SHALL be initialised with `api_host` `https://eu.i.posthog.com`, `ui_host` `https://eu.posthog.com`, `defaults` `2026-08-30`, `person_profiles` `identified_only`, `persistence` `memory`, `capture_pageview` false, `capture_pageleave` true, `autocapture` false, the URL parameters `s` and `inner-s` masked, and a `before_send` step that masks the same parameters in every string an event carries.

#### Scenario: The options

- **WHEN** the options of `src/utils/analytics.ts` are read
- **THEN** each has the value above

#### Scenario: The options in the built script

- **WHEN** a built page is served as `https://resurse.dev/`
- **THEN** the `init` call PostHog's stub queues carries `persistence` `memory` and `autocapture` false

### Requirement: Exception capture covers unhandled errors only

PostHog SHALL be initialised with `capture_exceptions` as an object with `capture_unhandled_errors` true, `capture_unhandled_rejections` true and `capture_console_errors` false, all three written, so that the project's exception autocapture setting cannot change which kinds of error are captured. The project's error tracking settings still decide whether errors from browser extensions and injected browser scripts are sent, and which errors its suppression rules drop.

#### Scenario: The exception options

- **WHEN** the options of `src/utils/analytics.ts` are read, or the `init` call the stub queues on `https://resurse.dev/`
- **THEN** `capture_exceptions` is that object, with exactly those three fields

### Requirement: Session replay and surveys stay off

PostHog SHALL be initialised with `disable_session_recording` true and `disable_surveys` true, so that no setting in the PostHog project starts either.

#### Scenario: The replay and survey options

- **WHEN** the options of `src/utils/analytics.ts` are read, or the `init` call the stub queues on `https://resurse.dev/`
- **THEN** `disable_session_recording` and `disable_surveys` are both true

### Requirement: The old project's data is removed

On every full page load the site SHALL expire the old project's cookie and remove its local and session storage entries.

#### Scenario: A returning visitor

- **WHEN** a page is served as `https://resurse.dev/` to a browser holding the old project's cookie and storage entries
- **THEN** after the load the cookie and the entries are gone

### Requirement: Events carry no typed text

No event property SHALL contain text a visitor typed; a search event SHALL carry only whether a term was typed and its length, and a link that leaves the site only its host.

#### Scenario: A search

- **WHEN** a visitor searches for `css grid` from the header
- **THEN** a `search:form_submit` event is sent with `search_place` `header`, `has_term` true and `term_length` 8
- **AND** no property of any event contains `css`

#### Scenario: A page opened from a search address

- **WHEN** an event carries the search address `https://resurse.dev/cauta?s=css+grid` as its referrer, or inside a nested property
- **THEN** the `before_send` step sends it as `https://resurse.dev/cauta?s=<masked>`
- **AND** addresses with other parameters, numbers, dates and empty values pass unchanged

#### Scenario: An unhandled error on a search page

- **WHEN** PostHog captures an unhandled error as a `$exception` event whose message and one stack frame each carry a search address, such as `https://resurse.dev/cauta?s=css+grid`
- **THEN** the `before_send` step sends the message and that frame with `s=<masked>`, other parameters of the address kept
- **AND** the error's type, its other frames and every line and column number pass unchanged

### Requirement: Every page view is counted with its kind

The site SHALL send a `$pageview` on every full load, after every client-router navigation and when the browser restores a page from its back-forward cache, with the page's kind and ids, on a list page the number of resources listed, and on a resource page the resource's type, section, language and cost, read from its hero.

#### Scenario: Moving from a list to a resource

- **WHEN** a visitor opens `/r` and clicks the first resource in the list
- **THEN** the events are `$pageview` (`page_kind` `resource_index`), `list:resource_click` (`list_position` 1, the resource's id and type, `is_same_tab` true), then `$pageview` (`page_kind` `resource`, the same id, `resource_type` `text`, `section_id` `front-end`, `resource_language` `en`, `resource_cost` `gratuit`, `previous_path` `/r`, `nav_area` `resource_list`)

#### Scenario: A missing page

- **WHEN** a visitor opens an address the site does not have
- **THEN** a `$pageview` is sent with `page_kind` `not_found`

### Requirement: A page view says how it was reached

A `$pageview` sent after a client-router navigation SHALL carry `nav_area`, the part of the page that started it, read from the site's own classes and structure: `history` for back and forward, `search_form` for a search, else the link's area. A `$pageview` of a reload, of a full load from the browser history, or of a page restored from the back-forward cache SHALL carry `load_type` and no `previous_path`.

#### Scenario: Back, then a footer link

- **WHEN** a visitor opens `/r`, follows the main menu to `/front-end`, goes back and follows the footer's `/faq` link
- **THEN** the three later page views carry `nav_area` `main_menu`, `history` and `footer`

#### Scenario: A help link on the missing page

- **WHEN** a visitor follows the help list's home link on the not-found page
- **THEN** `help:link_click` (`help_link` `home`) is sent, then a `$pageview` (`page_kind` `home`) with `nav_area` `help`

#### Scenario: A reload

- **WHEN** a visitor reloads `/r`
- **THEN** the `$pageview` carries `load_type` `reload` and no `previous_path`

### Requirement: Link clicks count middle clicks and say whether the link opens in this tab

The site's link events SHALL also be sent for a middle click on a link and never for a right click. A middle click on anything but a link SHALL send nothing. `list:resource_click` and `resource:link_click` SHALL carry `is_same_tab`, true only for a primary click with no Ctrl, Meta, Alt or Shift key on a link whose target is empty or `_self`.

#### Scenario: Three clicks on a resource in a list

- **WHEN** a visitor right-clicks, then middle-clicks, then Ctrl-clicks the first resource on `/r`
- **THEN** exactly two `list:resource_click` events are sent, each with `is_same_tab` false
- **AND** the page stays on `/r`

#### Scenario: Middle clicks on buttons

- **WHEN** a visitor middle-clicks the share, save and report buttons of a resource page, the menu button, the categories panel's open and close buttons, or the help list's back button
- **THEN** none of those middle clicks sends an event
