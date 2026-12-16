// The PostHog setup and the details of the site's events (OpenSpec change posthog-setup, 2026-11-24). Every expected
// value is written from the change's design, not taken from the code.
import {
	ANALYTICS_HOSTNAMES,
	NAV_AREA_CLASSES,
	OLD_POSTHOG_PROJECT_TOKEN,
	POSTHOG_OPTIONS,
	POSTHOG_PROJECT_TOKEN,
	forgetOldProject,
	helpLink,
	isAnalyticsHost,
	isLinkActivation,
	isSameTabClick,
	listPosition,
	maskSearchWords,
	navArea,
	oldProjectStorageNames,
	outboundTarget,
	pageDetails,
	pageLoadType,
	posthogScript,
	resourceAction,
	resourceCost,
	resourcePageDetails,
	searchDetails,
} from '../src/utils/analytics';
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

describe('the PostHog project and options', () => {
	it('uses the new EU project, without storage, person profiles or search words', () => {
		expect(POSTHOG_PROJECT_TOKEN).toBe('phc_qu93fBxseALeG8HEjouBK4EJji5iaCQYJhq5jELLq2h7');
		expect(POSTHOG_OPTIONS).toEqual({
			api_host: 'https://eu.i.posthog.com',
			ui_host: 'https://eu.posthog.com',
			defaults: '2026-08-30',
			person_profiles: 'identified_only',
			persistence: 'memory',
			capture_pageview: false,
			capture_pageleave: true,
			mask_personal_data_properties: true,
			custom_personal_data_properties: ['s', 'inner-s'],
			// Added 2026-11-24 after comparing PostHog's pull request 396 (design.md): only the site's own events.
			autocapture: false,
			// Changed 2026-11-24 by the owner's decision X1 A: exception capture on for unhandled errors and promise
			// rejections, console errors off, all three fields written (PostHog fills a missing one with false); the
			// before_send step masks the search words in each exception.
			capture_exceptions: { capture_unhandled_errors: true, capture_unhandled_rejections: true, capture_console_errors: false },
			// Added 2026-11-24 by the owner's decision X2 A: session replay and surveys pinned off, so a project setting
			// cannot start them.
			disable_session_recording: true,
			disable_surveys: true,
		});
	});

	it('names the old project only to remove its data', () => {
		expect(OLD_POSTHOG_PROJECT_TOKEN).toBe('phc_wb5P7m3bcrkro9NUkHNWwz4FC9af9KMPU8ZXLOEcu3J');
	});

	it('runs on the two production hosts only', () => {
		expect(ANALYTICS_HOSTNAMES).toEqual(['resurse.dev', 'www.resurse.dev']);
		expect(isAnalyticsHost('resurse.dev')).toBe(true);
		expect(isAnalyticsHost('www.resurse.dev')).toBe(true);
		expect(isAnalyticsHost('localhost')).toBe(false);
		expect(isAnalyticsHost('127.0.0.1')).toBe(false);
		expect(isAnalyticsHost('digital-resources.vercel.app')).toBe(false);
		expect(isAnalyticsHost('resurse.dev.example.com')).toBe(false);
		expect(isAnalyticsHost('notresurse.dev')).toBe(false);
	});

	it('builds the inline script: PostHog only on the given hosts, once per document, with the given key, options and before_send step', () => {
		const script = posthogScript('phc_example', { api_host: 'https://eu.i.posthog.com', persistence: 'memory' }, ['resurse.dev', 'www.resurse.dev'], 'function(e){return e}');
		expect(script.startsWith('if(["resurse.dev","www.resurse.dev"].includes(location.hostname)&&!window.__posthog_initialized){window.__posthog_initialized=true;')).toBe(true);
		// Changed 2026-11-24 (design.md, PostHog's wizard): a function cannot travel in JSON, so the step joins the options here.
		expect(
			script.endsWith('posthog.init("phc_example",Object.assign({"api_host":"https://eu.i.posthog.com","persistence":"memory"},{before_send:function(e){return e}}));}')
		).toBe(true);
		// PostHog's snippet of 2026-11-24: a stub that queues calls, and its library from the assets host.
		expect(script).toContain('s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js"');
		expect(script).toContain('p.crossOrigin="anonymous"');
		expect(script).not.toContain('</script');
		expect(posthogScript('phc_example', { note: '</script><b>' }, [], 'function(e){return e}')).not.toContain('</script');
	});

	it('keeps the keys and the snippet in their places, and no capture call can throw', () => {
		// Corrected before the code passed it (2026-11-24): the options cannot sit in the component, because lint bans
		// `set:html` and the type check reads a `define:vars` script, so the component loads a script the build writes.
		const component = readFileSync('src/components/PostHog.astro', 'utf8');
		expect(component).toContain('<script is:inline src="/analytics.js"></script>');
		expect(component).not.toMatch(/phc_/);
		const endpoint = readFileSync('src/pages/analytics.js.ts', 'utf8');
		expect(endpoint).toContain('posthogScript(POSTHOG_PROJECT_TOKEN, POSTHOG_OPTIONS, ANALYTICS_HOSTNAMES, maskSearchWords.toString())');
		expect(endpoint).not.toMatch(/phc_/);
		for (const file of ['src/components/PostHog.astro', 'src/components/Header.astro', 'src/components/ResourceFilter.astro']) {
			const source = readFileSync(file, 'utf8');
			expect(source, file).not.toMatch(/@ts-ignore/);
			// A bare global: `posthog && posthog.capture(...)` throws where PostHog is missing. PostHog's own snippet
			// tests `window.posthog&&window.posthog.__loaded`, which is safe, hence the look-behind.
			expect(source, file).not.toMatch(/(?<![\w.])posthog\s*(?:&&|\.capture)/);
		}
	});
});

describe('search words outside the page address', () => {
	it('masks s and inner-s in every string of an event, nested or in a list, and nothing else', () => {
		const date = new Date('2026-11-24T18:00:00Z');
		const event = {
			event: '$exception',
			timestamp: date,
			properties: {
				$referrer: 'https://resurse.dev/cauta?s=css+grid',
				$current_url: 'https://resurse.dev/front-end?inner-s=ana+maria&tip=video#top',
				$exception_list: [{ value: 'boom', stacktrace: { frames: [{ filename: 'https://resurse.dev/cauta?s=ion%40example.com', lineno: 12 }] } }],
				outside: 'https://www.google.com/search?q=css&ss=1&class=2',
				already: 'https://resurse.dev/cauta?s=<masked>',
				list_count: 5,
				is_open: true,
				empty: '',
				nothing: null,
			},
			$set_once: { $initial_referrer: 'https://resurse.dev/?s=css' },
		};
		const masked = maskSearchWords(event);
		expect(masked).toEqual({
			event: '$exception',
			timestamp: date,
			properties: {
				$referrer: 'https://resurse.dev/cauta?s=<masked>',
				$current_url: 'https://resurse.dev/front-end?inner-s=<masked>&tip=video#top',
				$exception_list: [{ value: 'boom', stacktrace: { frames: [{ filename: 'https://resurse.dev/cauta?s=<masked>', lineno: 12 }] } }],
				outside: 'https://www.google.com/search?q=css&ss=1&class=2',
				already: 'https://resurse.dev/cauta?s=<masked>',
				list_count: 5,
				is_open: true,
				empty: '',
				nothing: null,
			},
			$set_once: { $initial_referrer: 'https://resurse.dev/?s=<masked>' },
		});
		expect(masked.timestamp).toBe(date);
		// The event PostHog passed in is left as it was.
		expect(event.properties.$referrer).toBe('https://resurse.dev/cauta?s=css+grid');
	});

	it('masks them in an exception from an unhandled error, its message and every frame (decision X1 A, 2026-11-24)', () => {
		// Written by hand in the shape posthog-js 1.454.2 gives an unhandled error (design.md, the owner's decisions).
		const exception = {
			event: '$exception',
			properties: {
				$exception_level: 'error',
				$exception_list: [
					{
						type: 'TypeError',
						value: 'Failed to load https://resurse.dev/cauta?s=css+grid',
						mechanism: { handled: false, synthetic: false, type: 'onerror' },
						stacktrace: {
							type: 'raw',
							frames: [
								{
									platform: 'web:javascript',
									filename: 'https://resurse.dev/cauta?s=flexbox+grid&tip=video',
									function: 'HTMLFormElement.submit',
									lineno: 1,
									colno: 2048,
									in_app: true,
								},
								{ platform: 'web:javascript', filename: 'https://resurse.dev/_astro/analyticsClient.js', function: 'send', lineno: 3, colno: 15, in_app: true },
							],
						},
					},
				],
			},
		};
		expect(maskSearchWords(exception)).toEqual({
			event: '$exception',
			properties: {
				$exception_level: 'error',
				$exception_list: [
					{
						type: 'TypeError',
						value: 'Failed to load https://resurse.dev/cauta?s=<masked>',
						mechanism: { handled: false, synthetic: false, type: 'onerror' },
						stacktrace: {
							type: 'raw',
							frames: [
								{
									platform: 'web:javascript',
									filename: 'https://resurse.dev/cauta?s=<masked>&tip=video',
									function: 'HTMLFormElement.submit',
									lineno: 1,
									colno: 2048,
									in_app: true,
								},
								{ platform: 'web:javascript', filename: 'https://resurse.dev/_astro/analyticsClient.js', function: 'send', lineno: 3, colno: 15, in_app: true },
							],
						},
					},
				],
			},
		});
	});

	it('passes a dropped event through', () => {
		expect(maskSearchWords(null)).toBeNull();
	});

	it('runs on its own, since /analytics.js copies its source', () => {
		const masked = runInNewContext(`(${maskSearchWords.toString()})({ properties: { $referrer: 'https://resurse.dev/cauta?s=css' } })`) as unknown;
		expect(masked).toEqual({ properties: { $referrer: 'https://resurse.dev/cauta?s=<masked>' } });
	});
});

describe('page details', () => {
	it('reads the kind of page and its ids from the address and the template class', () => {
		expect(pageDetails('/', ['HomePage'])).toEqual({ page_kind: 'home' });
		expect(pageDetails('/r', ['SectionPageIndex'])).toEqual({ page_kind: 'resource_index' });
		expect(pageDetails('/r/resilient-web-design', ['ResourcePage'])).toEqual({ page_kind: 'resource', resource_id: 'resilient-web-design' });
		expect(pageDetails('/t', ['TagIndex'])).toEqual({ page_kind: 'tag_index' });
		expect(pageDetails('/t/carte', ['TagIndex'])).toEqual({ page_kind: 'tag', tag_id: 'carte' });
		expect(pageDetails('/cauta', ['SectionPageIndex'])).toEqual({ page_kind: 'search' });
		expect(pageDetails('/login', ['LoginPage'])).toEqual({ page_kind: 'login' });
		expect(pageDetails('/faq', ['FAQPage', 'TextPage'])).toEqual({ page_kind: 'text' });
		expect(pageDetails('/hall-of-fame', ['HallOfFamePage'])).toEqual({ page_kind: 'text' });
	});

	it('reads sections, categories, subcategories and their list pages', () => {
		expect(pageDetails('/front-end', ['SectionPage'])).toEqual({ page_kind: 'section', section_id: 'front-end' });
		expect(pageDetails('/front-end/', ['SectionPage'])).toEqual({ page_kind: 'section', section_id: 'front-end' });
		expect(pageDetails('/front-end/2', ['SectionPage'])).toEqual({ page_kind: 'section', section_id: 'front-end', list_page: 2 });
		expect(pageDetails('/front-end/css', ['CategoryPage'])).toEqual({ page_kind: 'category', section_id: 'front-end', category_id: 'css' });
		expect(pageDetails('/front-end/css/2', ['CategoryPage'])).toEqual({ page_kind: 'category', section_id: 'front-end', category_id: 'css', list_page: 2 });
		expect(pageDetails('/front-end/css/flexbox', ['SubcategoryPage'])).toEqual({
			page_kind: 'subcategory',
			section_id: 'front-end',
			category_id: 'css',
			subcategory_id: 'flexbox',
		});
		expect(pageDetails('/front-end/css/flexbox/3', ['SubcategoryPage'])).toEqual({
			page_kind: 'subcategory',
			section_id: 'front-end',
			category_id: 'css',
			subcategory_id: 'flexbox',
			list_page: 3,
		});
	});

	it('marks the not-found page whatever its address', () => {
		expect(pageDetails('/nu-exista', ['ErrorPage'])).toEqual({ page_kind: 'not_found' });
		expect(pageDetails('/r/nu-exista', ['ErrorPage'])).toEqual({ page_kind: 'not_found' });
	});

	it('counts a position in a list from 1, across the list pages', () => {
		expect(listPosition(0, undefined, 10)).toBe(1);
		expect(listPosition(4, 1, 10)).toBe(5);
		expect(listPosition(0, 2, 10)).toBe(11);
		expect(listPosition(2, 3, 10)).toBe(23);
	});
});

describe('event details', () => {
	it('sends whether a term was typed and its length, never the term', () => {
		expect(searchDetails('css grid')).toEqual({ has_term: true, term_length: 8 });
		expect(searchDetails('  css grid  ')).toEqual({ has_term: true, term_length: 8 });
		expect(searchDetails('învățare')).toEqual({ has_term: true, term_length: 8 });
		expect(searchDetails('')).toEqual({ has_term: false, term_length: 0 });
		expect(searchDetails('   ')).toEqual({ has_term: false, term_length: 0 });
	});

	it('names only the host of a link that leaves the site, and no e-mail address', () => {
		const page = 'https://resurse.dev/r/resilient-web-design';
		expect(outboundTarget('https://resilientwebdesign.com/chapter1/?x=1#top', page)).toEqual({ destination_host: 'resilientwebdesign.com', is_mailto: false });
		expect(outboundTarget('https://GitHub.com/ViorelMocanu/digital-resources', page)).toEqual({ destination_host: 'github.com', is_mailto: false });
		expect(outboundTarget('mailto:ajutor@resurse.dev', page)).toEqual({ is_mailto: true });
		expect(outboundTarget('/r', page)).toBeNull();
		expect(outboundTarget('https://resurse.dev/t/carte', page)).toBeNull();
		expect(outboundTarget('#hero', page)).toBeNull();
		expect(outboundTarget('tel:+40000000000', page)).toBeNull();
	});

	it('names the action of a resource button from its classes', () => {
		expect(resourceAction(['ResourceStatus'])).toBe('mark_done');
		expect(resourceAction(['InfoLink', 'Icon', 'IconShare'])).toBe('share');
		expect(resourceAction(['InfoLink', 'Icon', 'IconLike'])).toBe('save');
		expect(resourceAction(['InfoLink', 'Icon', 'IconReport'])).toBe('report');
		expect(resourceAction(['InfoLink'])).toBeNull();
	});

	it('names the links of the help list', () => {
		expect(helpLink('BUTTON', null)).toBe('back');
		expect(helpLink('A', '/')).toBe('home');
		expect(helpLink('A', '/cauta')).toBe('search');
		expect(helpLink('A', '/contact')).toBe('contact');
		expect(helpLink('A', 'mailto:ajutor@resurse.dev')).toBe('email');
		expect(helpLink('A', '/faq')).toBeNull();
	});
});

// Added 2026-11-24 by the product events (OpenSpec change posthog-setup, tasks section 7). Every expected value is
// written from the change's design.md, section 'The product events (2026-11-24 evening)', and its spec,
// specs/analytics/spec.md.
describe('how a page was reached', () => {
	it('names the area behind a client-router page view', () => {
		expect(navArea('traverse', { kind: 'none' })).toBe('history');
		expect(navArea('traverse', { kind: 'link', classes: ['MainMenuLink'], place: 'header' })).toBe('history');
		expect(navArea('push', { kind: 'form' })).toBe('search_form');
		expect(navArea('push', { kind: 'none' })).toBeNull();
		expect(navArea('push', { kind: 'link', classes: ['Logo'], place: 'header' })).toBe('logo');
		expect(navArea('push', { kind: 'link', classes: ['MainMenuLink'], place: 'header' })).toBe('main_menu');
		expect(navArea('push', { kind: 'link', classes: ['HeaderLink', 'Login', 'Active'], place: 'header' })).toBe('account');
		expect(navArea('push', { kind: 'link', classes: ['BreadcrumbLink'], place: 'header' })).toBe('breadcrumb');
		expect(navArea('push', { kind: 'link', classes: ['ListNavLink'], place: 'content' })).toBe('category_nav');
		expect(navArea('push', { kind: 'link', classes: ['ListSubNavLink'], place: 'content' })).toBe('category_nav');
		expect(navArea('push', { kind: 'link', classes: ['ClassificationLink'], place: 'content' })).toBe('classification');
		expect(navArea('push', { kind: 'link', classes: ['ResourceTagLink', 'tip-video'], place: 'content' })).toBe('tag');
		expect(navArea('push', { kind: 'link', classes: ['PaginationLink'], place: 'content' })).toBe('pagination');
		expect(navArea('replace', { kind: 'link', classes: ['ResourceLink'], place: 'content' })).toBe('resource_list');
		expect(navArea('push', { kind: 'link', classes: [], place: 'help' })).toBe('help');
		expect(navArea('push', { kind: 'link', classes: ['FooterLink'], place: 'footer' })).toBe('footer');
		expect(navArea('push', { kind: 'link', classes: ['FooterHomepageLink'], place: 'footer' })).toBe('footer');
		expect(navArea('push', { kind: 'link', classes: [], place: 'header' })).toBe('header');
		expect(navArea('push', { kind: 'link', classes: [], place: 'content' })).toBe('content');
	});

	it('reads only classes the components still write', () => {
		const names = [
			'BreadcrumbLink',
			'ClassificationLink',
			'ListNavLink',
			'ListSubNavLink',
			'Login',
			'Logo',
			'MainMenuLink',
			'PaginationLink',
			'ResourceLink',
			'ResourceTagLink',
		];
		expect([...NAV_AREA_CLASSES.keys()].sort()).toEqual(names);
		const components = readdirSync('src', { recursive: true, encoding: 'utf8' })
			.filter((file) => file.endsWith('.astro'))
			.map((file) => readFileSync(`src/${file}`, 'utf8'));
		for (const name of names) {
			const written = new RegExp(`class(?::list)?=[^>]*?\\b${name}\\b`);
			expect(
				components.some((source) => written.test(source)),
				name
			).toBe(true);
		}
	});

	it('names a page view that is not a client-router swap', () => {
		expect(pageLoadType('reload', false)).toBe('reload');
		expect(pageLoadType('back_forward', false)).toBe('back_forward');
		expect(pageLoadType('navigate', false)).toBeNull();
		expect(pageLoadType('prerender', false)).toBeNull();
		expect(pageLoadType(undefined, false)).toBeNull();
		expect(pageLoadType('navigate', true)).toBe('back_forward_cache');
		expect(pageLoadType(undefined, true)).toBe('back_forward_cache');
	});
});

describe('the details of a resource page', () => {
	it('reads its section, type, language and cost from its hero', () => {
		expect(resourcePageDetails({ resourceType: 'carte', sectionId: 'front-end', resourceLanguage: 'en', resourceCost: 'gratuit' })).toEqual({
			resource_type: 'carte',
			section_id: 'front-end',
			resource_language: 'en',
			resource_cost: 'gratuit',
		});
		expect(resourcePageDetails({ resourceType: 'video', sectionId: 'back-end', resourceLanguage: 'ro', resourceCost: 'premium' })).toEqual({
			resource_type: 'video',
			section_id: 'back-end',
			resource_language: 'ro',
			resource_cost: 'premium',
		});
		expect(resourcePageDetails({ resourceType: 'text', sectionId: 'front-end', resourceLanguage: 'en' })).toEqual({
			resource_type: 'text',
			section_id: 'front-end',
			resource_language: 'en',
		});
		expect(resourcePageDetails({ resourceType: '', sectionId: '', resourceLanguage: '', resourceCost: 'free' })).toEqual({});
		expect(resourcePageDetails({})).toEqual({});
	});

	it('names the cost in the list filter words', () => {
		expect(resourceCost(undefined)).toBeUndefined();
		expect(resourceCost(0)).toBe('gratuit');
		expect(resourceCost(49)).toBe('premium');
		expect(resourceCost(0.5)).toBe('premium');
	});
});

describe('link clicks', () => {
	const plain = { button: 0, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false };

	it('tells when a link opens in this tab, by the client router rule', () => {
		expect(isSameTabClick(plain, '')).toBe(true);
		expect(isSameTabClick(plain, '_self')).toBe(true);
		expect(isSameTabClick(plain, '_blank')).toBe(false);
		expect(isSameTabClick({ ...plain, button: 1 }, '')).toBe(false);
		expect(isSameTabClick({ ...plain, ctrlKey: true }, '')).toBe(false);
		expect(isSameTabClick({ ...plain, metaKey: true }, '')).toBe(false);
		expect(isSameTabClick({ ...plain, altKey: true }, '')).toBe(false);
		expect(isSameTabClick({ ...plain, shiftKey: true }, '')).toBe(false);
	});

	it('counts a primary click and a middle click, nothing else', () => {
		expect(isLinkActivation('click', 0)).toBe(true);
		expect(isLinkActivation('auxclick', 1)).toBe(true);
		expect(isLinkActivation('auxclick', 2)).toBe(false);
		expect(isLinkActivation('click', 1)).toBe(false);
		expect(isLinkActivation('auxclick', 0)).toBe(false);
	});
});

describe('the old project', () => {
	const old = 'phc_wb5P7m3bcrkro9NUkHNWwz4FC9af9KMPU8ZXLOEcu3J';

	it('lists the names PostHog gave its cookie and storage entries', () => {
		expect(oldProjectStorageNames()).toEqual({
			cookie: `ph_${old}_posthog`,
			local: [`ph_${old}_posthog`, `ph_${old}_posthog__flags`, `ph_${old}_posthog__surveys`, `__ph_opt_in_out_${old}`],
			session: [`ph_${old}_posthog`, `ph_${old}_window_id`, `ph_${old}_primary_window_exists`],
		});
	});

	it('expires the cookie on the host and the site domain, and removes the entries', () => {
		const cookies: string[] = [];
		const target = {
			set cookie(value: string) {
				cookies.push(value);
			},
		};
		const removedLocal: string[] = [];
		const removedSession: string[] = [];
		forgetOldProject(target, { removeItem: (key) => removedLocal.push(key) }, { removeItem: (key) => removedSession.push(key) });
		expect(cookies).toEqual([`ph_${old}_posthog=; Max-Age=0; Path=/; SameSite=Lax`, `ph_${old}_posthog=; Max-Age=0; Path=/; SameSite=Lax; Domain=.resurse.dev`]);
		expect(removedLocal).toEqual([`ph_${old}_posthog`, `ph_${old}_posthog__flags`, `ph_${old}_posthog__surveys`, `__ph_opt_in_out_${old}`]);
		expect(removedSession).toEqual([`ph_${old}_posthog`, `ph_${old}_window_id`, `ph_${old}_primary_window_exists`]);
	});

	it('still expires the cookie when the browser refuses access to storage', () => {
		const cookies: string[] = [];
		const target = {
			set cookie(value: string) {
				cookies.push(value);
			},
		};
		const refuse = {
			removeItem: (): void => {
				throw new Error('SecurityError');
			},
		};
		expect(() => forgetOldProject(target, refuse, refuse)).not.toThrow();
		expect(cookies).toHaveLength(2);
	});
});
