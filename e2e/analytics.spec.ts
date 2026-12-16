// What the site sends to PostHog (OpenSpec change posthog-setup, 2026-11-24). The expected events are written from the
// change's design. PostHog's library never loads here: every host but the local server is blocked.
import { expect, test } from './site.ts';
import { ORIGIN } from './server.ts';
import type { Page } from '@playwright/test';

/** One call the site made: the event's name and its properties. */
type Sent = [string, Record<string, unknown>];

/** The old project's key, written by hand from `PostHog.astro` before this change. */
const OLD = 'phc_wb5P7m3bcrkro9NUkHNWwz4FC9af9KMPU8ZXLOEcu3J';

/**
 * Put a stand-in for PostHog on the page before its own scripts run. It keeps every capture call in order.
 * @param page The page.
 */
async function recordEvents(page: Page): Promise<void> {
	await page.addInitScript(() => {
		const sent: unknown[] = [];
		const scope = globalThis as Record<string, unknown>;
		scope['e2eSent'] = sent;
		scope['posthog'] = { capture: (event: string, properties: unknown): number => sent.push([event, properties]) };
	});
}

/**
 * The calls the page has made so far.
 * @param page The page.
 * @returns The calls, in order.
 */
async function sent(page: Page): Promise<Sent[]> {
	return page.evaluate(() => (globalThis as Record<string, unknown>)['e2eSent'] as Sent[]);
}

/**
 * Wait until the page has made `count` calls, then return them.
 * @param page The page.
 * @param count How many calls to wait for.
 * @returns The calls, in order.
 */
async function sentAtLeast(page: Page, count: number): Promise<Sent[]> {
	await expect.poll(async () => (await sent(page)).length).toBeGreaterThanOrEqual(count);
	return sent(page);
}

/**
 * Keep the browser from scrolling on a middle click. On Windows, Chromium starts its middle-click scrolling when the
 * middle button goes down outside a link, and the next click only ends it: without this, a click after an odd number
 * of middle clicks on buttons did nothing (2026-11-24). Cancelling that press stops the scrolling; the browser still
 * sends the page the middle click's `auxclick`.
 * @param page The page.
 */
async function withoutMiddleClickScrolling(page: Page): Promise<void> {
	await page.addInitScript(() => {
		document.addEventListener(
			'mousedown',
			(event) => {
				if (event.button === 1) event.preventDefault();
			},
			true
		);
	});
}

test('a list, a click on a resource and the resource page are counted with their details', async ({ page, errors }) => {
	await recordEvents(page);
	await page.goto('/r');
	expect(await sentAtLeast(page, 1)).toEqual([['$pageview', { page_kind: 'resource_index', list_count: 5 }]]);

	await page.locator('a.ResourceLink[href="/r/complete-beginners-guide-to-information-architecture"]').click();
	await page.waitForURL('**/r/complete-beginners-guide-to-information-architecture');
	// Changed 2026-11-24 by the product events (OpenSpec change posthog-setup, tasks section 7): a client-router page
	// view says how it was reached, a resource page's events carry the resource's type, section, language and cost, and
	// the two resource link events say whether the link opens in this tab.
	expect(await sentAtLeast(page, 3)).toEqual([
		['$pageview', { page_kind: 'resource_index', list_count: 5 }],
		[
			'list:resource_click',
			{
				page_kind: 'resource_index',
				resource_id: 'complete-beginners-guide-to-information-architecture',
				resource_type: 'text',
				list_position: 1,
				list_count: 5,
				is_same_tab: true,
			},
		],
		[
			'$pageview',
			{
				page_kind: 'resource',
				resource_id: 'complete-beginners-guide-to-information-architecture',
				resource_type: 'text',
				section_id: 'front-end',
				resource_language: 'en',
				resource_cost: 'gratuit',
				previous_path: '/r',
				nav_area: 'resource_list',
			},
		],
	]);
	expect(errors).toEqual([]);
});

test('the resource link sends its host only, and the new tab it opens reaches no other host', { tag: '@desktop-only' }, async ({ page, errors }) => {
	await recordEvents(page);
	await page.goto('/r/resilient-web-design');
	await sentAtLeast(page, 1);
	const outside: string[] = [];
	page.context().on('requestfinished', (request) => {
		if (new URL(request.url()).origin !== ORIGIN) outside.push(request.url());
	});
	const popup = page.waitForEvent('popup');
	await page.locator('a.HeroResourceLink').click();
	await (await popup).close();
	// Changed 2026-11-24 by the product events (OpenSpec change posthog-setup, tasks section 7): a client-router page
	// view says how it was reached, a resource page's events carry the resource's type, section, language and cost, and
	// the two resource link events say whether the link opens in this tab.
	expect((await sentAtLeast(page, 2))[1]).toEqual([
		'resource:link_click',
		{
			page_kind: 'resource',
			resource_id: 'resilient-web-design',
			resource_type: 'carte',
			section_id: 'front-end',
			resource_language: 'en',
			resource_cost: 'gratuit',
			link_place: 'title',
			destination_host: 'resilientwebdesign.com',
			is_same_tab: false,
		},
	]);
	expect(outside).toEqual([]);
	expect(errors).toEqual([]);
});

test('a search sends whether words were typed and how many characters, never the words', async ({ page, errors, narrow }) => {
	await recordEvents(page);
	await page.goto('/');
	await sentAtLeast(page, 1);
	const expected: Sent[] = [['$pageview', { page_kind: 'home' }]];
	if (narrow) {
		await page.locator('#menuTrigger').click();
		expected.push(['menu:button_click', { page_kind: 'home', is_open: true }]);
	}
	await page.locator('#s').fill('css grid');
	await page.locator('#s').press('Enter');
	await page.waitForURL('**/cauta?s=*');
	expected.push(['search:form_submit', { page_kind: 'home', search_place: 'header', has_term: true, term_length: 8 }]);
	// Changed 2026-11-24 by the product events (OpenSpec change posthog-setup, tasks section 7): a client-router page
	// view says how it was reached, a resource page's events carry the resource's type, section, language and cost, and
	// the two resource link events say whether the link opens in this tab.
	expected.push(['$pageview', { page_kind: 'search', list_count: 5, previous_path: '/', nav_area: 'search_form' }]);
	const calls = await sentAtLeast(page, expected.length);
	expect(calls).toEqual(expected);
	expect(JSON.stringify(calls)).not.toContain('css');
	expect(errors).toEqual([]);
});

test('the filter panel and a filter are counted', { tag: '@desktop-only' }, async ({ page, errors }) => {
	await recordEvents(page);
	await page.goto('/front-end');
	await sentAtLeast(page, 1);
	await page.locator('details.FilterOptions summary').first().click();
	await page.locator('input.FilterOptionCheckbox[name="tip"][value="video"]').uncheck();
	const calls = await sentAtLeast(page, 3);
	expect(calls.slice(1)).toEqual([
		['list:panel_click', { page_kind: 'section', section_id: 'front-end', panel: 'filter', is_open: true }],
		['list:filter_update', { page_kind: 'section', section_id: 'front-end', filter_group: 'tip', filter_option: 'video', is_checked: false }],
	]);
	expect(errors).toEqual([]);
});

test('the menu button is counted open and closed', async ({ page, errors, narrow }) => {
	test.skip(!narrow, 'the menu button shows only in the narrow layout');
	await recordEvents(page);
	await page.goto('/');
	await sentAtLeast(page, 1);
	await page.locator('#menuTrigger').click();
	await page.locator('#menuTrigger').click();
	expect((await sentAtLeast(page, 3)).slice(1)).toEqual([
		['menu:button_click', { page_kind: 'home', is_open: true }],
		['menu:button_click', { page_kind: 'home', is_open: false }],
	]);
	expect(errors).toEqual([]);
});

test('a missing page is counted as not found', { tag: '@desktop-only' }, async ({ page }) => {
	await recordEvents(page);
	await page.goto('/nu-exista-aceasta-pagina');
	expect(await sentAtLeast(page, 1)).toEqual([['$pageview', { page_kind: 'not_found' }]]);
});

// Added 2026-11-24 by the product events (OpenSpec change posthog-setup, tasks section 7). The main menu shows without
// the menu button only in the wide layout.
test('each client-router page view says how it was reached, back and forward included', { tag: '@desktop-only' }, async ({ page, errors }) => {
	await recordEvents(page);
	await page.goto('/r');
	await sentAtLeast(page, 1);
	await page.locator('a.MainMenuLink[href="/front-end"]').click();
	await page.waitForURL('**/front-end');
	await sentAtLeast(page, 2);
	await page.goBack();
	await page.waitForURL('**/r');
	await sentAtLeast(page, 3);
	await page.locator('a.FooterLink[href="/faq"]').click();
	await page.waitForURL('**/faq');
	await sentAtLeast(page, 4);
	await page.locator('a.BreadcrumbLink[href="/"]').first().click();
	await page.waitForURL(`${ORIGIN}/`);
	await sentAtLeast(page, 5);
	await page.locator('a.Login').click();
	await page.waitForURL('**/login');
	expect(await sentAtLeast(page, 6)).toEqual([
		['$pageview', { page_kind: 'resource_index', list_count: 5 }],
		['$pageview', { page_kind: 'section', section_id: 'front-end', list_count: 5, previous_path: '/r', nav_area: 'main_menu' }],
		['$pageview', { page_kind: 'resource_index', list_count: 5, previous_path: '/front-end', nav_area: 'history' }],
		['$pageview', { page_kind: 'text', previous_path: '/r', nav_area: 'footer' }],
		['$pageview', { page_kind: 'home', previous_path: '/faq', nav_area: 'breadcrumb' }],
		['$pageview', { page_kind: 'login', previous_path: '/', nav_area: 'account' }],
	]);
	expect(errors).toEqual([]);
});

test('the events of a resource page carry its details, and a chip reached by keyboard counts like a click', async ({ page, errors }) => {
	await recordEvents(page);
	await page.goto('/r/how-does-the-internet-work');
	await sentAtLeast(page, 1);
	await page.locator('#hero a.ClassificationLink[href="/front-end"]').press('Enter');
	await page.waitForURL('**/front-end');
	expect(await sentAtLeast(page, 2)).toEqual([
		[
			'$pageview',
			{
				page_kind: 'resource',
				resource_id: 'how-does-the-internet-work',
				resource_type: 'video',
				section_id: 'front-end',
				resource_language: 'en',
				resource_cost: 'gratuit',
			},
		],
		['$pageview', { page_kind: 'section', section_id: 'front-end', list_count: 5, previous_path: '/r/how-does-the-internet-work', nav_area: 'classification' }],
	]);
	expect(errors).toEqual([]);
});

test('a right click is not counted, a middle click and a Ctrl click are, as opens in another tab', { tag: '@desktop-only' }, async ({ page, errors }) => {
	await recordEvents(page);
	await page.goto('/r');
	await sentAtLeast(page, 1);
	// Registered before the first click: a page any click opens is closed, and the test never waits for one.
	page.context().on('page', (opened) => void opened.close());
	const link = page.locator('a.ResourceLink[href="/r/complete-beginners-guide-to-information-architecture"]');
	await link.click({ button: 'right' });
	await link.click({ button: 'middle' });
	await link.click({ modifiers: ['ControlOrMeta'] });
	const inAnotherTab: Sent = [
		'list:resource_click',
		{
			page_kind: 'resource_index',
			resource_id: 'complete-beginners-guide-to-information-architecture',
			resource_type: 'text',
			list_position: 1,
			list_count: 5,
			is_same_tab: false,
		},
	];
	// The right click comes first, so the two later events show it was handled and sent nothing.
	expect(await sentAtLeast(page, 3)).toEqual([['$pageview', { page_kind: 'resource_index', list_count: 5 }], inAnotherTab, inAnotherTab]);
	expect(new URL(page.url()).pathname).toBe('/r');
	expect(errors).toEqual([]);
});

// Added 2026-11-24 by the review of the product events (OpenSpec change posthog-setup, task 7.6): a middle click counts
// on links only. In each test the middle clicks come before a click that is counted, and the first of them is on
// another button than that click, so the exact list that follows shows they sent nothing.
test('a middle click on a resource button or the menu button sends nothing', async ({ page, errors, narrow }) => {
	await recordEvents(page);
	await withoutMiddleClickScrolling(page);
	await page.goto('/r/resilient-web-design');
	await sentAtLeast(page, 1);
	if (narrow) await page.locator('#menuTrigger').click({ button: 'middle' });
	await page.locator('aside.ResourceActions button:has(.IconReport)').click({ button: 'middle' });
	await page.locator('aside.ResourceActions button:has(.IconLike)').click({ button: 'middle' });
	const share = page.locator('aside.ResourceActions button:has(.IconShare)');
	await share.click({ button: 'middle' });
	await share.click();
	const resource = {
		page_kind: 'resource',
		resource_id: 'resilient-web-design',
		resource_type: 'carte',
		section_id: 'front-end',
		resource_language: 'en',
		resource_cost: 'gratuit',
	};
	expect(await sentAtLeast(page, 2)).toEqual([
		['$pageview', resource],
		['resource:action_click', { ...resource, action: 'share' }],
	]);
	expect(errors).toEqual([]);
});

test('a middle click on the buttons of the categories panel sends nothing', async ({ page, errors, narrow }) => {
	test.skip(!narrow, 'the categories panel has its buttons only in the narrow layout');
	await recordEvents(page);
	await withoutMiddleClickScrolling(page);
	await page.goto('/front-end');
	await sentAtLeast(page, 1);
	const open = page.locator('#subnavTrigger');
	await open.click({ button: 'middle' });
	await open.click();
	const close = page.locator('#closeSubnav');
	await close.click({ button: 'middle' });
	await close.click();
	expect(await sentAtLeast(page, 3)).toEqual([
		['$pageview', { page_kind: 'section', section_id: 'front-end', list_count: 5 }],
		['categories:panel_click', { page_kind: 'section', section_id: 'front-end', is_open: true, via: 'trigger' }],
		['categories:panel_click', { page_kind: 'section', section_id: 'front-end', is_open: false, via: 'close_button' }],
	]);
	expect(errors).toEqual([]);
});

test('a middle click on the back button of the help list sends nothing', async ({ page, errors }) => {
	await recordEvents(page);
	await withoutMiddleClickScrolling(page);
	await page.goto('/nu-exista-aceasta-pagina');
	await sentAtLeast(page, 1);
	await page.locator('[data-help-links] button').click({ button: 'middle' });
	await page.locator('[data-help-links] a[href="/"]').click();
	await page.waitForURL(`${ORIGIN}/`);
	expect(await sentAtLeast(page, 3)).toEqual([
		['$pageview', { page_kind: 'not_found' }],
		['help:link_click', { page_kind: 'not_found', help_link: 'home' }],
		['$pageview', { page_kind: 'home', previous_path: '/nu-exista-aceasta-pagina', nav_area: 'help' }],
	]);
	// The missing address's own response is the one error expected.
	expect(errors.filter((entry) => !entry.endsWith(' /nu-exista-aceasta-pagina'))).toEqual([]);
});

test('a help link on the missing page is counted, and the page it opens says it was reached from the help list', { tag: '@desktop-only' }, async ({ page, errors }) => {
	await recordEvents(page);
	await page.goto('/nu-exista-aceasta-pagina');
	await sentAtLeast(page, 1);
	await page.locator('[data-help-links] a[href="/"]').click();
	await page.waitForURL(`${ORIGIN}/`);
	expect(await sentAtLeast(page, 3)).toEqual([
		['$pageview', { page_kind: 'not_found' }],
		['help:link_click', { page_kind: 'not_found', help_link: 'home' }],
		['$pageview', { page_kind: 'home', previous_path: '/nu-exista-aceasta-pagina', nav_area: 'help' }],
	]);
	// The missing address's own response is the one error expected.
	expect(errors.filter((entry) => !entry.endsWith(' /nu-exista-aceasta-pagina'))).toEqual([]);
});

test('a reload, a load from the history and a restore from the back-forward cache say so', { tag: '@desktop-only' }, async ({ page, errors }) => {
	await recordEvents(page);
	await page.goto('/r');
	await sentAtLeast(page, 1);
	await page.reload();
	// Every new document gets a fresh recorder, so each step reads only its own document's calls.
	expect(await sentAtLeast(page, 1)).toEqual([['$pageview', { page_kind: 'resource_index', list_count: 5, load_type: 'reload' }]]);
	await page.goto('/faq');
	await sentAtLeast(page, 1);
	// Playwright's Chromium runs with the back-forward cache off, so going back loads the page again.
	await page.goBack();
	const fromHistory: Sent = ['$pageview', { page_kind: 'resource_index', list_count: 5, load_type: 'back_forward' }];
	expect(await sentAtLeast(page, 1)).toEqual([fromHistory]);
	// A real restore cannot happen here: the browser's event is simulated.
	await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
	expect(await sentAtLeast(page, 2)).toEqual([fromHistory, ['$pageview', { page_kind: 'resource_index', list_count: 5, load_type: 'back_forward_cache' }]]);
	expect(errors).toEqual([]);
});

test('on the local host no PostHog code runs and nothing is asked of PostHog', { tag: '@desktop-only' }, async ({ page, errors }) => {
	const asked: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('posthog')) asked.push(request.url());
	});
	await page.goto('/');
	await page.waitForLoadState('load');
	expect(await page.evaluate(() => typeof (globalThis as Record<string, unknown>)['posthog'])).toBe('undefined');
	expect(asked).toEqual([]);
	expect(errors).toEqual([]);
});

test('on resurse.dev the snippet starts the new project and removes the old one', { tag: '@desktop-only' }, async ({ page, errors }) => {
	const context = page.context();
	await context.route('https://resurse.dev/**', async (route) => {
		const url = new URL(route.request().url());
		await route.fulfill({ response: await route.fetch({ url: `${ORIGIN}${url.pathname}${url.search}` }) });
	});
	await context.addCookies([{ name: `ph_${OLD}_posthog`, value: 'old', domain: '.resurse.dev', path: '/', secure: true, sameSite: 'Lax' }]);
	await page.addInitScript((old) => {
		if (location.hostname !== 'resurse.dev' || sessionStorage.getItem('e2e-seeded') !== null) return;
		sessionStorage.setItem('e2e-seeded', 'yes');
		localStorage.setItem(`ph_${old}_posthog`, '{}');
		localStorage.setItem(`__ph_opt_in_out_${old}`, '1');
		sessionStorage.setItem(`ph_${old}_window_id`, 'old');
	}, OLD);
	const library = page.waitForRequest('https://eu-assets.i.posthog.com/static/array.js');
	await page.goto('https://resurse.dev/');
	await library;

	const stub = await page.evaluate(() => {
		const posthog = (globalThis as Record<string, unknown>)['posthog'] as unknown[] & { _i: unknown[][] };
		return { init: posthog._i, queued: Array.from(posthog) };
	});
	expect(stub.init).toHaveLength(1);
	expect(stub.init[0]?.[0]).toBe('phc_qu93fBxseALeG8HEjouBK4EJji5iaCQYJhq5jELLq2h7');
	expect(stub.init[0]?.[1]).toMatchObject({
		api_host: 'https://eu.i.posthog.com',
		persistence: 'memory',
		person_profiles: 'identified_only',
		autocapture: false,
		// Changed 2026-11-24 by the owner's decisions X1 A (exception capture) and X2 A (replay and surveys pinned off).
		capture_exceptions: { capture_unhandled_errors: true, capture_unhandled_rejections: true, capture_console_errors: false },
		disable_session_recording: true,
		disable_surveys: true,
	});
	expect(stub.queued).toContainEqual(['capture', '$pageview', { page_kind: 'home' }]);

	// The before_send step the built script hands to PostHog masks the search words PostHog's own masking misses.
	const scrubbed = await page.evaluate(() => {
		const posthog = (globalThis as Record<string, unknown>)['posthog'] as { _i: [string, { before_send?: (event: unknown) => unknown }][] };
		const event = { event: '$pageview', properties: { $referrer: 'https://resurse.dev/cauta?s=css+grid', $current_url: 'https://resurse.dev/', list_count: 5 } };
		return posthog._i[0]?.[1].before_send?.(event) ?? 'no before_send';
	});
	expect(scrubbed).toEqual({ event: '$pageview', properties: { $referrer: 'https://resurse.dev/cauta?s=<masked>', $current_url: 'https://resurse.dev/', list_count: 5 } });

	await expect.poll(() => page.evaluate((old) => localStorage.getItem(`ph_${old}_posthog`), OLD)).toBeNull();
	expect(await page.evaluate((old) => [localStorage.getItem(`__ph_opt_in_out_${old}`), sessionStorage.getItem(`ph_${old}_window_id`)], OLD)).toEqual([null, null]);
	expect((await context.cookies('https://resurse.dev/')).map((cookie) => cookie.name)).not.toContain(`ph_${OLD}_posthog`);
	expect(errors).toEqual([]);
});
