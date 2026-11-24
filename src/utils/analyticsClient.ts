/**
 * The browser half of the site's analytics (change posthog-setup): listeners on the document that turn a visitor's
 * actions into PostHog events, and the page views. `Analytics.astro` imports it once, so it runs once per full page
 * load; the client router keeps the document across page swaps, so the listeners stay. Where PostHog is not loaded
 * (every host but production) the calls do nothing. The events and their properties are listed in
 * `docs/agent/posthog.md`.
 */
import { type PageDetails, type PageKind, forgetOldProject, helpLink, listPosition, outboundTarget, pageDetails, resourceAction, searchDetails } from './analytics';
import { PAGE_SIZE } from '@config';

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
 * @returns Its kind and ids.
 */
function currentPage(): PageDetails {
	return pageDetails(location.pathname, Array.from(document.body.classList));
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

/** Send the page view of the current page, with its details, then remember its path. */
function sendPageview(): void {
	const page = currentPage();
	const properties: Record<string, unknown> = { ...page };
	if (LIST_KINDS.has(page.page_kind)) properties['list_count'] = document.querySelectorAll(LIST_ITEMS).length;
	if (previousPath !== null) properties['previous_path'] = previousPath;
	track('$pageview', properties);
	previousPath = location.pathname;
}

/**
 * The click on a resource's title in a list.
 * @param link The link.
 * @param page The current page.
 */
function trackListClick(link: HTMLAnchorElement, page: PageDetails): void {
	const items = Array.from(document.querySelectorAll<HTMLElement>(LIST_ITEMS));
	const item = link.closest<HTMLElement>('li.ResourceItem');
	const index = item === null ? -1 : items.indexOf(item);
	track('list:resource_click', {
		...page,
		resource_id: resourceIdFrom(link.href),
		resource_type: link.dataset['resourceType'],
		...(index < 0 ? {} : { list_position: listPosition(index, page.list_page, PAGE_SIZE) }),
		list_count: items.length,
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
 * @param event The click.
 */
function onClick(event: MouseEvent): void {
	if (!(event.target instanceof Element)) return;
	const target = event.target;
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
		trackListClick(link, page);
		return;
	}
	const outbound = outboundTarget(link.href, location.href);
	if (outbound === null) return;
	if (link.matches('a.HeroResourceLink, a.HeroVisual') && !outbound.is_mailto) {
		track('resource:link_click', {
			...page,
			resource_type: link.closest<HTMLElement>('[data-resource-type]')?.dataset['resourceType'],
			link_place: link.matches('a.HeroResourceLink') ? 'title' : 'image',
			destination_host: outbound.destination_host,
		});
		return;
	}
	track('outbound:link_click', { ...page, ...outbound, link_area: link.closest('header') ? 'header' : link.closest('footer') ? 'footer' : 'content' });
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

/** Start: remove the old project's data, send the first page view, and listen. */
export function startAnalytics(): void {
	forgetOldProject(
		document,
		storageOrNone(() => window.localStorage),
		storageOrNone(() => window.sessionStorage)
	);
	sendPageview();
	document.addEventListener('astro:after-swap', sendPageview);
	document.addEventListener('click', onClick);
	document.addEventListener('submit', onSubmit, true);
	document.addEventListener('change', onChange);
	document.addEventListener('toggle', onToggle, true);
}
