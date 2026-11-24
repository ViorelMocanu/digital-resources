/**
 * `/analytics.js`: PostHog's snippet and `init` with the site's key, options and `before_send` step, written at build
 * time by `posthogScript`. `PostHog.astro` loads it on every page; the script itself starts PostHog only on the
 * production hosts (change posthog-setup).
 */
import { ANALYTICS_HOSTNAMES, POSTHOG_OPTIONS, POSTHOG_PROJECT_TOKEN, maskSearchWords, posthogScript } from '@utils/analytics';
import type { APIRoute } from 'astro';

/** The script's text, built once per build. */
const script = posthogScript(POSTHOG_PROJECT_TOKEN, POSTHOG_OPTIONS, ANALYTICS_HOSTNAMES, maskSearchWords.toString());

/**
 * The script, as a static file of the build.
 * @returns The response.
 */
export const GET: APIRoute = () => new Response(script, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } });
