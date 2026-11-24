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

PostHog SHALL be initialised with `api_host` `https://eu.i.posthog.com`, `ui_host` `https://eu.posthog.com`, `defaults` `2026-08-30`, `person_profiles` `identified_only`, `persistence` `memory`, `capture_pageview` false, `capture_pageleave` true, `autocapture` false, `capture_exceptions` false, the URL parameters `s` and `inner-s` masked, and a `before_send` step that masks the same parameters in every string an event carries.

#### Scenario: The options

- **WHEN** the options of `src/utils/analytics.ts` are read
- **THEN** each has the value above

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

### Requirement: Every page view is counted with its kind

The site SHALL send a `$pageview` on every full load and after every client-router navigation, with the page's kind, ids and, on a list page, the number of resources listed.

#### Scenario: Moving from a list to a resource

- **WHEN** a visitor opens `/r` and clicks the first resource in the list
- **THEN** the events are `$pageview` (`page_kind` `resource_index`), `list:resource_click` (`list_position` 1, the resource's id and type), then `$pageview` (`page_kind` `resource`, the same id, `previous_path` `/r`)

#### Scenario: A missing page

- **WHEN** a visitor opens an address the site does not have
- **THEN** a `$pageview` is sent with `page_kind` `not_found`
