/**
 * What the site sends to PostHog, and from where (OpenSpec change posthog-setup). Everything here is pure: the script
 * `/analytics.js` (written by `src/pages/analytics.js.ts`) carries the key, the options and the `before_send` step, the
 * browser module `analyticsClient.ts` builds its events with the helpers, and `test/analytics.test.ts` checks both. The
 * event list is in `docs/agent/posthog.md`.
 */

/** The public key of the site's PostHog project (EU Cloud). PostHog's project keys are write-only and public by design. */
export const POSTHOG_PROJECT_TOKEN = 'phc_qu93fBxseALeG8HEjouBK4EJji5iaCQYJhq5jELLq2h7';

/**
 * The key of the project the site used until 2026-11-24, kept only to remove its cookie and storage entries from
 * returning visitors. Its cookie lasted 365 days, so the key and the removal can go after 2027-12-01.
 */
export const OLD_POSTHOG_PROJECT_TOKEN = 'phc_wb5P7m3bcrkro9NUkHNWwz4FC9af9KMPU8ZXLOEcu3J';

/** The hosts where PostHog runs. Local builds, the browser tests and every other host run no PostHog code. */
export const ANALYTICS_HOSTNAMES: readonly string[] = ['resurse.dev', 'www.resurse.dev'];

/** The domain PostHog gave its cookie on the production site: the site's own domain, shared by its subdomains. */
const SITE_COOKIE_DOMAIN = '.resurse.dev';

/**
 * PostHog's options. `defaults` pins the behaviour of that date while the snippet loads PostHog's current library.
 * No person profiles for anonymous visitors, nothing kept in the browser (`memory`, the owner's decision N3 A of
 * 2026-11-24), page views sent by `analyticsClient.ts` with the page's details, and the search parameters masked in
 * every recorded address. Autocapture off: it sends full outbound addresses, link text and e-mail addresses. Exception
 * capture on for unhandled errors and promise rejections, console errors off (decision X1 A); all three fields are
 * written, because PostHog fills a missing one with false, and `before_send` masks the search words in each exception.
 * Session replay and surveys pinned off (decision X2 A), so a setting in the PostHog project cannot start them.
 */
export const POSTHOG_OPTIONS = {
	api_host: 'https://eu.i.posthog.com',
	ui_host: 'https://eu.posthog.com',
	defaults: '2026-08-30',
	person_profiles: 'identified_only',
	persistence: 'memory',
	capture_pageview: false,
	capture_pageleave: true,
	mask_personal_data_properties: true,
	custom_personal_data_properties: ['s', 'inner-s'],
	autocapture: false,
	capture_exceptions: { capture_unhandled_errors: true, capture_unhandled_rejections: true, capture_console_errors: false },
	disable_session_recording: true,
	disable_surveys: true,
} as const;

/**
 * PostHog's `before_send` step: masks the search parameters `s` and `inner-s` in every string an event carries, where
 * PostHog's own masking does not reach (the referrer, nested properties, stack frames). `posthogScript` copies this
 * function's source into `/analytics.js`, so it uses nothing from outside its own body.
 * @param event The event PostHog is about to send, or null when an earlier step dropped it.
 * @returns A copy with those parameters' values replaced by `<masked>`; numbers, dates and every other value as they were.
 */
export function maskSearchWords<T>(event: T): T {
	const mask = (value: unknown): unknown => {
		if (typeof value === 'string') return value.replace(/([?&](?:s|inner-s)=)[^&#]*/g, '$1<masked>');
		if (Array.isArray(value)) return value.map(mask);
		if (Object.prototype.toString.call(value) !== '[object Object]') return value;
		return Object.fromEntries(Object.entries(value as object).map(([key, entry]) => [key, mask(entry)]));
	};
	return mask(event) as T;
}

/**
 * PostHog's snippet, as its installation page gives it on 2026-11-24: a stub that queues calls until PostHog's library,
 * loaded from the assets host, takes over. Vendor code kept as text: the page runs it inline, and the type check and
 * lint, which cannot read it as PostHog writes it, do not see it.
 */
const POSTHOG_SNIPPET =
	'!function(t,e){var o,n,p,r;e.__SV||(window.posthog && window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}p||((p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",p.onerror=function(){p=null},(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r));var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);';

/**
 * The script `/analytics.js`, which `PostHog.astro` loads: on a production host, and once per document, PostHog's
 * snippet, then `init`. The client router can run a script again on a page swap; PostHog's Astro guide guards it the
 * same way.
 * @param token The project key.
 * @param options PostHog's options.
 * @param hostnames The hosts where PostHog runs.
 * @param beforeSend The source of the `before_send` function, which cannot travel in JSON with the options.
 * @returns The script's text, with no `<` in the values, so it cannot end a `<script>` element early.
 */
export function posthogScript(token: string, options: Readonly<Record<string, unknown>>, hostnames: readonly string[], beforeSend: string): string {
	const json = (value: unknown): string => JSON.stringify(value).replaceAll('<', '\\u003c');
	return `if(${json(hostnames)}.includes(location.hostname)&&!window.__posthog_initialized){window.__posthog_initialized=true;${POSTHOG_SNIPPET}posthog.init(${json(token)},Object.assign(${json(options)},{before_send:${beforeSend}}));}`;
}

/** The kinds of page an event can come from. */
export type PageKind = 'home' | 'section' | 'category' | 'subcategory' | 'resource' | 'resource_index' | 'tag' | 'tag_index' | 'search' | 'login' | 'not_found' | 'text';

/** The ids a page carries in its address. */
type PageId = 'section_id' | 'category_id' | 'subcategory_id' | 'resource_id' | 'tag_id';

/** A resource's cost, in the words of the list filter's `costuri` group. */
export type ResourceCost = 'gratuit' | 'premium';

/**
 * What a resource page adds to its events, read from its hero. There `section_id` is the resource's own section; on a
 * list page it comes from the address, so the two never meet on one event.
 */
export type ResourcePageDetails = { resource_type?: string; section_id?: string; resource_language?: string; resource_cost?: ResourceCost };

/** What every event says about the page it came from. */
export type PageDetails = { page_kind: PageKind; list_page?: number } & Partial<Record<PageId, string>> & ResourcePageDetails;

/** The list pages, by the template class of their body: their kind and the ids their address holds, in order. */
const LIST_TEMPLATES: ReadonlyMap<string, { kind: PageKind; ids: readonly PageId[] }> = new Map([
	['SectionPage', { kind: 'section', ids: ['section_id'] }],
	['CategoryPage', { kind: 'category', ids: ['section_id', 'category_id'] }],
	['SubcategoryPage', { kind: 'subcategory', ids: ['section_id', 'category_id', 'subcategory_id'] }],
]);

/** A list page's number in its address: the segment after the ids, digits only. */
const LIST_PAGE = /^\d+$/;

/**
 * Check whether PostHog may run on a host.
 * @param hostname The page's host name, as `location.hostname` gives it.
 * @returns True on the production hosts only.
 */
export function isAnalyticsHost(hostname: string): boolean {
	return ANALYTICS_HOSTNAMES.includes(hostname);
}

/**
 * Describe a list page from its address.
 * @param kind The page's kind.
 * @param ids The ids its address holds, in order.
 * @param segments The address's segments.
 * @returns The kind, the ids, and the list page when the address names one.
 */
function listPageDetails(kind: PageKind, ids: readonly PageId[], segments: readonly string[]): PageDetails {
	const details: PageDetails = { page_kind: kind };
	ids.forEach((id, index) => {
		const value = segments[index];
		if (value !== undefined) details[id] = value;
	});
	const page = segments[ids.length];
	if (page !== undefined && LIST_PAGE.test(page)) details.list_page = Number(page);
	return details;
}

/**
 * Describe the page an event comes from.
 * @param pathname The page's path, as `location.pathname` gives it.
 * @param classes The classes of the page's `<body>`: the layout writes the page's template there.
 * @returns The kind of page and the ids in its address.
 */
export function pageDetails(pathname: string, classes: readonly string[]): PageDetails {
	if (classes.includes('ErrorPage')) return { page_kind: 'not_found' };
	const segments = pathname.split('/').filter((segment) => segment !== '');
	const [first, second] = segments;
	if (first === undefined) return { page_kind: 'home' };
	if (first === 'r') return second === undefined ? { page_kind: 'resource_index' } : { page_kind: 'resource', resource_id: second };
	if (first === 't') return second === undefined ? { page_kind: 'tag_index' } : { page_kind: 'tag', tag_id: second };
	if (first === 'cauta') return { page_kind: 'search' };
	if (first === 'login') return { page_kind: 'login' };
	for (const [template, { kind, ids }] of LIST_TEMPLATES) {
		if (classes.includes(template)) return listPageDetails(kind, ids, segments);
	}
	return { page_kind: 'text' };
}

/**
 * A resource's position in a list, counted from 1 across the list's pages.
 * @param index Its index on the page, from 0.
 * @param listPage The list page, when the address names one; the first page names none.
 * @param pageSize How many resources a list page holds.
 * @returns The position.
 */
export function listPosition(index: number, listPage: number | undefined, pageSize: number): number {
	return ((listPage ?? 1) - 1) * pageSize + index + 1;
}

/**
 * What a search event says about the words typed: whether there were any and how many characters, never the words.
 * @param term The search field's value.
 * @returns Whether a term was typed, and its length without the spaces around it.
 */
export function searchDetails(term: string): { has_term: boolean; term_length: number } {
	const length = Array.from(term.trim()).length;
	return { has_term: length > 0, term_length: length };
}

/**
 * Where a link that leaves the site goes: its host only, so no path, query or e-mail address is sent.
 * @param href The link's address, as written or resolved.
 * @param pageUrl The address of the page the link is on.
 * @returns The host, or only that it is an e-mail link; null for a link inside the site or one that is not a web link.
 */
export function outboundTarget(href: string, pageUrl: string): { destination_host: string; is_mailto: false } | { is_mailto: true } | null {
	let url: URL;
	try {
		url = new URL(href, pageUrl);
	} catch {
		return null;
	}
	if (url.protocol === 'mailto:') return { is_mailto: true };
	if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
	if (url.origin === new URL(pageUrl).origin) return null;
	return { destination_host: url.hostname, is_mailto: false };
}

/** The actions of a resource's buttons, named by PostHog's event. */
export type ResourceActionName = 'share' | 'save' | 'report' | 'mark_done';

/** The class that marks each resource button: the check mark in a list, and the icons of the action list. */
const RESOURCE_ACTIONS: ReadonlyMap<string, ResourceActionName> = new Map([
	['ResourceStatus', 'mark_done'],
	['IconShare', 'share'],
	['IconLike', 'save'],
	['IconReport', 'report'],
]);

/**
 * Name the action of a resource button.
 * @param classes The button's classes and those of the elements inside it.
 * @returns The action, or null for any other button.
 */
export function resourceAction(classes: readonly string[]): ResourceActionName | null {
	for (const name of classes) {
		const action = RESOURCE_ACTIONS.get(name);
		if (action !== undefined) return action;
	}
	return null;
}

/** The links of the help list, named by PostHog's event. */
export type HelpLinkName = 'back' | 'home' | 'search' | 'contact' | 'email';

/** The help list's links to pages of the site, by their address. */
const HELP_LINKS: ReadonlyMap<string, HelpLinkName> = new Map([
	['/', 'home'],
	['/cauta', 'search'],
	['/contact', 'contact'],
]);

/**
 * Name a link of the help list (the not-found page and the empty lists).
 * @param tagName The element's tag name: its one button goes back a page.
 * @param href The link's address as written, or null.
 * @returns The link's name, or null for anything else.
 */
export function helpLink(tagName: string, href: string | null): HelpLinkName | null {
	if (tagName === 'BUTTON') return 'back';
	if (href === null) return null;
	if (href.startsWith('mailto:')) return 'email';
	return HELP_LINKS.get(href) ?? null;
}

/**
 * Read a resource page's details from the data attributes of its hero.
 * @param data The hero's `dataset`: `resourceType`, `sectionId`, `resourceLanguage` and `resourceCost`.
 * @returns The details that are set; an empty value is left out, and the cost only when it is `gratuit` or `premium`.
 */
export function resourcePageDetails(data: Readonly<Record<string, string | undefined>>): ResourcePageDetails {
	const details: ResourcePageDetails = {};
	const { resourceType, sectionId, resourceLanguage, resourceCost: cost } = data;
	if (resourceType) details.resource_type = resourceType;
	if (sectionId) details.section_id = sectionId;
	if (resourceLanguage) details.resource_language = resourceLanguage;
	if (cost === 'gratuit' || cost === 'premium') details.resource_cost = cost;
	return details;
}

/**
 * Name a resource's cost for its page's hero.
 * @param price The resource's price; 0 is free.
 * @returns `gratuit` for 0, `premium` above it, or undefined when the resource has no price.
 */
export function resourceCost(price: number | undefined): ResourceCost | undefined {
	if (price === undefined) return undefined;
	return price > 0 ? 'premium' : 'gratuit';
}

/** Where a link sits on the page, for `nav_area` when none of its classes names an area. */
export type LinkPlace = 'help' | 'footer' | 'header' | 'content';

/** The part of the page that started a client-router navigation. */
export type NavArea =
	'history' | 'search_form' | 'logo' | 'main_menu' | 'account' | 'breadcrumb' | 'category_nav' | 'classification' | 'tag' | 'pagination' | 'resource_list' | LinkPlace;

/** What started a client-router navigation: a link, with its classes and its place, a form, or nothing named. */
export type NavSource = { kind: 'link'; classes: readonly string[]; place: LinkPlace } | { kind: 'form' } | { kind: 'none' };

/**
 * The link classes of the components that name an area. A link carries at most one of them. The unit test checks that
 * each is still written in a component: renaming one there needs this map changed too.
 */
export const NAV_AREA_CLASSES: ReadonlyMap<string, NavArea> = new Map([
	['Logo', 'logo'],
	['MainMenuLink', 'main_menu'],
	['Login', 'account'],
	['BreadcrumbLink', 'breadcrumb'],
	['ListNavLink', 'category_nav'],
	['ListSubNavLink', 'category_nav'],
	['ClassificationLink', 'classification'],
	['ResourceTagLink', 'tag'],
	['PaginationLink', 'pagination'],
	['ResourceLink', 'resource_list'],
]);

/**
 * Name the part of the page behind a client-router page view: back and forward first, then a search form, then the
 * link's class, then its place.
 * @param navigationType The router's navigation type: `push`, `replace` or `traverse`.
 * @param source What started the navigation.
 * @returns The area, or null when the router names no source.
 */
export function navArea(navigationType: string, source: NavSource): NavArea | null {
	if (navigationType === 'traverse') return 'history';
	if (source.kind === 'form') return 'search_form';
	if (source.kind === 'none') return null;
	for (const name of source.classes) {
		const area = NAV_AREA_CLASSES.get(name);
		if (area !== undefined) return area;
	}
	return source.place;
}

/** How a page view that is not a client-router swap came about. */
export type LoadType = 'reload' | 'back_forward' | 'back_forward_cache';

/**
 * Name a page view that is not a client-router swap.
 * @param navigationEntryType The type of the document's navigation entry, when the browser gives one.
 * @param restored True when the browser restored the page from its back-forward cache; the entry then keeps its old type.
 * @returns `back_forward_cache` for a restore, `reload` or `back_forward` from the entry, else null.
 */
export function pageLoadType(navigationEntryType: string | undefined, restored: boolean): LoadType | null {
	if (restored) return 'back_forward_cache';
	if (navigationEntryType === 'reload' || navigationEntryType === 'back_forward') return navigationEntryType;
	return null;
}

/** The mouse buttons and keys of a click. */
export interface LinkClick {
	button: number;
	ctrlKey: boolean;
	metaKey: boolean;
	altKey: boolean;
	shiftKey: boolean;
}

/**
 * Tell whether a click opens a link in this tab, by the client router's own rule: the primary button, no Ctrl, Meta,
 * Alt or Shift key, and a link whose target is empty or `_self`.
 * @param click The click.
 * @param target The link's `target`.
 * @returns True only when the link opens in this tab.
 */
export function isSameTabClick(click: LinkClick, target: string): boolean {
	const modified = click.ctrlKey || click.metaKey || click.altKey || click.shiftKey;
	return click.button === 0 && !modified && (target === '' || target === '_self');
}

/**
 * Tell whether a mouse event can open a link: a click with the primary button, or a middle click, which browsers send
 * as `auxclick`.
 * @param type The event's type.
 * @param button The event's button.
 * @returns True for those two, false for a right click and every other button.
 */
export function isLinkActivation(type: string, button: number): boolean {
	return (type === 'click' && button === 0) || (type === 'auxclick' && button === 1);
}

/**
 * The names PostHog gave the old project's cookie and storage entries: the main entry `ph_<key>_posthog`, used for
 * the cookie and in both storages, its split entries, the consent entry, and the window entries of the session.
 * @returns The cookie's name and the local and session storage keys.
 */
export function oldProjectStorageNames(): { cookie: string; local: string[]; session: string[] } {
	const key = OLD_POSTHOG_PROJECT_TOKEN;
	const main = `ph_${key}_posthog`;
	return {
		cookie: main,
		local: [main, `${main}__flags`, `${main}__surveys`, `__ph_opt_in_out_${key}`],
		session: [main, `ph_${key}_window_id`, `ph_${key}_primary_window_exists`],
	};
}

/**
 * Remove keys from a storage, ignoring a browser that refuses access: such a browser holds none of them.
 * @param storage The storage.
 * @param keys The keys.
 */
function removeAll(storage: Pick<Storage, 'removeItem'>, keys: readonly string[]): void {
	try {
		for (const key of keys) storage.removeItem(key);
	} catch {
		// Storage refused: nothing to remove.
	}
}

/**
 * Remove the old project's data from a returning visitor's browser: expire its cookie on the page's host and on the
 * site's domain, and remove its storage entries.
 * @param target Where cookies are written: the document.
 * @param target.cookie The cookie string to write.
 * @param local The local storage.
 * @param session The session storage.
 */
export function forgetOldProject(target: { cookie: string }, local: Pick<Storage, 'removeItem'>, session: Pick<Storage, 'removeItem'>): void {
	const names = oldProjectStorageNames();
	const expired = `${names.cookie}=; Max-Age=0; Path=/; SameSite=Lax`;
	target.cookie = expired;
	target.cookie = `${expired}; Domain=${SITE_COOKIE_DOMAIN}`;
	removeAll(local, names.local);
	removeAll(session, names.session);
}
