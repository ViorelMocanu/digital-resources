import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

// The committed hook files of the agent tools other than Claude Code (OpenSpec change harness-h1b). Each command must
// name a script that exists and the host hint the guard expects, and the guard launchers must deny a git write in the
// host's own output format when run through the platform shell, as the tool runs them.

const repoRoot = resolve(import.meta.dirname, '..', '..');

/** A command handler as the hook files write it. */
interface Handler {
	type?: string;
	command: string;
	timeout?: number;
}

/**
 * Every command handler in a parsed hook file, wherever it sits.
 * @param node The parsed JSON.
 * @returns The handlers.
 */
function handlers(node: unknown): Handler[] {
	if (Array.isArray(node)) return node.flatMap(handlers);
	if (typeof node !== 'object' || node === null) return [];
	const record = node as Record<string, unknown>;
	if (typeof record['command'] === 'string') return [record as unknown as Handler];
	return Object.values(record).flatMap(handlers);
}

/**
 * Read a committed hook file.
 * @param path The path from the repository root.
 * @returns Its handlers.
 */
function read(path: string): Handler[] {
	return handlers(JSON.parse(readFileSync(join(repoRoot, path), 'utf-8')));
}

/** The `node -e` launcher's code, and the script and arguments it is given. */
const LAUNCHER = /^node -e "(.*)" ([a-z -]+)$/;

/** The files with launchers, and the host each must name. */
const LAUNCHED: [string, string][] = [
	['.codex/hooks.json', 'codex'],
	['.agents/hooks.json', 'antigravity'],
];

// Grok 1.0.92 (its hooks guide, ~/.grok/docs/user-guide/10-hooks.md, "Matcher Syntax" and "Tool Name Aliases", read
// 2026-11-24): a matcher made only of letters, digits, `_`, `-`, spaces, `,` and `|` is a list of names, each compared
// exactly, and a Claude-style name in it also selects the Grok tools it maps to. Any other matcher is a regular
// expression, or matches everything when it is `*` or empty; the model refuses those instead of reading them. The table
// is written by hand from the guide, so a looser matcher cannot pass through the guard's own reading. `Write` to `write`
// rests on "Match Read, Grep, Edit or Write to select the tool on both routes"; no live run has shown it yet. No alias
// names `monitor`.
const GROK_ALIASES: ReadonlyMap<string, readonly string[]> = new Map([
	['Bash', ['run_terminal_command']],
	['Read', ['read_file']],
	['Edit', ['search_replace']],
	['Write', ['search_replace', 'write']],
	['MultiEdit', ['search_replace']],
	['Grep', ['grep']],
	['Glob', ['list_dir']],
	['LS', ['list_dir']],
	['WebSearch', ['web_search']],
	['Task', ['spawn_subagent']],
]);

/**
 * The names of a Grok matcher that is a list of names.
 * @param matcher The matcher.
 * @returns Its names, in order.
 */
function grokNames(matcher: string): string[] {
	if (!/^[A-Za-z0-9_ ,|-]+$/.test(matcher)) throw new Error(`not a Grok list of names: ${JSON.stringify(matcher)}`);
	return matcher.split(/[|,]/).map((name) => name.trim());
}

/**
 * Whether a Grok matcher that is a list of names selects a tool: a name equal to the tool's, or an alias of it.
 * @param matcher The matcher.
 * @param tool The Grok tool name.
 * @returns True when the hook runs for the tool.
 */
function grokSelects(matcher: string, tool: string): boolean {
	return grokNames(matcher).some((name) => name === tool || (GROK_ALIASES.get(name) ?? []).includes(tool));
}

/** A matcher group of the Grok hook file. */
interface GrokGroup {
	matcher?: string;
	hooks: Handler[];
}

/**
 * The PreToolUse groups of the committed Grok hook file. Reading a missing file throws, and so does a file with no
 * group, so no Grok test can pass against nothing.
 * @returns The groups.
 */
function grokGroups(): GrokGroup[] {
	const file = JSON.parse(readFileSync(join(repoRoot, '.grok', 'hooks', 'guards.json'), 'utf-8')) as { hooks?: { PreToolUse?: GrokGroup[] } };
	const groups = file.hooks?.PreToolUse ?? [];
	if (groups.length === 0) throw new Error('.grok/hooks/guards.json has no PreToolUse group');
	return groups;
}

describe('the launcher hook files', () => {
	it.each(LAUNCHED)('%s: every command is a launcher for an existing script, given the host %s', (path, host) => {
		const found = read(path);
		expect(found.length).toBeGreaterThan(0);
		for (const handler of found) {
			const match = LAUNCHER.exec(handler.command);
			expect(match, handler.command).not.toBeNull();
			const [, code = '', args = ''] = match ?? [];
			expect(args).toBe(host);
			// Codex and Antigravity run the command through cmd.exe on Windows and sh elsewhere: none of these may appear.
			expect(code).not.toMatch(/["$%!^`\\]/);
			const script = /p\.join\(d,'scripts','hooks','([\w.-]+)'\)/.exec(code)?.[1] ?? '';
			expect(existsSync(join(repoRoot, 'scripts', 'hooks', script)), script).toBe(true);
			expect(handler.timeout).toBeGreaterThan(0);
		}
	});

	it('Grok: every command runs an existing script from the workspace root, given the host grok', () => {
		const found = read('.grok/hooks/guards.json');
		expect(found.length).toBeGreaterThan(0);
		for (const handler of found) {
			const match = /^node "\$\{GROK_WORKSPACE_ROOT\}\/(scripts\/hooks\/[\w.-]+)" grok$/.exec(handler.command);
			expect(match, handler.command).not.toBeNull();
			expect(existsSync(join(repoRoot, match?.[1] ?? '')), match?.[1]).toBe(true);
		}
	});
});

describe('the guard launchers, run as the tools run them', () => {
	const shell = process.platform === 'win32' ? (process.env['ComSpec'] ?? 'cmd.exe') : '/bin/sh';

	/**
	 * Run a launcher with a payload, from the repository root.
	 * @param command The hook command.
	 * @param payload The payload.
	 * @returns The exit code and stdout.
	 */
	function run(command: string, payload: unknown): { status: number | null; stdout: string } {
		const result = spawnSync(command, { shell, cwd: repoRoot, input: JSON.stringify(payload), encoding: 'utf-8', timeout: 20_000 });
		return { status: result.status, stdout: result.stdout };
	}

	const guardOf = (path: string): string => read(path).find((handler) => handler.command.includes("'guard.ts'"))?.command ?? '';

	it('Codex: a git write is denied with exit 0 and the permission decision, a read passes silently', () => {
		const base = {
			session_id: 's',
			turn_id: 't',
			tool_use_id: 'u',
			cwd: repoRoot,
			model: 'm',
			permission_mode: 'default',
			transcript_path: null,
			hook_event_name: 'PreToolUse',
			tool_name: 'Bash',
		};
		const denied = run(guardOf('.codex/hooks.json'), { ...base, tool_input: { command: 'git push' } });
		expect(denied.status).toBe(0);
		const output = JSON.parse(denied.stdout) as { hookSpecificOutput: { permissionDecision: string; permissionDecisionReason: string } };
		expect(output.hookSpecificOutput.permissionDecision).toBe('deny');
		expect(output.hookSpecificOutput.permissionDecisionReason).toContain('resurse guard blocked: git push');
		expect(run(guardOf('.codex/hooks.json'), { ...base, tool_input: { command: 'git status' } })).toEqual({ status: 0, stdout: '' });
	});

	// The documented shape: `toolCall` with the tool's `name` and `args` (Antigravity hooks page, read 2026-11-14).
	const antigravity = (name: string, args: Record<string, unknown>): unknown => ({ conversationId: 'c', workspacePaths: [repoRoot], stepIdx: 1, toolCall: { name, args } });

	it('Antigravity: a git write is denied with the decision JSON', () => {
		const denied = run(guardOf('.agents/hooks.json'), antigravity('run_command', { CommandLine: 'git push', Cwd: repoRoot }));
		expect(denied.status).toBe(0);
		expect(JSON.parse(denied.stdout)).toMatchObject({ decision: 'deny' });
	});

	// The guard judges every tool that is not a shell by its arguments, whatever its name; the names here are the
	// tools that carry each shape.
	it.each([
		['grep_search', { SearchPath: join(repoRoot, 'tmp', '.env.probe'), Query: 'PROBE' }],
		['create_file', { path: 'tmp/.env.probe2', content: 'A=1' }],
		['view_file', { AbsolutePath: pathToFileURL(join(repoRoot, 'tmp', '.env.probe')).href }],
	])('Antigravity: a %s call that names an env file is denied with the decision JSON', (name, args) => {
		const denied = run(guardOf('.agents/hooks.json'), antigravity(name, args));
		expect(denied.status).toBe(0);
		expect(JSON.parse(denied.stdout)).toMatchObject({ decision: 'deny' });
	});

	it('Antigravity: a search for the text of an env file name runs', () => {
		expect(run(guardOf('.agents/hooks.json'), antigravity('grep_search', { SearchPath: join(repoRoot, 'src'), Query: '.env.local' }))).toEqual({ status: 0, stdout: '' });
	});

	// IDE 2.7.0 runs agy 1.5.15, whose edit_file takes Path, Target, Replacement and Edits[{Target, Replacement}] (its
	// tool schema, read 2026-11-24); Target and Replacement are the old and new text.
	it('Antigravity: an edit_file that writes the text of an env file name into .gitignore runs', () => {
		const edit = antigravity('edit_file', { Path: join(repoRoot, '.gitignore'), Target: 'node_modules/', Replacement: '.env.local' });
		expect(run(guardOf('.agents/hooks.json'), edit)).toEqual({ status: 0, stdout: '' });
	});

	/**
	 * The guard command of the Grok hook file, as Grok's runner would run it. Grok expands `${GROK_WORKSPACE_ROOT}` itself
	 * ("the runner performs the single expansion", hooks guide, "Hooks in Config Files", read 2026-11-24) and cmd.exe
	 * would not, so the helper substitutes it. On Windows Grok runs the command under pwsh, Windows PowerShell or Git
	 * Bash ("Unsupported Handler Fields"), so the platform shell here is close to Grok's run, not the same.
	 * @param command The handler's command.
	 * @returns The command with the workspace root in place.
	 */
	function grokCommand(command: string): string {
		const expanded = command.replace(/\$\{GROK_WORKSPACE_ROOT\}/g, () => repoRoot);
		if (expanded.includes('${')) throw new Error(`a variable is left in the Grok command: ${command}`);
		return expanded;
	}

	/**
	 * Run a Grok tool call through the committed hook file: every guard handler of every group whose matcher selects the
	 * tool ({@link grokSelects}), with the payload in the hooks guide's documented shape ("Input"). A file that has no
	 * guard handler at all throws.
	 * @param toolName The Grok tool name.
	 * @param toolInput The tool input.
	 * @returns One run per selected guard handler; none when the matcher leaves the tool unguarded.
	 */
	function grokGuard(toolName: string, toolInput: Record<string, unknown>): { status: number | null; stdout: string }[] {
		const isGuard = (handler: Handler): boolean => /\/scripts\/hooks\/guard\.ts" grok$/.test(handler.command);
		const groups = grokGroups();
		if (!groups.some((group) => group.hooks.some(isGuard))) throw new Error('.grok/hooks/guards.json runs no guard');
		const payload = {
			hookEventName: 'pre_tool_use',
			hook_event_name: 'PreToolUse',
			sessionId: 'g',
			cwd: repoRoot,
			workspaceRoot: repoRoot,
			permissionMode: 'default',
			toolName,
			toolInput,
			toolUseId: 'u',
			toolInputTruncated: false,
		};
		return groups
			.filter((group) => grokSelects(group.matcher ?? '', toolName))
			.flatMap((group) => group.hooks.filter(isGuard))
			.map((handler) => run(grokCommand(handler.command), payload));
	}

	it.each([
		['grep', { pattern: 'PROBE', path: join(repoRoot, 'tmp', '.env.probe') }],
		['grep', { pattern: 'PROBE', glob: '.env*' }],
		['monitor', { command: 'git commit --dry-run -m probe', description: 'probe' }],
		['monitor', { command: 'cat tmp/.env.probe', description: 'probe' }],
		['run_terminal_command', { command: 'git commit --dry-run -m probe' }],
		['read_file', { target_file: join(repoRoot, 'tmp', '.env.probe') }],
		['write', { file_path: 'tmp/.env.probe', content: 'A=1' }],
		['search_replace', { file_path: 'tmp/.env.probe', old_string: 'A=1', new_string: 'A=2' }],
	])('Grok: its matcher sends a %s call that names an env file or writes with git to the guard, which denies it with exit 2 and the decision JSON', (toolName, toolInput) => {
		const runs = grokGuard(toolName, toolInput);
		expect(runs.map((one) => one.status)).toEqual([2]);
		expect(JSON.parse(runs[0]?.stdout ?? '')).toMatchObject({ decision: 'deny' });
	});

	// A crashed guard also exits 0 with no output (it fails open), so each allow below sits next to a deny above that
	// runs the same command; the rule itself is tested in guard.test.ts.
	it('Grok: its matcher sends a grep for the words .env.local to the guard, which lets it run (owner decision Q5 A, 2026-11-24)', () => {
		expect(grokGuard('grep', { pattern: '.env.local', path: join(repoRoot, 'src') })).toEqual([{ status: 0, stdout: '' }]);
	});

	it('Grok: its matcher sends a monitor that tails a log to the guard, which lets it run (owner decision Q5 A, 2026-11-24)', () => {
		expect(grokGuard('monitor', { command: 'tail -f tmp/log.txt', description: 'log' })).toEqual([{ status: 0, stdout: '' }]);
	});
});

// Antigravity's tool names, read 2026-11-20: its hooks page names run_command, view_file, write_to_file,
// replace_file_content, multi_replace_file_content and grep_search; its permission rules name read_file and write_file;
// its SDK says create_file, edit_file, find_file and search_directory. Live on 2026-11-24, the IDE 2.7.0 agent listed
// read_file, write_file, edit_file and run_command, and the hook denied its read_file of an env file; it also listed
// send_message, define_subagent and schedule, which carry prompt text and stay out. find_file only lists names, but
// `.*file.*` sends it to the guard too, which denies a pattern naming an env file. Whether Antigravity anchors the
// matcher is not documented, so each name is tried both ways (owner decision Q1 A, 2026-11-20).
const GUARDED_TOOLS = [
	'run_command',
	'view_file',
	'read_file',
	'write_file',
	'create_file',
	'edit_file',
	'find_file',
	'write_to_file',
	'replace_file_content',
	'multi_replace_file_content',
	'grep_search',
	'search_directory',
];
const UNGUARDED_TOOLS = ['search_web', 'ask_question', 'generate_image', 'read_url_content', 'invoke_subagent', 'send_message', 'define_subagent', 'schedule'];

describe('the Antigravity matcher', () => {
	const file = JSON.parse(readFileSync(join(repoRoot, '.agents', 'hooks.json'), 'utf-8')) as { 'resurse-guards': { PreToolUse: { matcher: string }[] } };
	const matcher = file['resurse-guards'].PreToolUse[0]?.matcher ?? '';
	const matches = (name: string): boolean[] => [new RegExp(`^(?:${matcher})$`).test(name), new RegExp(matcher).test(name)];

	it.each(GUARDED_TOOLS)('sends %s to the guard, anchored or not', (name) => {
		expect(matches(name)).toEqual([true, true]);
	});

	it.each(UNGUARDED_TOOLS)('leaves %s to the tool, anchored or not', (name) => {
		expect(matches(name)).toEqual([false, false]);
	});
});

// Grok's tool names, from the tool list of a Grok 1.0.92 session in this repository (its tool_definitions.json, read
// 2026-11-24). grep and monitor join the guarded tools (owner decision Q5 A, 2026-11-24). list_dir only lists names and
// stays out, as do the tools that carry no file path or command of their own.
const GROK_GUARDED_TOOLS = ['run_terminal_command', 'monitor', 'read_file', 'write', 'search_replace', 'grep'];
const GROK_UNGUARDED_TOOLS = [
	'list_dir',
	'kill_command_or_subagent',
	'todo_write',
	'get_command_or_subagent_output',
	'spawn_subagent',
	'scheduler_create',
	'scheduler_delete',
	'scheduler_list',
	'search_tool',
	'use_tool',
	'workflow',
	'enter_plan_mode',
	'exit_plan_mode',
	'ask_user_question',
	'send_feedback',
	'web_fetch',
	'image_gen',
	'image_edit',
	'image_to_video',
	'reference_to_video',
];

describe('the Grok matcher', () => {
	const matchers = (): string[] => grokGroups().map((group) => group.matcher ?? '');

	it('is one list of the names Bash, Read, Write, Edit, Grep and monitor (owner decision Q5 A, 2026-11-24)', () => {
		expect(matchers()).toHaveLength(1);
		expect(grokNames(matchers()[0] ?? '').toSorted()).toEqual(['Bash', 'Edit', 'Grep', 'Read', 'Write', 'monitor']);
	});

	it.each(GROK_GUARDED_TOOLS)('sends %s to the guard', (tool) => {
		expect(matchers().some((matcher) => grokSelects(matcher, tool))).toBe(true);
	});

	it.each(GROK_UNGUARDED_TOOLS)('leaves %s to the tool', (tool) => {
		expect(matchers().some((matcher) => grokSelects(matcher, tool))).toBe(false);
	});

	// The model's own reading, by hand from the guide: names are compared exactly, and a matcher that is not a list is
	// refused rather than read, so widening the matcher to a pattern fails these tests instead of passing them.
	it('is read by the model as the guide says: exact names, aliases, and no pattern', () => {
		expect(grokSelects('Grep', 'grep')).toBe(true);
		expect(grokSelects('Write', 'write')).toBe(true);
		expect(grokSelects('Monitor', 'monitor')).toBe(false);
		expect(grokSelects('Bash, Read', 'read_file')).toBe(true);
		expect(() => grokSelects('*', 'grep')).toThrow('not a Grok list of names');
		expect(() => grokSelects('Bash|.*', 'grep')).toThrow('not a Grok list of names');
		expect(() => grokSelects('', 'grep')).toThrow('not a Grok list of names');
	});
});
