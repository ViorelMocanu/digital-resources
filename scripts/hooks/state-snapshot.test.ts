/**
 * Black-box tests for the state-snapshot hook. Each test runs the script the way Claude Code does: a JSON object on
 * stdin, the result in the exit code and stdout. Projects and transcripts are built in this repository's own
 * gitignored tmp/ folder, never in the system temp folder and never in a tracked folder.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { makeScratchDir, removeScratchDir } from '../lib/scratch-git.ts';
import { spawnSync } from 'node:child_process';

const HOOK = resolve(import.meta.dirname, 'state-snapshot.mjs');
const sandbox = makeScratchDir('state-hook-test-');
afterAll(() => removeScratchDir(sandbox));

interface Session {
	project: string;
	transcript: string;
}

interface Result {
	status: number | null;
	stdout: string;
}

/**
 * Run the hook with `input` on stdin.
 * @param mode The hook mode.
 * @param input The payload, or raw text.
 * @param projectDir The project folder the hook sees.
 * @param extraEnv Variables added to the hook's environment, such as a fixed clock.
 * @returns The exit code and stdout.
 */
function run(mode: string, input: unknown, projectDir: string = sandbox, extraEnv: Record<string, string> = {}): Result {
	// The project folder is always inside the sandbox, so a test can never write into the real docs/state/.
	const env = { ...process.env, GROK_HOOK_EVENT: '', CLAUDE_PROJECT_DIR: projectDir, ...extraEnv };
	const result = spawnSync(process.execPath, [HOOK, mode], { input: typeof input === 'string' ? input : JSON.stringify(input), encoding: 'utf8', env });
	return { status: result.status, stdout: result.stdout };
}

/**
 * A project folder with a transcript whose last assistant entry reports `tokens` of context.
 * @param name The folder name.
 * @param tokens The context size.
 * @param options `snapshot` adds a state file the session wrote two minutes ago.
 * @param options.snapshot Whether to add that state file.
 * @returns The project and its transcript.
 */
function session(name: string, tokens: number, options: { snapshot?: boolean } = {}): Session {
	const project = join(sandbox, name);
	mkdirSync(join(project, 'docs', 'state'), { recursive: true });
	const at = (minutesAgo: number): string => new Date(Date.now() - minutesAgo * 60000).toISOString();
	const lines: Record<string, unknown>[] = [
		{ type: 'user', timestamp: at(30), message: { content: 'Build the harness. Token: ghp_abcdefghijklmnopqrstuvwxyz0123' } },
		{ type: 'assistant', timestamp: at(29), message: { content: [{ type: 'tool_use', name: 'Write', input: { file_path: 'AGENTS.md' } }], usage: { input_tokens: 3000 } } },
	];
	if (options.snapshot === true) {
		writeFileSync(join(project, 'docs', 'state', '2026-11-11-0700-demo-task.md'), '# demo\n');
		lines.push({
			type: 'assistant',
			timestamp: at(2),
			message: { content: [{ type: 'tool_use', name: 'Write', input: { file_path: 'docs/state/2026-11-11-0700-demo-task.md' } }] },
		});
	}
	lines.push({
		type: 'assistant',
		timestamp: at(1),
		message: { content: [{ type: 'text', text: 'Done so far.' }], usage: { input_tokens: 10, cache_read_input_tokens: tokens - 30, output_tokens: 20 } },
	});
	const transcript = join(project, 'transcript.jsonl');
	writeFileSync(transcript, `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`);
	return { project, transcript };
}

const state = (mode: string, s: Session, extra: Record<string, unknown> = {}, extraEnv: Record<string, string> = {}): Result =>
	run(mode, { session_id: 's1', transcript_path: s.transcript, ...extra }, s.project, extraEnv);
const grow = (s: Session, tokens: number): Session => Object.assign(s, { transcript: session(s.project.split(/[\\/]/).at(-1) ?? '', tokens).transcript });
const scratchOf = (s: Session): string => join(s.project, 'tmp', 'compact-summaries');

// Each test starts real processes, several in a row, and on a busy computer one start can take seconds.
describe('state-snapshot hook', { timeout: 60_000 }, () => {
	it('stays silent below 350,000 tokens and warns at the line', () => {
		const s = session('pressure', 349000);
		expect(state('pressure', s)).toMatchObject({ status: 0, stdout: '' });
		const warned = state('pressure', grow(s, 350500), { hook_event_name: 'PostToolUse' });
		const output = JSON.parse(warned.stdout) as { hookSpecificOutput: { hookEventName: string; additionalContext: string } };
		expect(output.hookSpecificOutput.hookEventName).toBe('PostToolUse');
		expect(output.hookSpecificOutput.additionalContext).toContain('350,500 tokens');
		expect(output.hookSpecificOutput.additionalContext).toContain('trigger: pause-point');
	});

	it('warns again only after 40,000 more tokens, and only while no snapshot is current', () => {
		const s = session('rewarn', 351000);
		expect(state('pressure', s).stdout).not.toBe('');
		expect(state('pressure', grow(s, 385000)).stdout).toBe('');
		expect(state('pressure', grow(s, 391500)).stdout).toContain('supersedes');
		const covered = session('rewarn-covered', 351000);
		expect(state('pressure', covered).stdout).not.toBe('');
		covered.transcript = session('rewarn-covered', 395000, { snapshot: true }).transcript;
		expect(state('pressure', covered).stdout).toBe('');
	});

	it('ignores subagent calls and fails open without a transcript', () => {
		const s = session('subagent', 430000);
		expect(state('pressure', s, { agent_id: 'a1' })).toMatchObject({ status: 0, stdout: '' });
		expect(run('pressure', '')).toMatchObject({ status: 0, stdout: '' });
		expect(run('pressure', { transcript_path: join(sandbox, 'missing.jsonl') })).toMatchObject({ status: 0, stdout: '' });
		expect(run('no-such-mode', {}).status).toBe(0);
	});

	it('never blocks a compaction, prints nothing on stdout and keeps the capture out of tracked folders', () => {
		const s = session('compact', 425000);
		expect(state('pre-compact', s, { trigger: 'manual', custom_instructions: null })).toMatchObject({ status: 0, stdout: '' });
		expect(state('post-compact', s, { trigger: 'manual', compact_summary: 'Summary of the session.' })).toMatchObject({ status: 0, stdout: '' });
		const capture = readdirSync(scratchOf(s)).find((name) => name.includes('-capture-'));
		expect(capture).toBeDefined();
		const text = readFileSync(join(scratchOf(s), capture ?? ''), 'utf8');
		expect(text).toContain('Build the harness.');
		expect(text).toContain('[secret removed by the hook]');
		expect(text).not.toContain('ghp_');
		expect(readdirSync(scratchOf(s)).some((name) => name.includes('-manual-'))).toBe(true);
		expect(readdirSync(join(s.project, 'docs', 'state'))).toEqual([]);
	});

	it('skips the capture on /compact no-state', () => {
		const s = session('bypass', 425000);
		expect(state('pre-compact', s, { trigger: 'manual', custom_instructions: 'no-state' }).status).toBe(0);
		expect(readdirSync(scratchOf(s)).some((name) => name.includes('-capture-'))).toBe(false);
	});

	it('records the size of an automatic compaction', () => {
		const s = session('auto', 441000);
		state('pre-compact', s, { trigger: 'auto', custom_instructions: null });
		const points = JSON.parse(readFileSync(join(scratchOf(s), '.auto-compact-points.json'), 'utf8')) as { tokens: number; session: string }[];
		expect(points).toHaveLength(1);
		expect(points[0]).toMatchObject({ tokens: 441000, session: 's1' });
	});

	it('tells the agent after compaction whether a snapshot covers the session', () => {
		const open = session('resume-open', 425000);
		state('pre-compact', open, { trigger: 'manual', custom_instructions: null });
		const asked = state('session-start', open).stdout;
		expect(asked).toContain('no state snapshot covered');
		expect(asked).toContain('trigger: manual-compact');
		expect(asked).toContain('tmp/compact-summaries/');
		const covered = session('resume-covered', 425000, { snapshot: true });
		state('pre-compact', covered, { trigger: 'auto', custom_instructions: null });
		const told = state('session-start', covered).stdout;
		expect(told).toContain('docs/state/2026-11-11-0700-demo-task.md');
		expect(told).toContain('without waiting to be asked');
		expect(existsSync(join(covered.project, 'docs', 'state', 'README.md'))).toBe(false);
	});
});

/**
 * A fixed clock for the hook: an instant, read in Tokyo (UTC+9, no daylight saving time), so the local time the hook
 * prints is the same on every machine, whatever its own zone.
 * @param iso The instant, in UTC.
 * @returns The variables to add to the hook's environment.
 */
const clock = (iso: string): Record<string, string> => ({ STATE_HOOK_TEST_NOW: iso, TZ: 'Asia/Tokyo' });

/**
 * The text a pressure warning adds to the agent's context.
 * @param result The hook's result.
 * @returns The additionalContext text.
 */
const warning = (result: Result): string => (JSON.parse(result.stdout) as { hookSpecificOutput: { additionalContext: string } }).hookSpecificOutput.additionalContext;

describe('state-snapshot hook: the clock and the state file name (L-012)', { timeout: 60_000 }, () => {
	// 09:52 UTC is 18:52 in Tokyo.
	const at1852 = clock('2026-11-24T09:52:00Z');

	it('gives the time and the file name in the warning and in the re-warning', () => {
		const s = session('clock-pressure', 350500);
		expect(warning(state('pressure', s, {}, at1852))).toContain(
			'The clock says 2026-11-24 18:52: name the snapshot docs/state/2026-11-24-1852-<slug>.md, with the task slug in place of <slug>, and give its created field the same time.'
		);
		const again = warning(state('pressure', grow(s, 391000), {}, at1852));
		expect(again).toContain('supersedes');
		expect(again).toContain('The clock says 2026-11-24 18:52: name the snapshot docs/state/2026-11-24-1852-<slug>.md');
	});

	it('names the file with the slug of the last state file the session wrote', () => {
		const s = session('clock-slug', 351000, { snapshot: true });
		expect(warning(state('pressure', s, {}, at1852))).toContain(
			'The clock says 2026-11-24 18:52: name the snapshot docs/state/2026-11-24-1852-demo-task.md and give its created field the same time.'
		);
	});

	it('takes the time and the name from one reading of the real clock when no test clock is set', () => {
		const text = warning(state('pressure', session('clock-real', 352000)));
		expect(text).toMatch(/The clock says (\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2}): name the snapshot docs\/state\/\1-\2\3-<slug>\.md,/);
	});

	it('gives the local date and time after a compaction that needs a snapshot, and none when a snapshot covers it', () => {
		const s = session('clock-resume', 425000);
		// The session only read another task's state file (absent from disk): no snapshot covers it, and that slug is not
		// the session's own, so the name keeps the placeholder.
		const read = {
			type: 'assistant',
			timestamp: new Date().toISOString(),
			message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: 'docs/state/2026-11-20-1000-old-task.md' } }] },
		};
		appendFileSync(s.transcript, `${JSON.stringify(read)}\n`);
		state('pre-compact', s, { trigger: 'manual', custom_instructions: null });
		// 20:30 UTC is 05:30 the next day in Tokyo: the date is local as well as the hour.
		const asked = state('session-start', s, {}, clock('2026-11-24T20:30:00Z')).stdout;
		expect(asked).toContain('no state snapshot covered');
		expect(asked).toContain(
			"The clock said 2026-11-25 05:30 when the compaction ended, which gives the name docs/state/2026-11-25-0530-<slug>.md, with the task slug in place of <slug>. Your turn may have started later, so read the clock (date '+%Y-%m-%d %H:%M') before you write the snapshot, and take its name and its created field from that reading."
		);
		const covered = session('clock-covered', 425000, { snapshot: true });
		state('pre-compact', covered, { trigger: 'auto', custom_instructions: null });
		const told = state('session-start', covered, {}, at1852).stdout;
		expect(told).toContain('docs/state/2026-11-11-0700-demo-task.md');
		expect(told).not.toContain('The clock says');
		expect(told).not.toContain('The clock said');
		expect(told).not.toContain('read the clock');
	});

	it('takes the slug only from a timed state file the session itself wrote', () => {
		const call = (name: string, input: Record<string, unknown>, isSidechain = false): string =>
			`${JSON.stringify({ type: 'assistant', isSidechain, timestamp: new Date().toISOString(), message: { content: [{ type: 'tool_use', name, input }] } })}\n`;
		const own = session('clock-own-slug', 351000);
		appendFileSync(own.transcript, call('Write', { file_path: 'C:\\work\\site\\docs\\state\\2026-11-24-0900-harness-h1b-tool-gaps.md' }));
		// After it, the session only names other state files: a worker's progress file, another task's file, a brief, a subagent's write.
		appendFileSync(own.transcript, call('Read', { file_path: 'docs/state/2026-11-24-l012-worker.md' }));
		appendFileSync(own.transcript, call('Bash', { command: 'cat docs/state/2026-11-20-1000-other-task.md' }));
		appendFileSync(own.transcript, call('mcp__t3-code__delegate_task', { prompt: 'Report in docs/state/2026-11-24-1200-brief-task.md' }));
		appendFileSync(own.transcript, call('Write', { file_path: 'docs/state/2026-11-24-1300-subagent-task.md' }, true));
		expect(warning(state('pressure', own, {}, at1852))).toContain(
			'The clock says 2026-11-24 18:52: name the snapshot docs/state/2026-11-24-1852-harness-h1b-tool-gaps.md and give its created field the same time.'
		);
		// A worker progress file has no time in its name, so it is not a snapshot to take the slug from.
		const worker = session('clock-worker-file', 351000);
		appendFileSync(worker.transcript, call('Write', { file_path: 'docs/state/2026-11-24-l012-worker.md' }));
		expect(warning(state('pressure', worker, {}, at1852))).toContain(
			'The clock says 2026-11-24 18:52: name the snapshot docs/state/2026-11-24-1852-<slug>.md, with the task slug in place of <slug>, and give its created field the same time.'
		);
	});

	it('pads the month, the day, the hour and the minute, and turns the year in local time', () => {
		// 00:05 UTC on 4 January is 09:05 in Tokyo: each field has a single digit before padding.
		expect(warning(state('pressure', session('clock-pad', 351000), {}, clock('2026-01-04T00:05:00Z')))).toContain(
			'The clock says 2026-01-04 09:05: name the snapshot docs/state/2026-01-04-0905-<slug>.md,'
		);
		// 15:00 UTC on 31 December is midnight of 1 January 2027 in Tokyo.
		expect(warning(state('pressure', session('clock-new-year', 351000), {}, clock('2026-12-31T15:00:00Z')))).toContain(
			'The clock says 2027-01-01 00:00: name the snapshot docs/state/2027-01-01-0000-<slug>.md,'
		);
	});

	it('asks for no clock read before the snapshot in the warning, and for one after a compaction', () => {
		const text = warning(state('pressure', session('clock-no-read', 351000), {}, at1852));
		expect(text).toContain('before any other tool call');
		expect(text).not.toContain('read the clock');
		// After /compact no-state the hook always asks for a snapshot; the session's own slug fills the name.
		const s = session('clock-resume-own', 425000, { snapshot: true });
		state('pre-compact', s, { trigger: 'manual', custom_instructions: 'no-state' });
		expect(state('session-start', s, {}, at1852).stdout).toContain(
			"The clock said 2026-11-24 18:52 when the compaction ended, which gives the name docs/state/2026-11-24-1852-demo-task.md. Your turn may have started later, so read the clock (date '+%Y-%m-%d %H:%M') before you write the snapshot, and take its name and its created field from that reading."
		);
	});
});
