/**
 * The browser half of the site's analytics (change posthog-setup): listeners on the document that turn a visitor's
 * actions into PostHog events, and the page views. `Analytics.astro` imports it once, so it runs once per full page
 * load; the client router keeps the document across page swaps, so the listeners stay. Where PostHog is not loaded
 * (every host but production) the calls do nothing. The events and their properties are listed in
 * `docs/agent/posthog.md`.
 *
 * Nothing is imported at run time from `astro:transitions/client`: that module brings the router, with its own
 * listeners, into this bundle. The router's events are read through a structural check, typed by `import type` only.
 */
import {
	type LinkPlace,
	type LoadType,
	type NavArea,
	type NavSource,
	type PageDetails,
	type PageKind,
	forgetOldProject,
	helpLink,
	isLinkActivation,
	isSameTabClick,
	listPosition,
	navArea,
	outboundTarget,
	pageDetails,
	pageLoadType,
	resourceAction,
	resourcePageDetails,
	searchDetails,
} from './analytics';
import { PAGE_SIZE } from '@config';
import type { TransitionBeforeSwapEvent } from 'astro:transitions/client';

/** The one PostHog method the site calls. */
interface PostHogCapture {
	capture?: (event: string, properties: Record<string, unknown>) => unknown;
}

declare global {
	interface Window {
		posthog?: PostHogCapture;
	}
}

/** The kinds of page that show a list of resources, whose page views count it. */
const LIST_KINDS: ReadonlySet<PageKind> = new Set(['section', 'category', 'subcategory', 'resource_index', 'tag', 'search']);

/** The items of the page's resource list. */
const LIST_ITEMS = 'ol.ResourceList > li.ResourceItem';

/** The path of the page before the current one, for `previous_path`; the document's referrer stays the same after a swap. */
let previousPath: string | null = null;

/** The part of the page that started the client-router navigation under way, for the next page view's `nav_area`. */
let arrival: NavArea | null = null;

/** The two fields of the router's `astro:before-swap` event that `nav_area` reads. */
type SwapFields = Pick<TransitionBeforeSwapEvent, 'navigationType' | 'sourceElement'>;

/**
 * Send one event. Never throws, and does nothing where PostHog is not loaded.
 * @param event The event's name.
 * @param properties Its properties.
 */
function track(event: string, properties: Record<string, unknown>): void {
	try {
		window.posthog?.capture?.(event, properties);
	} catch {
		// Analytics must never break the page.
	}
}

/**
 * Describe the current page.
 * @returns Its kind and ids; on a resource page also the resource's type, section, language and cost, from its hero.
 */
function currentPage(): PageDetails {
	const page = pageDetails(location.pathname, Array.from(document.body.classList));
	if (page.page_kind !== 'resource') return page;
	return { ...page, ...resourcePageDetails(document.getElementById('hero')?.dataset ?? {}) };
}

/**
 * A resource's id from the address of its page, `/r/<id>`.
 * @param href The link's address.
 * @returns The id, or undefined.
 */
function resourceIdFrom(href: string): string | undefined {
	const [first, id] = new URL(href, location.href).pathname.split('/').filter((segment) => segment !== '');
	return first === 'r' ? id : undefined;
}

/**
 * Send the page view of the current page, with its details, then remember its path. A client-router page view says
 * where it came from and how it was reached; any other one says how it was loaded, when it was not a plain load.
 * @param load How a page view that is not a client-router swap came about, or null for a plain load or a swap.
 */
function sendPageview(load: LoadType | null): void {
	const page = currentPage();
	const properties: Record<string, unknown> = { ...page };
	if (LIST_KINDS.has(page.page_kind)) properties['list_count'] = document.querySelectorAll(LIST_ITEMS).length;
	if (load !== null) {
		properties['load_type'] = load;
	} else {
		if (previousPath !== null) properties['previous_path'] = previousPath;
		if (arrival !== null) properties['nav_area'] = arrival;
	}
	arrival = null;
	track('$pageview', properties);
	previousPath = location.pathname;
}

/**
 * The type of the document's navigation entry, read so that an old browser cannot throw before the listeners start.
 * @returns `navigate`, `reload`, `back_forward` or `prerender`, or undefined when the browser gives none.
 */
function navigationEntryType(): string | undefined {
	try {
		const [entry] = performance.getEntriesByType('navigation');
		return entry !== undefined && 'type' in entry && typeof entry.type === 'string' ? entry.type : undefined;
	} catch {
		return undefined;
	}
}

/**
 * A page the browser restored from its back-forward cache runs no script again, and PostHog sends nothing: send its
 * page view, which also gives the next `$pageleave` a page view of its own.
 * @param event The page's `pageshow`.
 */
function onPageShow(event: PageTransitionEvent): void {
	if (event.persisted) sendPageview(pageLoadType(undefined, true));
}

/**
 * Check that an event is the router's `astro:before-swap`, by its fields rather than its class, whose import would
 * bring the router module into this bundle.
 * @param event The event.
 * @returns True when it carries a navigation type.
 */
function isSwapEvent(event: Event): event is Event & SwapFields {
	return 'navigationType' in event && typeof event.navigationType === 'string';
}

/**
 * Where a link sits on the page.
 * @param link The link.
 * @returns The help list, the footer, the header, or the content.
 */
function linkPlace(link: Element): LinkPlace {
	if (link.closest('[data-help-links]') !== null) return 'help';
	if (link.closest('footer') !== null) return 'footer';
	if (link.closest('header') !== null) return 'header';
	return 'content';
}

/**
 * Describe what started a client-router navigation.
 * @param element The router's source element: the link, or the form or its submit button; undefined for back and forward.
 * @returns A link with its classes and place, a form, or nothing.
 */
function navSource(element: Element | undefined): NavSource {
	if (element === undefined) return { kind: 'none' };
	if (element.closest('form') !== null) return { kind: 'form' };
	const link = element.closest('a');
	if (link === null) return { kind: 'none' };
	return { kind: 'link', classes: Array.from(link.classList), place: linkPlace(link) };
}

/**
 * Remember how the coming page swap was started, for the page view that follows it.
 * @param event The router's `astro:before-swap`.
 */
function onBeforeSwap(event: Event): void {
	if (!isSwapEvent(event)) return;
	const source = event.sourceElement instanceof Element ? event.sourceElement : undefined;
	arrival = navArea(event.navigationType, navSource(source));
}

/**
 * The click on a resource's title in a list.
 * @param link The link.
 * @param page The current page.
 * @param event The click, or the middle click.
 */
function trackListClick(link: HTMLAnchorElement, page: PageDetails, event: MouseEvent): void {
	const items = Array.from(document.querySelectorAll<HTMLElement>(LIST_ITEMS));
	const item = link.closest<HTMLElement>('li.ResourceItem');
	const index = item === null ? -1 : items.indexOf(item);
	track('list:resource_click', {
		...page,
		resource_id: resourceIdFrom(link.href),
		resource_type: link.dataset['resourceType'],
		...(index < 0 ? {} : { list_position: listPosition(index, page.list_page, PAGE_SIZE) }),
		list_count: items.length,
		is_same_tab: isSameTabClick(event, link.target),
	});
}

/**
 * The click on a button of a resource: share, save, report, or the check mark in a list.
 * @param button The button.
 * @param page The current page.
 * @returns True when the button is one of them.
 */
function trackResourceAction(button: HTMLButtonElement, page: PageDetails): boolean {
	const classes = [button, ...Array.from(button.querySelectorAll('[class]'))].flatMap((element) => Array.from(element.classList));
	const action = resourceAction(classes);
	if (action === null) return false;
	const listLink = button.closest('li.ResourceItem')?.querySelector<HTMLAnchorElement>('a.ResourceLink');
	track('resource:action_click', { ...page, action, ...(listLink ? { resource_id: resourceIdFrom(listLink.href) } : {}) });
	return true;
}

/**
 * Turn a click into an event: the menu, the categories panel, a resource's buttons and links, the help list, and
 * links that leave the site. It listens after the components' own handlers, so a toggle already shows its new state.
 * A middle click (`auxclick` with button 1) counts on links only; a right click and every other button count nowhere.
 * @param event The click, or the middle click.
 */
function onClick(event: MouseEvent): void {
	if (!(event.target instanceof Element) || !isLinkActivation(event.type, event.button)) return;
	const target = event.target;
	if (event.type === 'auxclick' && target.closest('a[href]') === null) return;
	const page = currentPage();

	const menu = target.closest('#menuTrigger');
	if (menu !== null) {
		track('menu:button_click', { ...page, is_open: menu.getAttribute('aria-expanded') === 'true' });
		return;
	}
	const panel = target.closest('#subnavTrigger, #closeSubnav');
	if (panel !== null) {
		track('categories:panel_click', { ...page, is_open: document.body.classList.contains('ActiveSubnav'), via: panel.id === 'subnavTrigger' ? 'trigger' : 'close_button' });
		return;
	}
	const help = target.closest('[data-help-links] a, [data-help-links] button');
	if (help !== null) {
		const name = helpLink(help.tagName, help.getAttribute('href'));
		if (name !== null) track('help:link_click', { ...page, help_link: name });
		return;
	}
	const button = target.closest('button');
	if (button !== null && trackResourceAction(button, page)) return;

	const link = target.closest('a');
	if (link === null) return;
	if (link.matches('a.ResourceLink')) {
		trackListClick(link, page, event);
		return;
	}
	const outbound = outboundTarget(link.href, location.href);
	if (outbound === null) return;
	if (link.matches('a.HeroResourceLink, a.HeroVisual') && !outbound.is_mailto) {
		track('resource:link_click', {
			...page,
			link_place: link.matches('a.HeroResourceLink') ? 'title' : 'image',
			destination_host: outbound.destination_host,
			is_same_tab: isSameTabClick(event, link.target),
		});
		return;
	}
	// A help-list link returned above, so the place is the header, the footer or the content.
	track('outbound:link_click', { ...page, ...outbound, link_area: linkPlace(link) });
}

/**
 * A search: whether words were typed and how many characters, never the words.
 * @param event The form's submission.
 */
function onSubmit(event: SubmitEvent): void {
	if (!(event.target instanceof HTMLFormElement)) return;
	const field = event.target.querySelector('input[name="s"], input[name="inner-s"]');
	if (!(field instanceof HTMLInputElement)) return;
	track('search:form_submit', { ...currentPage(), search_place: event.target.closest('header') ? 'header' : 'list', ...searchDetails(field.value) });
}

/**
 * A filter or a sort choice of a list.
 * @param event The change.
 */
function onChange(event: Event): void {
	const input = event.target;
	if (!(input instanceof HTMLInputElement)) return;
	if (input.classList.contains('FilterOptionCheckbox')) {
		track('list:filter_update', { ...currentPage(), filter_group: input.name, filter_option: input.value, is_checked: input.checked });
	} else if (input.classList.contains('FilterOptionRadio')) {
		track('list:sort_update', { ...currentPage(), sort_option: input.value });
	}
}

/**
 * The filter or sort panel of a list, opened or closed. A `toggle` does not bubble, so this listens in the capture
 * phase.
 * @param event The toggle.
 */
function onToggle(event: Event): void {
	const details = event.target;
	if (!(details instanceof HTMLDetailsElement) || !details.classList.contains('FilterOptions')) return;
	track('list:panel_click', { ...currentPage(), panel: details.querySelector('.FilterOptionRadio') === null ? 'filter' : 'sort', is_open: details.open });
}

/**
 * Get a storage, or one that holds nothing when the browser refuses access.
 * @param get Reads the storage.
 * @returns The storage, or a stand-in.
 */
function storageOrNone(get: () => Storage): Pick<Storage, 'removeItem'> {
	try {
		return get();
	} catch {
		return { removeItem: (): void => undefined };
	}
}

/**
 * Start: remove the old project's data, send the first page view, and listen. The page view after a swap is sent
 * through a wrapper, so the event is not taken for its argument.
 */
export function startAnalytics(): void {
	forgetOldProject(
		document,
		storageOrNone(() => window.localStorage),
		storageOrNone(() => window.sessionStorage)
	);
	sendPageview(pageLoadType(navigationEntryType(), false));
	document.addEventListener('astro:before-swap', onBeforeSwap);
	document.addEventListener('astro:after-swap', () => sendPageview(null));
	window.addEventListener('pageshow', onPageShow);
	document.addEventListener('click', onClick);
	document.addEventListener('auxclick', onClick);
	document.addEventListener('submit', onSubmit, true);
	document.addEventListener('change', onChange);
	document.addEventListener('toggle', onToggle, true);
}
