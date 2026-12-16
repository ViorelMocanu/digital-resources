/**
 * The PreToolUse command guard (OpenSpec change harness-guardrails, design D3 "The git rules", D4 "Failure modes",
 * D5 "The block message", D7 "The OpenSpec guard" and D8 "Env deny rules per tool"; spec harness--guards).
 *
 * One process per hook call: `node scripts/hooks/guard.ts <host>` reads the host's payload on stdin (`hook-io.ts`),
 * reads a shell command with both dialects (`shell-parse.ts`) and applies every rule to every command either reading
 * found:
 * - git: under the `read-only` policy, this checkout's default, every call that is not a read. Under either policy,
 *   and with their own rule names: `push`; `reset --hard`; `clean` unless a pure dry run; `branch -D` or a forced
 *   delete; `checkout` with a force flag or a folder pathspec; `restore` of a folder into the worktree. The missing
 *   pathspecs of a call are resolved with one read-only `git cat-file --batch-check`, so a deleted folder blocks and a
 *   deleted `LICENSE` passes. A git call whose words `xargs` extends counts as a write unless its subcommand only reads
 *   whatever follows it, and under either policy when it is one of the destructive subcommands above.
 * - gh and vercel (owner decision Q7 A, 2026-11-24), under either git policy: every call that is not a read. The reads
 *   are `gh pr view|list|diff|checks|status`, `issue view|list`, `run view|list|watch`, `repo view`, `release
 *   view|list`, and `gh api` GETs and GraphQL queries that send no file, their options read as gh's parser (pflag)
 *   reads them; `vercel ls|inspect|logs|whoami` and `env ls` without `--yes`; and `--help` after one of the tool's own
 *   commands, unless the word before it can be an option, or `--version` alone. They are read through every launcher
 *   (`gh.exe`, `vc`, `pnpm exec vercel`). An unknown command, an unknown option before it, a word there that expands,
 *   a word Bash can expand into an option, or one that cmd expands after the guard has read the line, counts as a write.
 * - OpenSpec: `openspec update` and `init` aimed at this checkout outside `<root>/tmp/`, and `openspec feedback` and
 *   `install` wherever they run, through every launcher. The owner's override is `RESURSE_GUARD_ALLOW=openspec` in the
 *   guard's own environment, never in the command text; each use is logged to
 *   `<root>/tmp/agent-state/guard-overrides.log`.
 * - Env files: a command word, argument or redirect that names `.env`, a `.env.*` other than `.env.example`,
 *   `.dev.vars` or a `.dev.vars.*`, also behind the `@` with which curl and gh read a file, except listing commands,
 *   `git check-ignore`/`ls-files`/`status`, Node's `--env-file` and the pattern of a search. File tools are scanned
 *   for such a path in every string value. Each value is tidied first, as Windows, a file URL and ripgrep resolve it
 *   (owner decision Q4 A, 2026-11-24): an NTFS stream (`::$DATA`), trailing dots and whitespace, `.`, `..` and empty
 *   segments, ASCII percent escapes, and a file URL's query or fragment. A file-tool call with more strings than the
 *   guard reads (1,000) is denied; an MCP or resource call is not capped.
 * - Code tools (owner decision Q6 A, 2026-11-24), by name: a host tool that runs a script the guard cannot read
 *   (Antigravity's `run_workflow`), and an MCP call to Playwright's `browser_run_code_unsafe` or `browser_evaluate`,
 *   named by the hook's tool name or by any argument outside the text names, up to eight levels deep and however many
 *   strings come before it, a JSON string of arguments included. Every other MCP call is judged by its arguments as a
 *   file tool is, a JSON string of them read by its keys.
 * - Typed text (owner decision Q3 A, 2026-11-24): text typed into a shell that is already running (Antigravity's
 *   `manage_task` `Input`, Codex's `write_stdin` `chars`) gets every rule here, line by line, before its Enter, and
 *   with no working folder, since the shell may have moved. A control key can drop the line or leave it whole, and the
 *   guard cannot tell which, so each line is read every way its keys allow: from its start or any key to any key or
 *   its end, with the keys between doing nothing; an eraser erases only what was typed after the last key counted.
 *   An Enter after which an eraser can reach back across it, or after a line-continuation character, counts as such a
 *   key too, a line break when it does nothing. A word-erase key is read as Bash's readline and PowerShell's
 *   PSReadLine each erase with it, and each reading is also read as cmd.exe reads it, with its `%X%` expansions as
 *   they are and removed. The whole text is also read with every key a line break, with every key doing nothing, and
 *   as if an earlier send had left a quote open, which counts only by the commands it holds. A line-editing key
 *   (Ctrl-U, Ctrl-W, an arrow) also brings the raw-text check. Every other string of the call is judged the same way,
 *   and a call whose text the guard cannot read is blocked: a key record, or readings past one budget for the call.
 * - The lock gate (D17): while another process holds this checkout's lock (`scripts/checkout-lock.ts`), the pnpm
 *   commands that change `node_modules` or the lockfile, the raw `astro build`, `playwright test`, a `serve` of the
 *   build output, `node scripts/serve-static.ts`, `sync-harness.ts` (not `--check` or `--diff`) and `openspec-port.ts`,
 *   and repo-wide fixers (no path, `.`, a folder or a glob). The checkout is the one
 *   the command runs in: the payload's folder, a literal `cd` earlier in the call, or pnpm's `-C`. The holder is read
 *   only for a command on that list, and any error in reading it allows.
 *
 * A text that no reading completes, or that holds a dynamic command, also gets the raw-text suspicion check (D4).
 * A block prints the three-line D5 message; an allow prints nothing that skips the host's own prompt.
 *
 * Uses only `node:` built-ins, its sibling modules and `scripts/lib/`; the lock's holder comes from
 * `scripts/lib/lock-holder.ts`, so a guard call loads neither `node:net` nor `node:crypto` (design D1). No side
 * effects on import.
 */

import {
	type Decision,
	type HookContext,
	type HookHandlers,
	type Host,
	MAX_LOG_LINE_CHARS,
	TYPED_TOOLS,
	type ToolCall,
	agentStateFile,
	appendCapped,
	asciiLine,
	clip,
	hookRoot,
	localIso,
	parsePayload,
	patchHeaders,
	safeMain,
} from './hook-io.ts';
import { type Env, isInside, pathFor, placeWord, scratchPath, withoutRepoVariables } from '../lib/checkout-root.ts';
import { type Holder, TOKEN_VARIABLE, describeHolder, readHolderSync } from '../lib/lock-holder.ts';
import {
	NODE_VALUED,
	PNPM_GLOBAL_VALUED,
	type ParseOptions,
	type ParseResult,
	type SimpleCommand,
	type Word,
	commandName,
	parseCommand,
	readGitCall,
	readShell,
} from './shell-parse.ts';
import { existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

// ─── Types ───────────────────────────────────────────────────────────────────

/** Which rule set a block comes from. */
export type RuleKind = 'git' | 'openspec' | 'service' | 'env' | 'code' | 'suspicion' | 'lock';

/** A rule set whose rules a command can break; a suspicion block stands for one of them. */
type RuleSet = Exclude<RuleKind, 'suspicion'>;

/** A blocked command: the rule and the part of the command that matched. */
export interface Block {
	kind: RuleKind;
	/** The rule, such as `git push`. */
	rule: string;
	/** The matching part of the command, one ASCII line. */
	match: string;
	/** For a suspicion block, the rule set whose rule the text looked like it breaks. */
	suspected?: RuleSet;
	/** A reason that replaces the rule set's usual `Why:` line: the lock's holder, or what a code tool runs. */
	why?: string;
	/** Advice that replaces the rule set's usual `Do instead:` line, ending with a full stop: how to split a call. */
	instead?: string;
}

/**
 * Asks git what `<rev>:<path>` names in a folder: `tree`, `blob`, or null when git does not know it. A probe with
 * `batch` answers several specs, in their order, in one git process; the guard asks through it when it is there.
 */
export interface GitProbe {
	(dir: string, spec: string): string | null;
	batch?: (dir: string, specs: readonly string[]) => (string | null)[];
}

/**
 * Which git calls the guard blocks: `read-only` blocks every call that is not a read, because this checkout's owner
 * makes every git write; `destructive-only` blocks only the publishing and work-losing forms, and is what the
 * rule tables in the tests of those forms run under.
 */
export type GitPolicy = 'read-only' | 'destructive-only';

/** The git policy of this checkout. */
const DEFAULT_GIT_POLICY: GitPolicy = 'read-only';

/** What the guard reads from the outside world; injectable for tests. */
export interface GuardDeps {
	/** The git policy of this checkout. */
	gitPolicy: GitPolicy;
	/** Tells whether a path is a folder, a file, or missing. */
	stat: (path: string) => 'dir' | 'file' | null;
	/** Tells whether a path exists (the walk up to a checkout root). */
	exists: (path: string) => boolean;
	/** Asks git what pathspecs name, from {@link makeGitProbe}. */
	gitProbe: GitProbe;
	/** The shell parser. */
	parse: (text: string, options: ParseOptions) => ParseResult;
	/** The lock gate of design D17, from {@link makeLockGate}. */
	lockGate: (commands: readonly SimpleCommand[], scope: GuardScope) => Block | null;
	/** Appends one line to a log, best effort. */
	log: (file: string, line: string) => boolean;
}

/** Where a command runs, and what the guard may use to judge it. */
export interface GuardScope {
	platform: NodeJS.Platform;
	/** The guard's own environment, which carries the owner's override. */
	env: Env;
	/** The folder the call runs in, or null. */
	cwd: string | null;
	/** The checkout root found from it, or null. */
	root: string | null;
	host: Host;
	now: () => Date;
	deps: GuardDeps;
	/** The override uses already logged for this tool call, so that two readings of one command log it once. */
	overridesLogged?: Set<string>;
}

/** How long one `git cat-file --batch-check` may take. */
const PROBE_TIMEOUT_MS = 2000;

/** How deep `-c alias.x=…` bodies are followed. */
const MAX_ALIAS_DEPTH = 3;

/** The longest `match` in a block message. */
const MAX_MATCH_CHARS = 120;

// ─── Dependencies ────────────────────────────────────────────────────────────

/**
 * Tell what a path is.
 * @param path The path.
 * @returns `dir`, `file`, or null when it does not exist.
 */
function statKind(path: string): 'dir' | 'file' | null {
	try {
		return statSync(path).isDirectory() ? 'dir' : 'file';
	} catch {
		return null;
	}
}

/**
 * A git probe from its batch form; the single form asks a batch of one.
 * @param batch Answers several specs in one call, in their order.
 * @returns The probe.
 */
function fromBatch(batch: NonNullable<GitProbe['batch']>): GitProbe {
	return Object.assign((dir: string, spec: string): string | null => batch(dir, [spec])[0] ?? null, { batch });
}

/**
 * Ask a probe about several specs: in one batch when it has one, else one at a time.
 * @param probe The probe.
 * @param dir The folder git runs in.
 * @param specs The `<rev>:<path>` specs.
 * @returns The answers, in the specs' order.
 */
function probeAll(probe: GitProbe, dir: string, specs: readonly string[]): (string | null)[] {
	return probe.batch?.(dir, specs) ?? specs.map((spec) => probe(dir, spec));
}

/**
 * Build the read-only git probe: one `git -C <dir> cat-file --batch-check` per batch, with the specs on stdin, without
 * a shell, with a 2 s timeout, and without the variables that would aim git at another repository. Git answers each
 * line with `<oid> <type> <size>` or `<spec> missing` (verified, git 2.55); a fatal error (a path outside the
 * repository) ends its output early, and the specs it did not answer stay unknown. A spec with a line break would
 * split on stdin, so it is not asked and stays unknown.
 * @param env The environment to run git with.
 * @returns The probe: each answer is the object type, or null when git does not know the spec or fails.
 */
export function makeGitProbe(env: Env): GitProbe {
	const clean = withoutRepoVariables(env);
	return fromBatch((dir, specs) => {
		const asked = specs.filter((spec) => !/[\r\n]/.test(spec));
		const types = new Map<string, string | null>();
		if (asked.length > 0) {
			const result = spawnSync('git', ['-C', dir, 'cat-file', '--batch-check'], {
				env: clean,
				input: asked.map((spec) => `${spec}\n`).join(''),
				encoding: 'utf-8',
				timeout: PROBE_TIMEOUT_MS,
				windowsHide: true,
			});
			const lines = (result.stdout ?? '').split(/\r?\n/);
			for (const [index, spec] of asked.entries()) types.set(spec, /^[0-9a-f]{40,64} (\S+) \d+$/.exec(lines[index] ?? '')?.[1] ?? null);
		}
		return specs.map((spec) => types.get(spec) ?? null);
	});
}

/**
 * The guard's real dependencies.
 * @param env The environment for the git probe.
 * @returns The dependencies.
 */
export function defaultGuardDeps(env: Env = process.env): GuardDeps {
	return {
		gitPolicy: DEFAULT_GIT_POLICY,
		stat: statKind,
		exists: existsSync,
		gitProbe: makeGitProbe(env),
		parse: parseCommand,
		lockGate: makeLockGate(),
		log: (file, line) => appendCapped(file, line),
	};
}

// ─── Shared helpers ──────────────────────────────────────────────────────────

/**
 * Show a command's words as one short ASCII line.
 * @param words The words.
 * @returns The line.
 */
function shown(words: readonly Word[]): string {
	return clip(asciiLine(words.map((word) => word.value).join(' ')), MAX_MATCH_CHARS);
}

/**
 * The last path segment of a value, splitting on both slashes, `=` and `:`.
 * @param value The value.
 * @returns The segment.
 */
function lastSegment(value: string): string {
	return (value.split(/[\\/=:]/).at(-1) ?? '').trim();
}

// ─── Env files (D8) ──────────────────────────────────────────────────────────

/**
 * Whether a file name is a denied env file: `.env`, any `.env.*` but `.env.example`, `.dev.vars` or any
 * `.dev.vars.*`, in any letter case.
 * @param name A file name, without folders.
 * @returns True when the guard denies it.
 */
export function isDeniedEnvName(name: string): boolean {
	const base = name.toLowerCase();
	if (base === '.env.example') return false;
	return base === '.env' || base.startsWith('.env.') || base === '.dev.vars' || base.startsWith('.dev.vars.');
}

/** A percent escape of an ASCII character, as a file URL carries it (`%2E` for `.`). */
const PERCENT_ASCII = /%([0-7][0-9a-f])/gi;

/**
 * A character a reader drops from the end of a name: the dots and spaces Windows strips, and the whitespace ripgrep
 * trims from a glob, U+0085 included, which JavaScript's `\s` lacks (ripgrep 14.1.1 on a dummy file, 2026-11-24).
 */
const TRAILING_CHAR = /^[.\s\u0085]$/;

/** The type of an NTFS stream, after the stream's name and a second colon: `$DATA` in `.env::$DATA`. */
const STREAM_TYPE = /^\$[a-z_]+$/i;

/**
 * Decode a value's ASCII percent escapes, as a file URL reader does.
 * @param value The value.
 * @returns The value with each `%XX` below `%80` replaced by its character.
 */
function decodeAscii(value: string): string {
	return value.replace(PERCENT_ASCII, (_escape, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)));
}

/**
 * A file name as Windows and ripgrep read it: its trailing dots and whitespace ({@link TRAILING_CHAR}) dropped and an
 * NTFS stream after it (`::$DATA`, `:name:$DATA`) cut, again while either changes it, so that `.env::$DATA. ` ends as
 * `.env` (the review of the Q4 A design, B1). It walks back from the end once, so a crafted name costs linear time.
 * @param name One path segment.
 * @returns The name.
 */
function tidyName(name: string): string {
	let end = name.length;
	for (;;) {
		while (end > 0 && TRAILING_CHAR.test(name.charAt(end - 1))) end--;
		const type = name.lastIndexOf(':', end - 1);
		if (type < 1 || !STREAM_TYPE.test(name.slice(type + 1, end))) return name.slice(0, end);
		const stream = name.lastIndexOf(':', type - 1);
		if (stream === -1) return name.slice(0, end);
		end = stream;
	}
}

/**
 * Tidy a path the way Windows, a file URL and ripgrep resolve it, so that each spelling that opens a file ends in the
 * file's own name (owner decision Q4 A, 2026-11-24): for a reader of file URLs, the query or fragment dropped from the
 * first `?` or `#` (`.env?x=1`, `.env#x`; the review's B2), before the ASCII percent escapes are decoded (`%2Eenv`), so
 * an escaped `%23` stays part of the name; `.`, empty and `<folder>/..` segments resolved (`.env\.`, `.env/x/..`,
 * `.env/`); and the last segment tidied by {@link tidyName} (`.env .`, `.env::$DATA`). Checked on a dummy file by the
 * design and its review (2026-11-24): Node opens a stream, `\.`, `/x/..`, a trailing separator and an escaped file URL
 * with a query or a fragment; PowerShell and .NET also trailing dots and spaces, after a stream too.
 * @param value A path, or a part of a word that may hold one.
 * @param cut Whether to drop a query or a fragment, as a reader of file URLs does.
 * @returns The tidied path, with `/` between its segments.
 */
function tidyPath(value: string, cut: boolean): string {
	const suffix = cut ? value.search(/[?#]/) : -1;
	const kept: string[] = [];
	for (const segment of decodeAscii(suffix === -1 ? value : value.slice(0, suffix)).split(/[\\/]/)) {
		if (segment === '' || segment === '.') continue;
		if (segment === '..' && kept.length > 0 && kept.at(-1) !== '..') kept.pop();
		else kept.push(segment);
	}
	const last = tidyName(kept.pop() ?? '');
	return [...kept, last].join('/');
}

/**
 * The denied env file a tidied path ends in, if any: its last segment, also after a `=` or a `:` (`--file=.env`),
 * without a leading `@`, since curl (`-d @.env.local`) and gh (`-F q=@.env.local`) send the file it names (review of the
 * Q7 A design, finding F1, 2026-11-24); or a glob that starts with an env name (`.env*`). A segment with whitespace
 * inside is a sentence, not a file name (`echo ".env.local holds…"`).
 * @param path A path tidied by {@link tidyPath}, or one segment tidied by {@link tidyName}.
 * @returns The name, or null.
 */
function envName(path: string): string | null {
	const base = lastSegment(path).replace(/^@+/, '');
	if (/\s/.test(base)) return null;
	return isDeniedEnvName(base) || /^\.(?:env|dev\.vars)[*?[]/i.test(base) ? base : null;
}

/** A folder step that `..` removes: `..` up to a comma, a query or a fragment (`..`, `..,x`, `..#x`). */
const PARENT_STEP = /^\.\.(?:$|[,?#])/;

/**
 * The denied env file that a comma hides from the readings of {@link envHit} one part at a time, if any: an env name at
 * the end of a folder step, then a later step that holds a comma, then a `..` step, so that the env name is left last
 * when the comma is only part of a folder's name (`.env\x,y\..`, also in a PowerShell list whose other commas split
 * it; the reviews of the Q4 A build, bypass-B-1, where .NET, PowerShell and Node opened `<dir>\probe.txt\x,y\..`).
 * Each such value is denied whichever step the `..` removes, so `.env\x,y\..\README.md` is denied too; with no comma
 * between the env name and the `..`, the part readings are exact, and `docs\.env\..\README.md` runs. A `..` step that
 * a query or a fragment ends counts too (`file:///G:/repo/.env/x,y/..#z`). It walks back from the end once, so a
 * crafted value costs linear time.
 * @param value The value, decoded.
 * @returns The name, or null.
 */
function envAcrossComma(value: string): string | null {
	const segments = value.split(/[\\/]/);
	let parent = false;
	let comma = false;
	for (let index = segments.length - 1; index >= 0; index--) {
		const segment = segments[index] ?? '';
		if (comma) {
			const hit = envName(tidyName(segment.slice(segment.lastIndexOf(',') + 1)));
			if (hit !== null) return hit;
		}
		if (parent && segment.includes(',')) comma = true;
		if (PARENT_STEP.test(segment)) parent = true;
	}
	return null;
}

/**
 * The denied env file a value names, if any, in each reading a reader can give it ({@link tidyPath}, {@link envName}):
 * each comma-separated part, as PowerShell splits a list, first without a query or a fragment, as a reader of file
 * URLs drops them, also from a path that holds no `file:` (`curl --proto-default file /G:/repo/.env#x`,
 * `node --import ./.env#x`), then whole, where a `#` or a `?` is part of a folder's name that `..` removes
 * (`.env\file:#\..`); and the readings where a comma is part of a name ({@link envAcrossComma}). The reviews of the Q4
 * A build (2026-11-24, bypass-B-1, B-2 and S-1, honest-use-F1) found each reading open.
 * @param value A word, or a single-line string of a file tool.
 * @returns The name, or null.
 */
function envHit(value: string): string | null {
	for (const part of value.split(',')) {
		const hit = (/[?#]/.test(part) ? envName(tidyPath(part, true)) : null) ?? envName(tidyPath(part, false));
		if (hit !== null) return hit;
	}
	return value.includes(',') ? envAcrossComma(decodeAscii(value)) : null;
}

/**
 * A search filter as ripgrep and grep read it, each backslash escaping the character after it, so `.en\v` is `.env`
 * (ripgrep 14.1.1 and GNU grep 3.0 on a dummy file, the reviews of the Q4 A build, bypass-S-2). A path never gets
 * this reading: `.\env` names a folder `env`.
 * @param filter The filter.
 * @returns The filter with its escapes read.
 */
function unescapeFilter(filter: string): string {
	return filter.replace(/\\([\s\S])/g, '$1');
}

/**
 * The denied env file a patch's headers name, if any; a `Delete File` header counts too.
 * @param text A multi-line string.
 * @returns The name, or null.
 */
function patchHit(text: string): string | null {
	for (const { path } of patchHeaders(text)) {
		const hit = envHit(path);
		if (hit !== null) return hit;
	}
	return null;
}

/**
 * A block of the env rule.
 * @param name The denied name.
 * @returns The block.
 */
function envBlock(name: string): Block {
	return { kind: 'env', rule: 'env file', match: clip(asciiLine(name), MAX_MATCH_CHARS) };
}

/** Commands that only test for or list a file (design D8). */
const LISTERS = new Set(['ls', 'dir', 'gci', 'get-childitem', 'test-path', 'test', '[', '[[', 'stat']);

/** Listers whose output, piped on, carries the files themselves in PowerShell. */
const OBJECT_LISTERS = new Set(['ls', 'dir', 'gci', 'get-childitem']);

/** Git subcommands that only test for or list a file. */
const GIT_LISTERS = new Set(['check-ignore', 'ls-files', 'status']);

/** A search tool's options: the short letters and long names that take a value. */
interface SearchOptions {
	short: string;
	long: ReadonlySet<string>;
	/** Those of the short letters whose value filters the files the search reads. */
	filterShort: string;
	/** Those of the long names whose value filters the files the search reads. */
	filterLong: ReadonlySet<string>;
}

/** grep's options that take a value; `--include` filters the files it reads. */
const GREP_OPTIONS: SearchOptions = {
	filterShort: '',
	filterLong: new Set(['include']),
	short: 'efmABCdD',
	long: new Set([
		'file',
		'max-count',
		'after-context',
		'before-context',
		'context',
		'devices',
		'directories',
		'include',
		'exclude',
		'exclude-dir',
		'exclude-from',
		'label',
		'binary-files',
		'group-separator',
	]),
};

/** ripgrep's options that take a value; `-g` values are still checked as paths, and also as filters. */
const RG_OPTIONS: SearchOptions = {
	filterShort: 'g',
	filterLong: new Set(['glob', 'iglob']),
	short: 'efgtTmABCjMEr',
	long: new Set([
		'file',
		'glob',
		'iglob',
		'type',
		'type-not',
		'max-count',
		'after-context',
		'before-context',
		'context',
		'threads',
		'max-columns',
		'encoding',
		'replace',
		'type-add',
		'type-clear',
		'max-depth',
		'max-filesize',
		'path-separator',
		'sort',
		'sortr',
		'colors',
		'context-separator',
		'field-match-separator',
		'field-context-separator',
		'engine',
		'pre',
		'pre-glob',
		'dfa-size-limit',
		'regex-size-limit',
		'ignore-file',
		'hostname-bin',
		'hyperlink-format',
	]),
};

/** git grep's options that take a value; it filters files by pathspec, which is read as a path. */
const GIT_GREP_OPTIONS: SearchOptions = {
	filterShort: '',
	filterLong: new Set(),
	short: 'efABCm',
	long: new Set(['file', 'after-context', 'before-context', 'context', 'max-count', 'max-depth', 'threads', 'open-files-in-pager']),
};

/** The arguments of a search that the env rule reads its own way. */
interface SearchArgs {
	/** The indexes of its pattern words: the `-e`/`--regexp` values, or else the first positional. */
	patterns: Set<number>;
	/** The values of its file filters, without their option: `.env` for `-g .env`, `-g.env` and `--glob=.env`. */
	filters: string[];
}

/**
 * A search's pattern words and file filters.
 * @param words The command's words.
 * @param start The index of the first argument.
 * @param options The tool's options that take a value.
 * @returns The patterns and the filters.
 */
function readSearch(words: readonly Word[], start: number, options: SearchOptions): SearchArgs {
	const patterns = new Set<number>();
	const filters: string[] = [];
	let explicit = false;
	let first = -1;
	for (let index = start; index < words.length; index++) {
		const value = words[index]?.value ?? '';
		if (value === '--') {
			if (first === -1 && index + 1 < words.length) first = index + 1;
			break;
		}
		if (value.startsWith('--') && value.length > 2) {
			const equals = value.indexOf('=');
			const name = value.slice(2, equals === -1 ? undefined : equals);
			if (name === 'regexp') {
				explicit = true;
				if (equals !== -1) patterns.add(index);
				else patterns.add(++index);
			} else if (options.long.has(name) && equals === -1) index++;
			if (options.filterLong.has(name)) filters.push(equals === -1 ? (words[index]?.value ?? '') : value.slice(equals + 1));
			continue;
		}
		if (value.startsWith('-') && value.length > 1) {
			for (let at = 1; at < value.length; at++) {
				const letter = value[at] ?? '';
				if (!options.short.includes(letter)) continue;
				const attached = value.length > at + 1;
				if (letter === 'e') {
					explicit = true;
					patterns.add(attached ? index : index + 1);
				}
				if (!attached) index++;
				if (options.filterShort.includes(letter)) filters.push(attached ? value.slice(at + 1) : (words[index]?.value ?? ''));
				break;
			}
			continue;
		}
		if (first === -1) first = index;
	}
	if (!explicit && first !== -1) patterns.add(first);
	return { patterns, filters };
}

/** `Select-String` parameters that take a value. */
const SELECT_STRING_VALUED = ['pattern', 'path', 'literalpath', 'include', 'exclude', 'encoding', 'context', 'culture', 'inputobject'];

/**
 * The indexes of a `Select-String` pattern: the `-Pattern` value, or else the first positional.
 * @param words The command's words.
 * @returns The indexes.
 */
function selectStringPatterns(words: readonly Word[]): Set<number> {
	const patterns = new Set<number>();
	let explicit = false;
	let first = -1;
	for (let index = 1; index < words.length; index++) {
		const value = words[index]?.value ?? '';
		if (!/^-[A-Za-z]/.test(value)) {
			if (first === -1) first = index;
			continue;
		}
		const colon = value.indexOf(':');
		const name = value.slice(1, colon === -1 ? undefined : colon).toLowerCase();
		if (name.length >= 4 && 'pattern'.startsWith(name)) {
			explicit = true;
			patterns.add(colon === -1 ? ++index : index);
		} else if (colon === -1 && SELECT_STRING_VALUED.some((parameter) => parameter.startsWith(name))) index++;
	}
	if (!explicit && first !== -1) patterns.add(first);
	return patterns;
}

/**
 * The indexes of a `findstr` pattern: a `/c:` string, or else the first positional.
 * @param words The command's words.
 * @returns The indexes.
 */
function findstrPatterns(words: readonly Word[]): Set<number> {
	const patterns = new Set<number>();
	let explicit = false;
	let first = -1;
	for (let index = 1; index < words.length; index++) {
		const value = words[index]?.value ?? '';
		if (value.startsWith('/')) {
			if (/^\/c:/i.test(value)) {
				explicit = true;
				patterns.add(index);
			}
		} else if (first === -1) first = index;
	}
	if (!explicit && first !== -1) patterns.add(first);
	return patterns;
}

/**
 * The indexes of Node's `--env-file` and `--env-file-if-exists` values, which Node loads itself.
 * @param words The command's words.
 * @returns The indexes.
 */
function nodeEnvFiles(words: readonly Word[]): Set<number> {
	const exempt = new Set<number>();
	for (let index = 1; index < words.length; index++) {
		const value = words[index]?.value ?? '';
		if (value === '--env-file' || value === '--env-file-if-exists') exempt.add(index + 1);
		else if (value.startsWith('--env-file=') || value.startsWith('--env-file-if-exists=')) exempt.add(index);
	}
	return exempt;
}

/**
 * The env rule for one command (design D8).
 * @param command The command.
 * @param next The command after it in the same reading, to see whether its output is piped on.
 * @param platform The platform whose path rules name the command.
 * @returns The block, or null.
 */
function envRule(command: SimpleCommand, next: SimpleCommand | undefined, platform: NodeJS.Platform): Block | null {
	const { words } = command;
	const name = words[0] === undefined ? '' : commandName(words[0].value, platform);
	const pipedOn = next?.piped === true;
	let skipWords = false;
	let exempt = new Set<number>();
	let filters: string[] = [];
	if (LISTERS.has(name)) skipWords = !(pipedOn && OBJECT_LISTERS.has(name));
	else if (name === 'git') {
		const call = readGitCall(words);
		const sub = call.sub === -1 ? '' : (words[call.sub]?.value.toLowerCase() ?? '');
		if (GIT_LISTERS.has(sub)) skipWords = !pipedOn;
		else if (sub === 'grep') exempt = readSearch(words, call.sub + 1, GIT_GREP_OPTIONS).patterns;
	} else if (name === 'grep' || name === 'egrep' || name === 'fgrep') ({ patterns: exempt, filters } = readSearch(words, 1, GREP_OPTIONS));
	else if (name === 'rg') ({ patterns: exempt, filters } = readSearch(words, 1, RG_OPTIONS));
	else if (name === 'select-string' || name === 'sls') exempt = selectStringPatterns(words);
	else if (name === 'findstr') exempt = findstrPatterns(words);
	else if (name === 'node' || name === 'nodejs') exempt = nodeEnvFiles(words);
	if (!skipWords) {
		for (const [index, word] of words.entries()) {
			if (exempt.has(index)) continue;
			const hit = word.value.includes('\n') ? patchHit(word.value) : envHit(word.value);
			if (hit !== null) return envBlock(hit);
		}
		// A filter is read again as the search reads it, with its escapes and without its option (`-g.en\v`).
		for (const filter of filters) {
			const hit = envHit(unescapeFilter(filter));
			if (hit !== null) return envBlock(hit);
		}
	}
	for (const redirect of command.redirects) {
		const hit = envHit(redirect.value);
		if (hit !== null) return envBlock(hit);
	}
	return null;
}

/**
 * The argument names whose values are text to write, replace or describe, never a path, compared in lower case without
 * `_` or `-`: Claude Code's and Grok's `old_string`/`new_string`, `str_replace`'s `old_str`/`new_str`, Antigravity's
 * `CodeContent`, `TargetContent`, `ReplacementContent`, `Instruction` and `Description`, and a plain `content`.
 */
const CONTENT_KEYS = new Set([
	'oldstring',
	'newstring',
	'oldstr',
	'newstr',
	'content',
	'contents',
	'codecontent',
	'targetcontent',
	'replacementcontent',
	'instruction',
	'description',
	'text',
]);

/** The argument names whose value is text only when it is a plain string: a search's `Query`. A path nested under one is still a path. */
const TEXT_KEYS: ReadonlySet<string> = new Set(['query']);

/**
 * More such names for one tool only, by its name in lower case: Antigravity's `edit_file` takes the old and new text as
 * `Target` and `Replacement` (agy 1.5.15), and Grok's `grep` takes the text it searches for as `pattern` (Grok 1.0.92,
 * owner decision Q5 A). In another tool a `Target` can be the file written and a `pattern` a file-name glob (Claude
 * Code's `Glob`, Antigravity's `find_file`), so each stays a path there.
 */
const TOOL_TEXT_KEYS: ReadonlyMap<string, ReadonlySet<string>> = new Map([
	['edit_file', new Set([...TEXT_KEYS, 'target', 'replacement'])],
	['grep', new Set([...TEXT_KEYS, 'pattern'])],
]);

/**
 * The argument names whose value filters the files a search reads, compared as {@link CONTENT_KEYS} are: Grok's `glob`
 * and Antigravity's `Includes`. ripgrep reads a backslash in one as an escape ({@link unescapeFilter}).
 */
const FILTER_KEYS: ReadonlySet<string> = new Set(['glob', 'includes']);

/** One string value of a tool input. */
interface ToolString {
	value: string;
	/** It sits under a {@link CONTENT_KEYS} name, or is the plain string of a text name: text, never a path or a name. */
	content: boolean;
	/** It sits under a {@link FILTER_KEYS} name. */
	filter: boolean;
}

/**
 * A tool name that carries MCP calls: a host's generic MCP tool (Antigravity's `call_mcp_tool`) or its own name for one
 * tool (`mcp__<server>__<tool>`). Its arguments are not documented, and may arrive as one JSON string (owner decision
 * Q6 A, 2026-11-24).
 */
const MCP_NAME = /mcp/i;

/**
 * The object a string holds as JSON, or null when it holds none.
 * @param value The string.
 * @returns The object, or null.
 */
function jsonObject(value: string): Record<string, unknown> | null {
	const text = value.trim();
	return text.startsWith('{') ? parsePayload(text) : null;
}

/**
 * How many strings of a tool input the env rule reads. A file-tool call with more is denied (owner decision Q4 A,
 * 2026-11-24); in a call that is not capped ({@link UNCAPPED_TOOL}) a path after them passes the env rule.
 */
const MAX_TOOL_STRINGS = 1000;

/**
 * The tools whose calls are not capped at {@link MAX_TOOL_STRINGS}: those that decision Q6 A sends to the guard by a
 * name with `mcp` or `resource` in it (Antigravity's matcher), whose arguments are an MCP call's, not a file tool's;
 * an honest query can carry many values.
 */
const UNCAPPED_TOOL = /mcp|resource/i;

/** How deep in a tool input any rule reads; a string read as JSON counts one level more. */
const MAX_TOOL_DEPTH = 8;

/**
 * The string values of a tool's input, depth-first, with the text names of that tool, up to {@link MAX_TOOL_DEPTH}
 * levels (a string read as JSON counts one level more) and a count, past which nothing is collected. A value under a
 * content name, or a plain string under one of the tool's text names ({@link TEXT_KEYS}, or its set in
 * {@link TOOL_TEXT_KEYS}), is marked as content; one under a filter name ({@link FILTER_KEYS}) as a filter. For an MCP
 * call ({@link MCP_NAME}), a JSON string of arguments is read by its keys: `{"path":".env.local"}` names a file,
 * `{"query":".env.local"}` is text.
 * @param input The tool's input.
 * @param toolName The tool's name.
 * @param limit How many strings to read at most: one more than {@link MAX_TOOL_STRINGS} for the env rule, which then
 *   knows whether a call holds more than it reads; no limit for the name of a code tool, so that arguments placed
 *   before the name cannot hide it (the reviews of the Q6 A build, 2026-11-24).
 * @returns The strings, in order.
 */
function toolStrings(input: Record<string, unknown>, toolName: string, limit: number): ToolString[] {
	const text = TOOL_TEXT_KEYS.get(toolName.toLowerCase()) ?? TEXT_KEYS;
	const json = MCP_NAME.test(toolName);
	const strings: ToolString[] = [];
	const walk = (value: unknown, depth: number, content: boolean, filter: boolean): void => {
		if (strings.length >= limit || depth > MAX_TOOL_DEPTH) return;
		if (typeof value === 'string') {
			const parsed = json && !content ? jsonObject(value) : null;
			if (parsed === null) strings.push({ value, content, filter });
			else walk(parsed, depth + 1, content, filter);
		} else if (Array.isArray(value)) for (const item of value) walk(item, depth + 1, content, filter);
		else if (typeof value === 'object' && value !== null) {
			for (const [key, item] of Object.entries(value)) {
				const name = key.toLowerCase().replace(/[_-]/g, '');
				walk(item, depth + 1, content || CONTENT_KEYS.has(name) || (typeof item === 'string' && text.has(name)), filter || FILTER_KEYS.has(name));
			}
		}
	};
	walk(input, 0, false, false);
	return strings;
}

/**
 * The denied env file one string of a file tool names, if any: a multi-line string through its patch headers, text
 * never, any other string as a path ({@link envHit}), and a filter also as the search reads it ({@link unescapeFilter}).
 * @param string The string.
 * @returns The name, or null.
 */
function toolStringHit(string: ToolString): string | null {
	const { value, content, filter } = string;
	if (value.includes('\n')) return patchHit(value);
	if (content) return null;
	return envHit(value) ?? (filter ? envHit(unescapeFilter(value)) : null);
}

/**
 * The env rule for a file tool (design D8): every single-line string value outside the content names is read as a
 * path, so unknown argument names still work, and multi-line ones (file content, a Codex patch) only through their
 * patch headers. A single line of replacement text that names an env file (`.env.*` added to `.gitignore`) is not a
 * read of it. Every MCP call that is not denied by name is judged the same way ({@link toolStrings}). The rule reads
 * the first {@link MAX_TOOL_STRINGS} strings; a call with more, other than an MCP or resource call
 * ({@link UNCAPPED_TOOL}), is denied when none of those names an env file (owner decision Q4 A, 2026-11-24). A string
 * nested deeper than {@link MAX_TOOL_DEPTH} levels is neither read nor counted, as before the decision.
 * @param input The tool's input.
 * @param toolName The tool's name, which can add text names ({@link TOOL_TEXT_KEYS}) and marks an MCP call.
 * @returns The block, or null.
 */
export function checkFileTool(input: Record<string, unknown>, toolName = ''): Block | null {
	const strings = toolStrings(input, toolName, MAX_TOOL_STRINGS + 1);
	for (const string of strings.slice(0, MAX_TOOL_STRINGS)) {
		const hit = toolStringHit(string);
		if (hit !== null) return envBlock(hit);
	}
	return strings.length > MAX_TOOL_STRINGS && !UNCAPPED_TOOL.test(toolName) ? oversizedBlock(toolName) : null;
}

/**
 * A block for a file-tool call with more strings than the env rule reads (owner decision Q4 A, 2026-11-24), denied
 * rather than run half read, with that reason and advice of its own.
 * @param toolName The tool's name.
 * @returns The block.
 */
function oversizedBlock(toolName: string): Block {
	const most = String(MAX_TOOL_STRINGS);
	return {
		kind: 'env',
		rule: `file-tool call with more than ${most} strings`,
		match: clip(asciiLine(toolName) || 'tool input', MAX_MATCH_CHARS),
		why: `the guard reads at most ${most} strings of a file-tool call, so it cannot tell whether the others name an env file (owner decision Q4 A).`,
		instead: `split it into smaller calls of at most ${most} strings each.`,
	};
}

// ─── Code tools (owner decision Q6 A) ────────────────────────────────────────

/** A tool that runs code the guard cannot read: the rule a block names, and why it is denied. */
interface CodeTool {
	rule: string;
	why: string;
}

/**
 * Host tools that run code the guard cannot read, by name in lower case: Antigravity's `run_workflow` runs a Python
 * script in its own process, and only the script's own tool calls reach the hooks. A `Map`, so a tool named
 * `constructor` finds nothing.
 */
const HOST_CODE_TOOLS: ReadonlyMap<string, CodeTool> = new Map([
	[
		'run_workflow',
		{
			rule: 'a workflow script',
			why: 'it runs a script in its own process that the guard cannot read, so a git write or an env file read in it would go unchecked (AGENTS.md, Never 1 and 3; owner decision Q6 A).',
		},
	],
]);

/**
 * Playwright's MCP tools that run code the guard cannot read, by name in lower case (both names verified in
 * playwright-core 1.65.0): `browser_run_code_unsafe` runs it in the server's own process ("RCE-equivalent", its own
 * description); `browser_evaluate` runs JavaScript in the page, which cannot run git.
 */
const MCP_CODE_TOOLS: ReadonlyMap<string, CodeTool> = new Map([
	[
		'browser_run_code_unsafe',
		{
			rule: 'MCP tool browser_run_code_unsafe',
			why: "it runs code in the Playwright server's own process that the guard cannot read, so a git write or an env file read in it would go unchecked (AGENTS.md, Never 1 and 3; owner decision Q6 A).",
		},
	],
	[
		'browser_evaluate',
		{
			rule: 'MCP tool browser_evaluate',
			why: 'it runs JavaScript in the browser page that the guard cannot read; page code cannot run git, and the owner chose to deny it by name all the same (owner decision Q6 A).',
		},
	],
]);

/**
 * The characters that join a server's name to a tool's: `mcp__<server>__<tool>`, `<server>/<tool>`, `<server>.<tool>`,
 * `<server>:<tool>` and `<server>-<tool>`.
 */
const MCP_JOINERS = '_/.:-';

/**
 * A server's name before the joiner: no whitespace and at most one `/`, as in a scoped package (`@playwright/mcp`). A
 * URL (`https://host/docs/browser_evaluate`) and a sentence are not one, so neither names a tool.
 */
const SERVER_NAME = /^[^\s/]*(?:\/[^\s/]*)?$/;

/**
 * The MCP code tool a value names: the tool's name alone, or after a server's name and a joiner
 * (`mcp__plugin_playwright_playwright__browser_evaluate`, `playwright/browser_evaluate`), in any letter case.
 * @param value A tool name, or a string argument of an MCP call.
 * @returns The code tool, or null.
 */
function mcpCodeTool(value: string): CodeTool | null {
	const name = value.trim().toLowerCase();
	for (const [tool, code] of MCP_CODE_TOOLS) {
		if (name === tool) return code;
		const joiner = name.at(-tool.length - 1) ?? '';
		if (name.endsWith(tool) && joiner !== '' && MCP_JOINERS.includes(joiner) && SERVER_NAME.test(name.slice(0, -tool.length - 1))) return code;
	}
	return null;
}

/**
 * The code-tool rule (owner decision Q6 A, 2026-11-24): a host tool that runs a script, and a call to an MCP code tool,
 * are denied by name. The code tool is read from the hook's tool name, whatever it holds, and, for an MCP call
 * ({@link MCP_NAME}), from every string argument outside the text names up to {@link MAX_TOOL_DEPTH} levels deep, a
 * JSON string of arguments included: the argument names of a generic MCP tool are not documented. Every string is read,
 * however many come before the name, so padding in the arguments cannot hide it (the reviews of the Q6 A build,
 * bypass-R1 and honest-use-R1, 2026-11-24). A text argument that names a code tool (a documentation query) is text.
 * Other calls go on to {@link checkFileTool}.
 * @param toolName The tool's name as the host sent it.
 * @param input The tool's input.
 * @returns The block, or null.
 */
export function checkCodeTool(toolName: string, input: Record<string, unknown>): Block | null {
	const block = (code: CodeTool): Block => ({ kind: 'code', ...code, match: clip(asciiLine(toolName), MAX_MATCH_CHARS) });
	const named = HOST_CODE_TOOLS.get(toolName.toLowerCase()) ?? mcpCodeTool(toolName);
	if (named !== null) return block(named);
	if (!MCP_NAME.test(toolName)) return null;
	for (const { value, content } of toolStrings(input, toolName, Number.POSITIVE_INFINITY)) {
		const code = content ? null : mcpCodeTool(value);
		if (code !== null) return block(code);
	}
	return null;
}

// ─── Git (D3) ────────────────────────────────────────────────────────────────

/** A git subcommand's arguments, read with its value-taking options. */
interface GitArgs {
	/** Every short option letter seen. */
	shorts: Set<string>;
	/** Every long option name seen, lowercased, without `--` or a value. */
	longs: string[];
	/** The values of the value-taking options, by short letter or long name. */
	values: Map<string, Word[]>;
	/** Positional words before `--`. */
	positionals: Word[];
	/** Words after `--`. */
	pathspecs: Word[];
	/** `-h` or `--help` appeared. */
	help: boolean;
}

/**
 * Read a git subcommand's arguments, as git's option parser does: short clusters, long options in any unambiguous
 * prefix, and values attached or separate.
 * @param args The words after the subcommand.
 * @param shortValued The short letters that take a value.
 * @param longValued The long names that take a value.
 * @param pflag Read short options as pflag (gh's parser) does: a letter followed by `=` takes the rest of the word as
 *   its value, without the `=`, and ends the cluster, whether it takes a value or not (`-F=q=@x` is `q=@x`, `-i=t` is
 *   `-i` with the value `t`). Git keeps the `=` in the value (review of the Q7 A build, B1, 2026-11-24).
 * @returns The arguments.
 */
function readGitArgs(args: readonly Word[], shortValued: string, longValued: readonly string[], pflag = false): GitArgs {
	const out: GitArgs = { shorts: new Set(), longs: [], values: new Map(), positionals: [], pathspecs: [], help: false };
	const put = (key: string, word: Word | undefined): void => {
		if (word !== undefined) out.values.set(key, [...(out.values.get(key) ?? []), word]);
	};
	for (let index = 0; index < args.length; index++) {
		const word = args[index];
		if (word === undefined) break;
		const value = word.value;
		if (value === '--') {
			out.pathspecs.push(...args.slice(index + 1));
			break;
		}
		if (value === '-h' || value === '--help') {
			out.help = true;
			continue;
		}
		if (value.startsWith('--') && value.length > 2) {
			const equals = value.indexOf('=');
			const name = value.slice(2, equals === -1 ? undefined : equals).toLowerCase();
			out.longs.push(name);
			const canonical = longValued.find((option) => option.startsWith(name));
			if (canonical !== undefined) {
				if (equals !== -1) put(canonical, { ...word, value: value.slice(equals + 1) });
				else put(canonical, args[++index]);
			}
			continue;
		}
		if (value.startsWith('-') && value.length > 1 && word.literal) {
			for (let at = 1; at < value.length; at++) {
				const letter = value[at] ?? '';
				out.shorts.add(letter);
				if (pflag && value[at + 1] === '=' && value.length > at + 2) {
					if (shortValued.includes(letter)) put(letter, { ...word, value: value.slice(at + 2) });
					break;
				}
				if (!shortValued.includes(letter)) continue;
				if (value.length > at + 1) put(letter, { ...word, value: value.slice(at + 1) });
				else put(letter, args[++index]);
				break;
			}
			continue;
		}
		out.positionals.push(word);
	}
	return out;
}

/**
 * Whether a long option, in any prefix git accepts, appeared.
 * @param longs The long names seen.
 * @param option The full option name.
 * @returns True when one of them abbreviates it.
 */
function hasLong(longs: readonly string[], option: string): boolean {
	return longs.some((name) => name !== '' && option.startsWith(name));
}

/**
 * Whether a pathspec names a folder or the whole tree by its form alone (design D3): `.`, `..`, pathspec magic, a
 * glob, or a trailing slash.
 * @param value The pathspec.
 * @returns True for a folder-like form.
 */
function folderLike(value: string): boolean {
	return value === '.' || value === '..' || value === './' || value === '.\\' || value.startsWith(':') || /[*?[]/.test(value) || /[\\/]$/.test(value);
}

/**
 * Whether the first `checkout` positional, which names a branch or commit unless it looks like a folder, is a
 * folder; git is never asked about it.
 * @param word The word.
 * @param dir The effective folder, or null.
 * @param scope The guard scope.
 * @returns True for a folder.
 */
function branchIsFolder(word: Word, dir: string | null, scope: GuardScope): boolean {
	if (!word.literal) return false;
	if (folderLike(word.value)) return true;
	return dir !== null && scope.deps.stat(pathFor(scope.platform).resolve(dir, word.value)) === 'dir';
}

/**
 * Whether any pathspec is a folder (design D3): by form, as an existing folder, or, for the names that exist neither
 * as a file nor as a folder, by one git probe for all of them (`<rev>:<path>`), where only `blob` passes. A pathspec
 * that cannot be placed counts as a folder.
 * @param specs The pathspecs.
 * @param dir The effective folder, or null.
 * @param rev The source revision; empty for the index.
 * @param scope The guard scope.
 * @returns True when one of them is a folder.
 */
function anyFolder(specs: readonly Word[], dir: string | null, rev: string, scope: GuardScope): boolean {
	if (dir === null) return specs.length > 0;
	const path = pathFor(scope.platform);
	const unknown: string[] = [];
	for (const spec of specs) {
		if (!spec.literal || folderLike(spec.value)) return true;
		const full = path.resolve(dir, spec.value);
		const kind = scope.deps.stat(full);
		if (kind === 'dir') return true;
		if (kind !== null) continue;
		const relative = path.relative(dir, full).replace(/\\/g, '/');
		unknown.push(`${rev}:${relative.startsWith('..') ? relative : `./${relative}`}`);
	}
	return unknown.length > 0 && probeAll(scope.deps.gitProbe, dir, unknown).some((type) => type !== 'blob');
}

/**
 * A block of the git rules.
 * @param rule The rule.
 * @param command The command.
 * @returns The block.
 */
function gitBlock(rule: string, command: SimpleCommand): Block {
	return { kind: 'git', rule, match: shown(command.words) };
}

/** Git subcommands that only read, whatever their arguments. */
const GIT_READ_ONLY = new Set([
	'annotate',
	'blame',
	'cat-file',
	'check-attr',
	'check-ignore',
	'check-mailmap',
	'check-ref-format',
	'cherry',
	'count-objects',
	'describe',
	'diff',
	'diff-files',
	'diff-index',
	'diff-tree',
	'for-each-ref',
	'grep',
	'help',
	'log',
	'ls-files',
	'ls-remote',
	'ls-tree',
	'merge-base',
	'name-rev',
	'range-diff',
	'rev-list',
	'rev-parse',
	'shortlog',
	'show',
	'show-branch',
	'show-ref',
	'status',
	'var',
	'verify-commit',
	'verify-tag',
	'version',
	'whatchanged',
]);

/**
 * The options whose value must not be read as a positional or as another option, for the subcommands
 * {@link gitOnlyReads} judges by their arguments: the short letters, then the long names. Options whose value is
 * optional (`--merged`, `--contains`) stay out, so a write option after them is still seen.
 */
const GIT_READ_VALUED: Readonly<Record<string, readonly [string, readonly string[]]>> = {
	branch: ['', ['format', 'sort']],
	tag: ['', ['format', 'sort']],
	config: ['f', ['file', 'blob', 'type', 'default']],
	clean: ['e', ['exclude']],
	apply: ['pC', ['directory', 'exclude', 'include', 'whitespace']],
};

/**
 * Whether a git subcommand with these arguments only reads. Subcommands outside {@link GIT_READ_ONLY} pass in their
 * listing forms alone (`branch --list`, `stash list`, `config --get`, `clean -n`, `apply --check`); a subcommand this
 * function does not know counts as a write. Options are read as git reads them ({@link readGitArgs}), so an
 * abbreviated write option (`--del`) counts.
 * @param sub The subcommand, lowercased.
 * @param args The words after it.
 * @returns True when the call changes nothing.
 */
function gitOnlyReads(sub: string, args: readonly Word[]): boolean {
	if (GIT_READ_ONLY.has(sub)) return true;
	const [shortValued, longValued] = GIT_READ_VALUED[sub] ?? ['', []];
	const read = readGitArgs(args, shortValued, longValued);
	const positional = [...read.positionals, ...read.pathspecs];
	const first = positional[0]?.value ?? '';
	const long = (...names: string[]): boolean => names.some((name) => hasLong(read.longs, name));
	const short = (letters: string): boolean => [...letters].some((letter) => read.shorts.has(letter));
	switch (sub) {
		case 'branch': {
			const writes =
				long('delete', 'move', 'copy', 'force', 'set-upstream-to', 'unset-upstream', 'edit-description', 'track', 'no-track', 'create-reflog') || short('dDmMcCfut');
			const lists = long('list', 'contains', 'no-contains', 'merged', 'no-merged', 'points-at') || short('l');
			return !writes && (positional.length === 0 || lists);
		}
		case 'tag': {
			const writes = long('delete', 'annotate', 'sign', 'force', 'message', 'file', 'local-user', 'edit') || short('dasfmFue');
			const lists = long('list', 'contains', 'no-contains', 'merged', 'no-merged', 'points-at', 'verify') || short('lvn');
			return !writes && (positional.length === 0 || lists);
		}
		case 'stash':
			return first === 'list' || first === 'show';
		case 'remote':
			return first === '' || first === 'show' || first === 'get-url';
		case 'config': {
			const writes = long('add', 'unset', 'unset-all', 'replace-all', 'rename-section', 'remove-section', 'edit') || short('e');
			const reads = long('get', 'get-all', 'get-regexp', 'get-urlmatch', 'list') || short('l') || first === 'get' || first === 'list';
			const sets = ['set', 'unset', 'rename-section', 'remove-section', 'edit'].includes(first) || (!reads && positional.length > 1);
			return !writes && !sets;
		}
		case 'worktree':
		case 'sparse-checkout':
			return first === 'list';
		case 'notes':
			return first === '' || first === 'list' || first === 'show';
		case 'submodule':
			return first === '' || first === 'status' || first === 'summary';
		case 'reflog':
			return !['expire', 'delete', 'drop'].includes(first);
		case 'symbolic-ref':
			return positional.length <= 1 && !long('delete') && !short('dm');
		case 'lfs':
			return ['ls-files', 'status', 'env', 'version'].includes(first);
		case 'clean':
			return long('dry-run') || short('n');
		case 'apply':
			return long('check', 'stat', 'numstat', 'summary') && !long('apply', 'index', 'cached');
		default:
			return false;
	}
}

/**
 * The git rules for one `git` invocation: the destructive forms always, and under the `read-only` policy every call
 * that is not a read. A call whose words `xargs` extends is a read only when its subcommand reads whatever follows it
 * (review of the Q7 A design, finding F4, 2026-11-24): `xargs git branch` can become `git branch -D x`.
 * @param command The command; its first word is `git`.
 * @param scope The guard scope.
 * @param depth How deep in alias bodies this is.
 * @returns The block, or null.
 */
function gitRule(command: SimpleCommand, scope: GuardScope, depth: number): Block | null {
	const destructive = destructiveGitRule(command, scope, depth);
	if (destructive !== null || scope.deps.gitPolicy !== 'read-only') return destructive;
	const call = readGitCall(command.words);
	if (call.sub === -1) return null;
	const sub = command.words[call.sub]?.value.toLowerCase() ?? '';
	const reads = gitOnlyReads(sub, command.words.slice(call.sub + 1)) && (command.appended !== true || GIT_READ_ONLY.has(sub));
	return reads ? null : gitBlock(`git ${sub} (only read-only git is allowed here)`, command);
}

/** The subcommands whose destructive forms {@link destructiveGitRule} judges by their arguments. */
const GIT_DESTRUCTIVE_FORMS: ReadonlySet<string> = new Set(['reset', 'clean', 'branch', 'checkout', 'restore']);

/**
 * The destructive git forms of one `git` invocation (design D3), its `-c alias.*` bodies included.
 * @param command The command; its first word is `git`.
 * @param scope The guard scope.
 * @param depth How deep in alias bodies this is.
 * @returns The block, or null.
 */
function destructiveGitRule(command: SimpleCommand, scope: GuardScope, depth: number): Block | null {
	const { words } = command;
	const call = readGitCall(words);
	let dir = scope.cwd;
	for (const each of call.dirs) dir = each.literal ? placeWord(each.value, dir, scope.platform) : null;
	for (const config of call.configs) {
		const alias = /^alias\.[^=]+=([\s\S]*)$/i.exec(config.value);
		if (alias === null || depth >= MAX_ALIAS_DEPTH) continue;
		const body = (alias[1] ?? '').trim();
		const block = checkShell(body.startsWith('!') ? body.slice(1) : `git ${body}`, { ...scope, cwd: dir }, depth + 1);
		if (block !== null) return block;
	}
	if (call.sub === -1) return null;
	const sub = words[call.sub]?.value.toLowerCase() ?? '';
	const args = words.slice(call.sub + 1);
	// The words xargs adds can make any of these forms destructive (`--hard`, `-f`, `-D`, a folder).
	if (command.appended === true && GIT_DESTRUCTIVE_FORMS.has(sub)) return gitBlock(`git ${sub} with words from xargs`, command);
	switch (sub) {
		case 'push':
			return args.some((word) => word.value === '-h' || word.value === '--help') ? null : gitBlock('git push', command);
		case 'reset': {
			const read = readGitArgs(args, '', ['pathspec-from-file']);
			return !read.help && hasLong(read.longs, 'hard') ? gitBlock('git reset --hard', command) : null;
		}
		case 'clean': {
			const read = readGitArgs(args, 'e', ['exclude']);
			if (read.help) return null;
			const force = read.shorts.has('f') || hasLong(read.longs, 'force');
			const interactive = read.shorts.has('i') || hasLong(read.longs, 'interactive');
			const dryRun = read.shorts.has('n') || hasLong(read.longs, 'dry-run');
			const unforced = call.configs.some((config) => /^clean\.requireforce=(?:false|no|off|0)$/i.test(config.value.trim()));
			return force || interactive || unforced || !dryRun ? gitBlock('git clean', command) : null;
		}
		case 'branch': {
			const read = readGitArgs(args, 'u', ['set-upstream-to', 'contains', 'no-contains', 'merged', 'no-merged', 'points-at', 'format', 'sort']);
			if (read.shorts.has('D')) return gitBlock('git branch -D', command);
			const remove = read.shorts.has('d') || hasLong(read.longs, 'delete');
			const force = read.shorts.has('f') || hasLong(read.longs, 'force');
			return remove && force ? gitBlock('git branch --delete --force', command) : null;
		}
		case 'checkout': {
			const read = readGitArgs(args, 'bB', ['orphan', 'conflict', 'pathspec-from-file']);
			if (read.help) return null;
			if (read.shorts.has('f') || hasLong(read.longs, 'force')) return gitBlock('git checkout --force', command);
			if (hasLong(read.longs, 'pathspec-from-file')) return gitBlock('git checkout --pathspec-from-file', command);
			const [first, ...later] = read.positionals;
			let rev = '';
			if (first !== undefined) {
				if (branchIsFolder(first, dir, scope)) return gitBlock('git checkout of a folder', command);
				if (first.literal) rev = first.value;
			}
			return anyFolder([...later, ...read.pathspecs], dir, rev, scope) ? gitBlock('git checkout of a folder', command) : null;
		}
		case 'restore': {
			const read = readGitArgs(args, 's', ['source', 'pathspec-from-file', 'conflict']);
			if (read.help) return null;
			if (hasLong(read.longs, 'pathspec-from-file')) return gitBlock('git restore --pathspec-from-file', command);
			const staged = read.shorts.has('S') || hasLong(read.longs, 'staged');
			const worktree = read.shorts.has('W') || hasLong(read.longs, 'worktree');
			if (staged && !worktree) return null;
			const source = read.values.get('s')?.[0] ?? read.values.get('source')?.[0];
			const rev = source?.literal === true ? source.value : '';
			return anyFolder([...read.positionals, ...read.pathspecs], dir, rev, scope) ? gitBlock('git restore of a folder', command) : null;
		}
		default:
			return null;
	}
}

// ─── gh and vercel (Q7 A) ────────────────────────────────────────────────────

/**
 * A service's command-line tool: agents may read with it, and only the owner changes anything (owner decision Q7 A,
 * 2026-11-24).
 */
interface ServiceCli {
	/** The options it takes before its command, and whether each takes the next word as its value. */
	leading: ReadonlyMap<string, boolean>;
	/** The commands that only read: each one's reading subcommands, or null when it reads whatever follows it. */
	reads: ReadonlyMap<string, ReadonlySet<string> | null>;
	/** The commands judged by the words after them. */
	judged?: ReadonlyMap<string, (args: readonly Word[]) => boolean>;
	/** The tool's own commands, after which `--help` only prints help. */
	helps: ReadonlySet<string>;
	/** A call without a command only prints help (gh); vercel deploys the folder instead. */
	bareReads: boolean;
	/** The options that make a read act without asking (vercel's `--yes`), so that it counts as a write. */
	acts?: RegExp;
	/** On Windows the tool runs through a cmd shim (`vercel.cmd` from npm or pnpm), whose command line cmd reads again. */
	shim: boolean;
}

/** `gh api` options that take a value (gh 2.96.0 `gh api --help`, read 2026-11-24): the short letters, then the long names. */
const GH_API_VALUED: readonly [string, readonly string[]] = ['XfFHpqt', ['method', 'raw-field', 'field', 'header', 'preview', 'jq', 'template', 'hostname', 'input', 'cache']];

/**
 * gh's placeholders, which it fills from the current repository (gh `api --help`; from memory, unverified). A brace
 * group is not literal in the PowerShell reading, and PowerShell 7 hands a native program `-encodedCommand <base64>
 * -inputFormat xml -outputFormat text` for it (verified 2026-11-24), which gh refuses; Bash keeps it as text.
 */
const GH_PLACEHOLDER = /\{(?:owner|repo|branch)\}/g;

/** A `%NAME%` reference: cmd expands it, also in the arguments of a cmd shim such as `vercel.cmd`, which cmd reads again. */
const CMD_PERCENT = /%[^%]+%/;

/** A `!NAME!` reference: cmd expands it when delayed expansion is on (`cmd /v:on`). */
const CMD_BANG = /![^!]+!/;

/**
 * Whether Bash can expand a word into an option: a glob that can match a file named like one (`[-]X`, `?X`, `*`,
 * `[[:punct:]]X`), or a brace list with one among its items (`{-X,PUT}`, `{x,-XPUT}`, `{-1..2}`). A bracket expression
 * matches a dash when it is negated, holds a dash or a range, or holds a class, an equivalence class or a collating
 * symbol (`[:punct:]`, `[=-=]`, `[.-.]`). The `quoted` flag cannot rule either out: Bash expands `""{-X,PUT}` to
 * `-X PUT` (verified, Git Bash, 2026-11-24). Reviews of the Q7 A design, F2 and F5, and of its build, S2.
 * @param value The word's value.
 * @returns True when the word may become an option.
 */
function mayBecomeOption(value: string): boolean {
	if (/^[*?]/.test(value)) return true;
	if (value.startsWith('[')) {
		const end = value.indexOf(']', 2);
		return /^[!^]|-|\[[:.=]/.test(value.slice(1, end === -1 ? undefined : end));
	}
	return value.startsWith('{') && /[{,]-|\.\.-/.test(value);
}

/**
 * Whether a `gh api` word can change into other words, an option among them, once the guard has read the line: a word
 * Bash can expand into an option, and every word that is not literal (a variable, a splat, a substitution, a group, a
 * `%NAME%` that cmd or PowerShell's `--%` expands), except a plain endpoint whose only such part is a gh placeholder
 * (review of the Q7 A build, B2, 2026-11-24).
 * @param word The word.
 * @returns True when it can.
 */
function ghApiExpands(word: Word): boolean {
	if (mayBecomeOption(word.value)) return true;
	if (word.literal) return false;
	const plain = word.value.replace(GH_PLACEHOLDER, '');
	return plain === word.value || !/^[\w./?=:+-]*$/.test(plain);
}

/**
 * Whether a word before a service tool's command can turn into other words, which would move the command: a word that
 * expands, a glob or a brace list (`-R {o/r,merge} view` runs `pr merge`).
 * @param word The word.
 * @returns True when it may.
 */
function mayExpand(word: Word): boolean {
	return !word.literal || /[*?[]|\{[^{}]*(?:,|\.\.)/.test(word.value);
}

/**
 * Whether a `gh api` call only reads: one endpoint, no `--input`, no `-F` value read from a file (`@file`, `@-`), no
 * header that overrides the method, and then a GraphQL query that holds no mutation, or else a GET or HEAD, given with
 * `-X` or `--method` or by default, which a field turns into a POST. Options are read as pflag reads them (`-F=v` is
 * `v`). A word that can change into other words counts as a write (reviews of the Q7 A design, F1, F2 and F5, and of
 * its build, B1 and B2, 2026-11-24).
 * @param args The words after `api`.
 * @returns True when the call changes nothing and sends no file.
 */
function ghApiOnlyReads(args: readonly Word[]): boolean {
	if (args.some(ghApiExpands)) return false;
	const read = readGitArgs(args, ...GH_API_VALUED, true);
	const given = (...keys: string[]): Word[] => keys.flatMap((key) => read.values.get(key) ?? []);
	const [endpoint, ...more] = read.positionals;
	if (endpoint === undefined || more.length > 0 || read.pathspecs.length > 0 || read.values.has('input')) return false;
	if (!/^[A-Za-z0-9/]/.test(endpoint.value)) return false;
	if (given('F', 'field').some((field) => field.value.slice(field.value.indexOf('=') + 1).startsWith('@'))) return false;
	if (given('H', 'header').some((header) => /^[^:]*method/i.test(header.value))) return false;
	const fields = given('f', 'F', 'raw-field', 'field');
	if (/(?:^|\/)graphql$/i.test(endpoint.value.replace(/[?#][\s\S]*$/, '').replace(/\/+$/, ''))) {
		const queries = fields.filter((field) => field.value.startsWith('query='));
		return queries.length > 0 && queries.every((field) => !field.value.startsWith('query=@') && !/\bmutation\b/i.test(field.value));
	}
	const methods = given('X', 'method');
	if (methods.length > 0) return methods.every((method) => /^(?:GET|HEAD)$/i.test(method.value));
	return fields.length === 0;
}

/**
 * gh: the command groups' `-R`/`--repo` may come before the subcommand. The reads are the owner's list, with `ls` for
 * each `list`, and `help` and `version`. `--help` is trusted after gh's own commands (gh 2.96.0 `gh help reference`,
 * read 2026-11-24), which an alias cannot shadow; not after `copilot`, which runs a downloaded program, nor after
 * `extension`, whose `exec` runs an installed extension with the words after its name (review of the Q7 A build, S1).
 */
const GH: ServiceCli = {
	leading: new Map([
		['-R', true],
		['--repo', true],
	]),
	reads: new Map<string, ReadonlySet<string> | null>([
		['pr', new Set(['view', 'list', 'ls', 'diff', 'checks', 'status'])],
		['issue', new Set(['view', 'list', 'ls'])],
		['run', new Set(['view', 'list', 'ls', 'watch'])],
		['repo', new Set(['view'])],
		['release', new Set(['view', 'list', 'ls'])],
		['help', null],
		['version', null],
	]),
	judged: new Map([['api', ghApiOnlyReads]]),
	helps: new Set([
		'agent-task',
		'alias',
		'api',
		'attestation',
		'auth',
		'browse',
		'cache',
		'codespace',
		'completion',
		'config',
		'discussion',
		'gist',
		'gpg-key',
		'help',
		'issue',
		'label',
		'licenses',
		'org',
		'pr',
		'preview',
		'project',
		'release',
		'repo',
		'ruleset',
		'run',
		'search',
		'secret',
		'skill',
		'ssh-key',
		'status',
		'variable',
		'version',
		'workflow',
	]),
	bareReads: true,
	shim: false,
};

/**
 * vercel: its global options (vercel `--help`, unverified version) may come before the command, and a first word that
 * is no command is a folder to deploy. The reads are the owner's list, with `list` for `ls`, and `help`. A read with
 * `--yes` (or `-y`, `--confirm`, `-c`) may link the folder or create a project, so it counts as a write (review of
 * the Q7 A design, F9; unverified, as no vercel CLI runs here). `--help` is trusted after its commands (unverified list).
 */
const VERCEL: ServiceCli = {
	leading: new Map([
		['--cwd', true],
		['-A', true],
		['--local-config', true],
		['-Q', true],
		['--global-config', true],
		['-S', true],
		['--scope', true],
		['-t', true],
		['--token', true],
		['-T', true],
		['--team', true],
		['-d', false],
		['--debug', false],
		['--no-color', false],
	]),
	reads: new Map<string, ReadonlySet<string> | null>([
		['ls', null],
		['list', null],
		['inspect', null],
		['logs', null],
		['whoami', null],
		['help', null],
		['env', new Set(['ls', 'list'])],
	]),
	helps: new Set([
		'alias',
		'bisect',
		'build',
		'certs',
		'deploy',
		'dev',
		'dns',
		'domains',
		'env',
		'git',
		'help',
		'init',
		'inspect',
		'integration',
		'link',
		'list',
		'login',
		'logout',
		'logs',
		'ls',
		'project',
		'promote',
		'pull',
		'redeploy',
		'remove',
		'rm',
		'rollback',
		'switch',
		'teams',
		'telemetry',
		'whoami',
	]),
	bareReads: false,
	acts: /^--(?:yes|confirm)(?:=|$)|^-[A-Za-z]*[yc]/,
	shim: true,
};

/** The service tools by command name; `vc` is vercel's second name. */
const SERVICE_CLIS: ReadonlyMap<string, ServiceCli> = new Map([
	['gh', GH],
	['vercel', VERCEL],
	['vc', VERCEL],
]);

/** The options that make a service tool print its help or version and stop. */
const SERVICE_META: ReadonlySet<string> = new Set(['--help', '--version']);

/** A service tool's command path, as {@link servicePath} reads it. */
interface ServicePath {
	/** The command and, for a command with reading subcommands, its subcommand. */
	path: string[];
	/** The index of the first word after the path. */
	next: number;
	/** `--help` or `--version` among the options before the path's end. */
	meta: Set<string>;
}

/**
 * Read a service tool's command path: the words after its leading options, up to the command and, for a command with
 * reading subcommands, its subcommand.
 * @param cli The tool.
 * @param args The words after the tool's name.
 * @returns The path, or null when a word before its end cannot be read: an option the tool does not take there, or a
 *   word that expands or can turn into other words.
 */
function servicePath(cli: ServiceCli, args: readonly Word[]): ServicePath | null {
	const path: string[] = [];
	const meta = new Set<string>();
	let index = 0;
	while (index < args.length && path.length < 2) {
		const word = args[index] as Word;
		if (mayExpand(word)) return null;
		index++;
		const { value } = word;
		if (value.startsWith('-') && value !== '-') {
			if (SERVICE_META.has(value)) {
				meta.add(value);
				continue;
			}
			const equals = value.indexOf('=');
			const valued = cli.leading.get(equals === -1 ? value : value.slice(0, equals));
			if (valued === undefined) return null;
			if (valued && equals === -1) {
				const given = args[index];
				if (given === undefined || mayExpand(given)) return null;
				index++;
			}
			continue;
		}
		path.push(value);
		if (!(cli.reads.get(path[0] ?? '') instanceof Set)) break;
	}
	return { path, next: index, meta };
}

/**
 * The `--help` and `--version` words after a command path: each counts unless a `--` came before it, or the word
 * before it is an option or can become one, whose value it could be (`gh pr merge 12 $X --help` with `X=--body`;
 * review of the Q7 A build, 2026-11-24).
 * @param args The words after the tool's name.
 * @param from The index of the first word after the path.
 * @returns The meta options found.
 */
function metaAfter(args: readonly Word[], from: number): Set<string> {
	const found = new Set<string>();
	for (let index = from; index < args.length; index++) {
		const word = args[index] as Word;
		if (word.value === '--') break;
		const before = args[index - 1];
		const valueOf = before !== undefined && (before.value.startsWith('-') || !before.literal || mayBecomeOption(before.value));
		if (word.literal && SERVICE_META.has(word.value) && !valueOf) found.add(word.value);
	}
	return found;
}

/**
 * Whether a service tool's call only reads. `--help` counts after the tool's own commands and `--version` only with no
 * command (review of the Q7 A design, F3, 2026-11-24). Words that `xargs` adds can carry any option, so then only a
 * path that reads whatever follows it, and needs no judging of its words, still reads (F4).
 * @param cli The tool.
 * @param read The command path.
 * @param args The words after the tool's name.
 * @param appended Whether `xargs` adds words to the call.
 * @returns True when the call changes nothing.
 */
function serviceReads(cli: ServiceCli, read: ServicePath, args: readonly Word[], appended: boolean): boolean {
	const [command, sub] = read.path;
	const rest = args.slice(read.next);
	if (!appended) {
		const meta = new Set([...read.meta, ...metaAfter(args, read.next)]);
		if (meta.has('--version') && command === undefined) return true;
		if (meta.has('--help') && (command === undefined || cli.helps.has(command))) return true;
	}
	if (command === undefined) return cli.bareReads && !appended;
	const judge = cli.judged?.get(command);
	if (judge !== undefined) return !appended && judge(rest);
	const subs = cli.reads.get(command);
	if (subs !== null && (sub === undefined || subs?.has(sub) !== true)) return false;
	const { acts } = cli;
	return acts === undefined || (!appended && !rest.some((word) => !word.literal || mayBecomeOption(word.value) || acts.test(word.value)));
}

/**
 * The rule for gh and vercel (owner decision Q7 A, 2026-11-24): a call runs when its command path reads, or when it
 * only asks for help or the version; any other call, and one whose path cannot be read, is the owner's.
 * @param command The command.
 * @param platform The platform whose path rules name the command.
 * @returns The block, or null.
 */
function serviceRule(command: SimpleCommand, platform: NodeJS.Platform): Block | null {
	const [head, ...words] = command.words;
	if (head === undefined) return null;
	const name = commandName(head.value, platform);
	const cli = SERVICE_CLIS.get(name);
	if (cli === undefined) return null;
	// A word that cmd expands after the guard has read the line is not literal: a `!NAME!` under cmd, which the cmd
	// reading keeps as text, and a `%NAME%` or `!NAME!` given to a cmd shim (review of the Q7 A build, B2, 2026-11-24).
	const later = (value: string): boolean =>
		(command.dialect === 'cmd' && CMD_BANG.test(value)) || (cli.shim && platform === 'win32' && (CMD_PERCENT.test(value) || CMD_BANG.test(value)));
	const args = words.map((word) => (word.literal && later(word.value) ? { ...word, literal: false } : word));
	const read = servicePath(cli, args);
	if (read !== null && serviceReads(cli, read, args, command.appended === true)) return null;
	return { kind: 'service', rule: `${[name, ...(read?.path ?? [])].join(' ')} (only reads are allowed here)`, match: shown(command.words) };
}

// ─── OpenSpec (D7) ───────────────────────────────────────────────────────────

/** `openspec update` and `init` options that take a value (verified, `openspec init --help` and `update --help`, 1.16.1). */
const OPENSPEC_VALUED = new Set(['--tools', '--language', '--profile']);

/** The value that turns the owner's override on, in the guard's own environment. */
const OVERRIDE_VALUE = 'openspec';

/** The OpenSpec subcommands that rewrite a folder: blocked when aimed inside this checkout and outside its tmp/. */
const OPENSPEC_REWRITES: ReadonlySet<string> = new Set(['update', 'init']);

/**
 * The OpenSpec subcommands blocked wherever they run, with the reason each gives (the owner's decision of
 * 2026-11-14): neither acts on a folder, so the place it is aimed at changes nothing.
 */
const OPENSPEC_ANYWHERE: ReadonlyMap<string, string> = new Map([
	['feedback', 'its text leaves this machine for the OpenSpec maintainers (AGENTS.md, Ask first 4).'],
	['install', 'it downloads and installs a binary that the lockfile does not pin (AGENTS.md, Always 2).'],
]);

/**
 * The owner's override for an OpenSpec block: when it is set in the guard's own environment, the use is logged once
 * per guard run and the command passes.
 * @param use The command as the log line names it.
 * @param logRoot The checkout whose `tmp/agent-state/` holds the log, or null for no log line.
 * @param scope The guard scope.
 * @returns True when the override lets the command through.
 */
function openspecOverride(use: string, logRoot: string | null, scope: GuardScope): boolean {
	if (scope.env.RESURSE_GUARD_ALLOW !== OVERRIDE_VALUE) return false;
	if (logRoot !== null && scope.overridesLogged?.has(use) !== true) {
		scope.overridesLogged?.add(use);
		scope.deps.log(
			agentStateFile(logRoot, scope.platform, 'guard-overrides.log'),
			clip(asciiLine(`${localIso(scope.now())} ${scope.host} override allowed ${use}`), MAX_LOG_LINE_CHARS)
		);
	}
	return true;
}

/**
 * The arguments of an OpenSpec invocation: after `openspec` (any launcher, after D2's unwrapping), or after a
 * `node <path>/openspec.js` or `node <path>/bin/openspec` script.
 * @param command The command.
 * @param platform The platform whose path rules name the command.
 * @returns The arguments, or null when the command is not OpenSpec.
 */
function openspecArgs(command: SimpleCommand, platform: NodeJS.Platform): Word[] | null {
	const [head, ...rest] = command.words;
	if (head === undefined) return null;
	const name = commandName(head.value, platform);
	if (name === 'openspec') return rest;
	if (name !== 'node' && name !== 'nodejs') return null;
	let index = 0;
	while (index < rest.length && (rest[index]?.value ?? '').startsWith('-')) index += NODE_VALUED.has(rest[index]?.value ?? '') ? 2 : 1;
	const script = rest[index];
	if (script === undefined) return null;
	const base = (script.value.split(/[\\/]/).at(-1) ?? '').toLowerCase();
	return /^openspec(?:\.[cm]?js)?$/.test(base) ? rest.slice(index + 1) : null;
}

/**
 * The OpenSpec rule for one command (design D7): `update` and `init` are blocked when their target is inside the
 * checkout and outside its `tmp/`, or cannot be placed at all; `feedback` and `install` are blocked wherever they
 * run. The owner's override in the guard's own environment lets all four through.
 * @param command The command.
 * @param scope The guard scope.
 * @returns The block, or null.
 */
function openspecRule(command: SimpleCommand, scope: GuardScope): Block | null {
	const args = openspecArgs(command, scope.platform);
	if (args === null) return null;
	const subIndex = args.findIndex((word) => !word.value.startsWith('-'));
	const sub = args[subIndex]?.value.toLowerCase();
	if (sub === undefined) return null;
	const anywhere = OPENSPEC_ANYWHERE.get(sub);
	if (anywhere === undefined && !OPENSPEC_REWRITES.has(sub)) return null;
	if (args.some((word) => word.value === '-h' || word.value === '--help')) return null;
	if (anywhere !== undefined) {
		const logRoot = hookRoot(scope.cwd, scope.env, scope.platform, scope.deps.exists) ?? scope.root;
		if (openspecOverride(`openspec ${sub}`, logRoot, scope)) return null;
		return { kind: 'openspec', rule: `openspec ${sub}`, match: shown(command.words), why: anywhere };
	}
	const rest = args.slice(subIndex + 1);
	let target: Word | undefined;
	for (let index = 0; index < rest.length; index++) {
		const value = rest[index]?.value ?? '';
		if (value === '--') {
			target = rest[index + 1];
			break;
		}
		if (value.startsWith('-')) {
			if (OPENSPEC_VALUED.has(value)) index++;
			continue;
		}
		target = rest[index];
		break;
	}
	const { platform } = scope;
	// A Git Bash drive path (`/g/x`) names its own drive, as Git Bash would pass it (`placeWord`).
	const targetPath = target === undefined ? scope.cwd : target.literal ? placeWord(target.value, scope.cwd, platform) : null;
	const checkout = hookRoot(scope.cwd, scope.env, platform, scope.deps.exists) ?? hookRoot(targetPath, scope.env, platform, scope.deps.exists);
	// A target the guard cannot place (no cwd to resolve it from) is blocked, as `git restore .` is; a placed one is
	// blocked only inside a checkout and outside its tmp/.
	if (target?.literal !== false && targetPath !== null) {
		if (checkout === null) return null;
		if (!isInside(targetPath, checkout, platform) || isInside(targetPath, scratchPath(checkout, platform), platform)) return null;
	}
	if (openspecOverride(`openspec ${sub} ${targetPath ?? '(unplaced target)'}`, checkout ?? scope.root, scope)) return null;
	return { kind: 'openspec', rule: `openspec ${sub}`, match: shown(command.words) };
}

// ─── Suspicion (D4) ──────────────────────────────────────────────────────────

/** A `git` word in raw text. */
const GIT_WORD = /\bgit(?:\.exe)?\b/i;

/**
 * How many characters the raw-text check reads, in all, after the gh or vercel words of one text. Past it the next
 * word counts as a write, so that a long text of reads cannot hold the guard past its hook timeout (5 seconds in
 * `.claude/settings.json`), after which the call would run unchecked.
 */
const RAW_READ_BUDGET = 65_536;

/** What is left of {@link RAW_READ_BUDGET} for one text. */
interface RawBudget {
	left: number;
}

/**
 * Read the raw text of a command's remaining words, for the raw-text check: up to the first `;`, `|`, `&` or line
 * break that no quote or escape covers. Quotes count from the start of `text`, so a separator inside a quoted query
 * string or jq filter does not end the command, and a quote that never closes runs to the end; a backslash (Bash) or a
 * caret (cmd) escapes the character after it (review of the Q7 A build, H1, 2026-11-24).
 * @param text The text after a command's first words.
 * @param budget The characters left to read; each one read is taken from it.
 * @returns The words with their quotes and escapes removed, or null when one of them can change into other words (a
 *   `$` or a backtick anywhere, a `%NAME%` or `!NAME!` that cmd expands, an unquoted `(`, or an unquoted glob, brace
 *   list or splat at the start of a word) or the budget runs out.
 */
function rawWords(text: string, budget: RawBudget): string | null {
	let plain = '';
	let quote = '';
	let wordStart = true;
	let end = text.length;
	for (let index = 0; index < text.length; index++) {
		if (--budget.left < 0) return null;
		const c = text.charAt(index);
		if (quote !== '') {
			if (c === quote) quote = '';
			else {
				plain += c === '\\' && quote === '"' ? text.charAt(++index) : c;
				wordStart = false;
			}
		} else if (c === "'" || c === '"') quote = c;
		else if (c === '\\' || c === '^') {
			plain += text.charAt(++index);
			wordStart = false;
		} else if (/[\n;|&]/.test(c)) {
			end = index;
			break;
		} else if (c === '(' || (wordStart && /[[?*{@]/.test(c))) return null;
		else {
			plain += c;
			wordStart = /\s/.test(c);
		}
	}
	return /[$`]|%[A-Za-z_][^%\s]*%|![A-Za-z_][^!\s]*!/.test(text.slice(0, end)) ? null : plain;
}

/**
 * A service tool's listed command paths that read, as raw text after its name, built from the same table the parsed
 * rule reads, so the two judgements cannot drift apart.
 * @param cli The tool.
 * @returns The pattern; it also matches the separating spaces and quotes before the path.
 */
function rawReadPaths(cli: ServiceCli): RegExp {
	const paths = [...cli.reads].map(([command, subcommands]) => (subcommands === null ? command : `${command}\\s+(?:${[...subcommands].join('|')})`));
	return new RegExp(`^[\\s'"]+(?:${paths.join('|')})(?![\\w-])`);
}

/** gh's listed command paths that read, in raw text after a `gh` word. */
const GH_RAW_READ_PATHS = rawReadPaths(GH);

/** vercel's listed command paths that read, in raw text after a `vercel` word. */
const VERCEL_RAW_READ_PATHS = rawReadPaths(VERCEL);

/** A lookahead that refuses a match followed only by `--help` or `--version`, which print and stop. */
const RAW_META_ONLY = `(?![\\s'"]+(?:${[...SERVICE_META].join('|')})\\s*(?:$|[\\n;|&]))`;

/**
 * Whether the raw text after a `gh` word is one of its reads: a listed command path, or a `gh api` call whose words
 * hold no method, field, `--input`, header that names a method, GraphQL, or word that can change into other words, so
 * that a PowerShell assignment such as `$x = gh api user` runs (reviews of the Q7 A design, F8, and of its build, H1,
 * 2026-11-24).
 * @param rest The text after the `gh` word.
 * @param budget The characters left to read.
 * @returns True for a read.
 */
function rawGhReads(rest: string, budget: RawBudget): boolean {
	if (GH_RAW_READ_PATHS.test(rest)) return true;
	const api = /^[\s'"]+api(?=\s)/.exec(rest);
	const words = api === null ? null : rawWords(rest.slice(api[0].length), budget);
	return words !== null && !/(?:^|\s)-[A-Za-z]*[XfF]|--(?:field|raw-field|input)|method|graphql/i.test(words);
}

/**
 * Whether the raw text after a `vercel` word is one of its reads, with no `--yes` among its words (review of the Q7 A
 * design, F9) and no word that can change into other words (review of its build, S2 and H1, 2026-11-24).
 * @param rest The text after the `vercel` word.
 * @param budget The characters left to read.
 * @returns True for a read.
 */
function rawVercelReads(rest: string, budget: RawBudget): boolean {
	const read = VERCEL_RAW_READ_PATHS.exec(rest);
	const words = read === null ? null : rawWords(rest.slice(read[0].length), budget);
	return words !== null && !/(?:^|\s)(?:--(?:yes|confirm)\b|-[A-Za-z]*[yc])/.test(words);
}

/**
 * The raw-text shapes that look dangerous, checked only on text that could not be read safely; `git` shapes are looked
 * for after a `git` word, and a `gh` or `vercel` word matches unless the text after it shows one of its reads.
 */
const SUSPICIOUS: readonly { rule: string; kind: 'git' | 'openspec' | 'service'; pattern: RegExp; reads?: (rest: string, budget: RawBudget) => boolean }[] = [
	{ rule: 'git push', kind: 'git', pattern: /\bpush\b/i },
	{ rule: 'git reset --hard', kind: 'git', pattern: /\breset\b[\s\S]*?--hard\b/i },
	{ rule: 'git clean', kind: 'git', pattern: /\bclean\b/i },
	{
		rule: 'git branch -D',
		kind: 'git',
		pattern: /\bbranch\b[\s\S]*?(?:\s-[A-Za-z]*D|\s--delete\b[\s\S]*--force|\s--force\b[\s\S]*--delete|\s-[A-Za-z]*(?:d[A-Za-z]*f|f[A-Za-z]*d))/,
	},
	{
		rule: 'git checkout or restore of a folder',
		kind: 'git',
		pattern:
			/\b(?:checkout|restore)\b[^\n;|&]*?(?:\s(?:\.{1,2}[\\/]?|:[/(!^]\S*)(?=$|[\s"'`;|&)])|\s-[A-Za-z]*f\b|\s--force\b|--pathspec-from-file|[*?]|[\\/](?=$|[\s"'`;|&)]))/i,
	},
	{ rule: 'openspec update, init, feedback or install', kind: 'openspec', pattern: /\bopenspec\b[\s\S]*?\b(?:update|init|feedback|install)\b/i },
	{ rule: 'gh write', kind: 'service', pattern: new RegExp(String.raw`(?<![\w.@$-])gh(?:\.exe)?\.*(?![\w./\\-])${RAW_META_ONLY}`, 'i'), reads: rawGhReads },
	{
		rule: 'vercel write',
		kind: 'service',
		pattern: new RegExp(String.raw`(?<![\w.@$-])(?<!@[\w.-]*\/)(?:vercel|vc)(?:\.(?:cmd|exe|ps1))?\.*(?![\w./\\-])${RAW_META_ONLY}`, 'i'),
		reads: rawVercelReads,
	},
];

/** The same shapes under the `read-only` git policy, which also looks for the write subcommands. */
const SUSPICIOUS_READ_ONLY: typeof SUSPICIOUS = [
	...SUSPICIOUS,
	{
		rule: 'git write',
		kind: 'git',
		pattern: /\b(?:add|am|apply|cherry-pick|clone|commit|fetch|gc|init|merge|mv|pull|rebase|reset|restore|revert|rm|stash|switch|checkout|update-index|update-ref|worktree)\b/i,
	},
];

/**
 * The first match of a raw-text shape, skipping each one that the text after it shows to be a read.
 * @param pattern The shape.
 * @param text The text.
 * @param reads Whether the text after a match is a read, for a shape that has reads; all of them share one budget.
 * @returns The match, or null.
 */
function firstMatch(pattern: RegExp, text: string, reads?: (rest: string, budget: RawBudget) => boolean): RegExpExecArray | null {
	if (reads === undefined) return pattern.exec(text);
	const budget: RawBudget = { left: RAW_READ_BUDGET };
	for (const match of text.matchAll(new RegExp(pattern.source, `${pattern.flags}g`))) {
		if (!reads(text.slice(match.index + match[0].length), budget)) return match;
	}
	return null;
}

/**
 * An env file name in raw text, also behind the `@` with which curl and gh read a file. It may end at a `:` (an NTFS
 * stream, `.env::$DATA`), a `?` or a `#` (a file URL's query or fragment) too (owner decision Q4 A, 2026-11-24).
 */
const ENV_MENTION = /(?:^|[\s"'`=:/\\<>|;&(),{}[\]@])(\.(?:env|dev\.vars)(?:\.[\w.-]*)?)(?=$|[\s"'`:?#/\\<>|;&(),{}[\]*])/gi;

/**
 * The raw-text suspicion check (design D4), for text that no reading completes or that holds a dynamic command:
 * a `git` word followed later by a blocked subcommand, `openspec` with `update`, `init`, `feedback` or `install`
 * (unless the owner's override is set), a `gh` or `vercel` word that none of its reads follows, or a denied env name
 * outside Node's `--env-file`.
 * @param text The command text.
 * @param env The guard's own environment.
 * @param orderFree Look for the subcommand anywhere, not only after the `git` word: for a git call whose subcommand
 *   is a variable set earlier in the text (`sub=push; git $sub`), and after a parser error.
 * @param gitPolicy The git policy; `read-only` also looks for any write subcommand.
 * @returns The block, or null.
 */
export function suspicion(text: string, env: Env, orderFree = false, gitPolicy: GitPolicy = 'destructive-only'): Block | null {
	const gitAt = text.search(GIT_WORD);
	for (const { rule, kind, pattern, reads } of gitPolicy === 'read-only' ? SUSPICIOUS_READ_ONLY : SUSPICIOUS) {
		const git = kind === 'git';
		if (git && gitAt === -1) continue;
		if (kind === 'openspec' && env.RESURSE_GUARD_ALLOW === OVERRIDE_VALUE) continue;
		const from = git && !orderFree ? gitAt : 0;
		const match = firstMatch(pattern, text.slice(from), reads);
		if (match === null) continue;
		const shownFrom = git && !orderFree ? 0 : match.index;
		return { kind: 'suspicion', suspected: kind, rule, match: clip(asciiLine(text.slice(from + shownFrom, from + match.index + match[0].length)), MAX_MATCH_CHARS) };
	}
	// The text is decoded and each name tidied as a path is (owner decision Q4 A, 2026-11-24): `%2Eenv` is `.env`, and
	// `.env.example.` is `.env.example`.
	const stripped = decodeAscii(text.replace(/--env-file(?:-if-exists)?(?:=|\s+)\S+/gi, ' '));
	for (const match of stripped.matchAll(ENV_MENTION)) {
		const name = match[1] ?? '';
		if (isDeniedEnvName(tidyName(name))) return { kind: 'suspicion', suspected: 'env', rule: 'env file', match: clip(asciiLine(name), MAX_MATCH_CHARS) };
	}
	return null;
}

// ─── The lock gate (D17) ─────────────────────────────────────────────────────

/** pnpm commands that change `node_modules` or the lockfile, with their aliases (verified, `pnpm help -a`, 10.34.6). */
const PNPM_LOCKED = new Set([
	'install',
	'i',
	'install-test',
	'it',
	'add',
	'remove',
	'rm',
	'uninstall',
	'un',
	'uni',
	'update',
	'up',
	'upgrade',
	'dedupe',
	'rebuild',
	'rb',
	'prune',
	'link',
	'ln',
	'unlink',
	'dislink',
	'import',
	'fetch',
]);

/** `astro` options that take a value. */
const ASTRO_VALUED = new Set(['--root', '--config', '--mode', '--site', '--base', '--outDir', '--host', '--port']);

/** How a fixer's command line turns fixing on and which of its words are files (verified, each tool's `--help`). */
interface Fixer {
	/** Whether a word turns fixing on. */
	fixes: (value: string) => boolean;
	/** Options that take the next word as their value. */
	valued: ReadonlySet<string>;
	/** Options that take every word up to the next option (markdownlint `--enable MD013 MD041`). */
	variadic?: ReadonlySet<string>;
	/** Values that a bare fix option may take as its next word (stylelint `--fix strict`). */
	fixModes?: ReadonlySet<string>;
}

/** The fixers whose repo-wide runs the gate refuses. */
const FIXERS = new Map<string, Fixer>([
	[
		'prettier',
		{
			fixes: (value) => value === '--write' || value === '-w',
			valued: new Set([
				'--arrow-parens',
				'--embedded-language-formatting',
				'--end-of-line',
				'--experimental-operator-position',
				'--html-whitespace-sensitivity',
				'--object-wrap',
				'--parser',
				'--print-width',
				'--prose-wrap',
				'--quote-props',
				'--tab-width',
				'--trailing-comma',
				'--config',
				'--config-precedence',
				'--find-config-path',
				'--ignore-path',
				'--plugin',
				'--cursor-offset',
				'--range-end',
				'--range-start',
				'--cache-location',
				'--cache-strategy',
				'--file-info',
				'--log-level',
				'--stdin-filepath',
			]),
		},
	],
	[
		'eslint',
		{
			fixes: (value) => value === '--fix',
			valued: new Set([
				'-c',
				'--config',
				'--ext',
				'--global',
				'--parser',
				'--plugin',
				'--rule',
				'--fix-type',
				'--ignore-pattern',
				'--stdin-filename',
				'--max-warnings',
				'-o',
				'--output-file',
				'-f',
				'--format',
				'--report-unused-disable-directives-severity',
				'--report-unused-inline-configs',
				'--cache-file',
				'--cache-location',
				'--cache-strategy',
				'--suppress-rule',
				'--suppressions-location',
				'--print-config',
				'--flag',
				'--concurrency',
			]),
		},
	],
	[
		'stylelint',
		{
			fixes: (value) => value === '--fix' || value.startsWith('--fix='),
			valued: new Set([
				'-c',
				'--config',
				'--config-basedir',
				'-i',
				'--ignore-path',
				'--ip',
				'--ignore-pattern',
				'--custom-syntax',
				'--stdin-filename',
				'--cache-location',
				'--cache-strategy',
				'-f',
				'--formatter',
				'--custom-formatter',
				'--mw',
				'--max-warnings',
				'-o',
				'--output-file',
				'--suppress-location',
				'--go',
				'--globby-options',
			]),
			fixModes: new Set(['strict', 'lax']),
		},
	],
	[
		'markdownlint',
		{
			fixes: (value) => value === '--fix' || value === '-f',
			valued: new Set(['-c', '--config', '--configPointer', '-i', '--ignore', '-o', '--output', '-p', '--ignore-path', '-r', '--rules']),
			variadic: new Set(['--enable', '--disable']),
		},
	],
]);

/** A command the gate refuses while another process holds the lock: its rule, and the checkout whose lock counts. */
interface Gated {
	rule: string;
	/** The checkout root, or null when the command runs outside any checkout. */
	root: string | null;
}

/**
 * The positional words of a command's arguments, skipping options and the values of valued ones.
 * @param args The words after the command name.
 * @param valued The options that take the next word as their value.
 * @returns The positionals.
 */
function positionals(args: readonly Word[], valued: ReadonlySet<string>): Word[] {
	const found: Word[] = [];
	for (let index = 0; index < args.length; index++) {
		const word = args[index] as Word;
		if (word.value === '--') return [...found, ...args.slice(index + 1)];
		if (word.value.startsWith('-') && word.value !== '-') {
			if (valued.has(word.value)) index++;
			continue;
		}
		found.push(word);
	}
	return found;
}

/**
 * Whether a fixer's run is repo-wide: it fixes, and it names no path, `.`, a folder, a glob or a word that expands.
 * @param fixer How the fixer reads its arguments.
 * @param args The words after the fixer's name.
 * @param scope The guard scope, for the folder check.
 * @returns True for a repo-wide fix.
 */
function repoWideFix(fixer: Fixer, args: readonly Word[], scope: GuardScope): boolean {
	let fixes = false;
	const targets: Word[] = [];
	for (let index = 0; index < args.length; index++) {
		const word = args[index] as Word;
		const { value } = word;
		if (value === '--') {
			targets.push(...args.slice(index + 1));
			break;
		}
		if (!value.startsWith('-') || value === '-') {
			targets.push(word);
			continue;
		}
		if (fixer.fixes(value)) {
			fixes = true;
			if (fixer.fixModes?.has(args[index + 1]?.value ?? '') === true) index++;
		} else if (fixer.valued.has(value)) index++;
		else if (fixer.variadic?.has(value) === true) {
			while (index + 1 < args.length && !(args[index + 1]?.value ?? '-').startsWith('-')) index++;
		}
	}
	if (!fixes) return false;
	if (targets.length === 0) return true;
	const path = pathFor(scope.platform);
	return targets.some(({ value, literal }) => {
		if (!literal || /[*?[\]{}]/.test(value) || value === '.' || value === './' || value === '.\\') return true;
		const base = scope.cwd ?? scope.root;
		return base !== null && scope.deps.stat(path.resolve(base, value)) === 'dir';
	});
}

/** The commands that move the working folder of the commands after them. */
const CD_COMMANDS = new Set(['cd', 'chdir', 'pushd', 'set-location', 'sl', 'push-location']);

/**
 * Where a `cd`-like command moves the commands after it.
 * @param command The command.
 * @param cwd The folder it runs in, or null when unknown.
 * @param platform The platform whose path rules apply.
 * @returns The folder; null when it cannot be read (`cd "$dir"`, `cd -`, a bare `cd`); undefined for any other command.
 */
function movedTo(command: SimpleCommand, cwd: string | null, platform: NodeJS.Platform): string | null | undefined {
	const [head, ...args] = command.words;
	if (head === undefined || !head.literal || !CD_COMMANDS.has(commandName(head.value, platform))) return undefined;
	const target = args.filter((word) => !word.value.startsWith('-') || word.value === '-').at(-1);
	if (target === undefined || !target.literal || target.value === '-' || target.value.startsWith('~')) return null;
	return placeWord(target.value, cwd, platform);
}

/**
 * The checkout a pnpm builtin works on: its `-C`/`--dir` folder's checkout, or the scope's.
 * @param args The words after `pnpm`.
 * @param scope The guard scope.
 * @returns The root, or null when the folder is in no checkout.
 */
function pnpmRoot(args: readonly Word[], scope: GuardScope): string | null {
	let dir: Word | undefined;
	for (const [index, word] of args.entries()) {
		if (word.value === '-C' || word.value === '--dir') dir = args[index + 1];
		else if (word.value.startsWith('--dir=')) dir = { ...word, value: word.value.slice('--dir='.length) };
	}
	if (dir === undefined || !dir.literal) return scope.root;
	return hookRoot(placeWord(dir.value, scope.cwd ?? scope.root, scope.platform), scope.env, scope.platform, scope.deps.exists);
}

/** A path into the build output: Astro's `dist/` or the static files the Vercel adapter writes, which the browser tests serve. */
const BUILD_OUTPUT = /^(?:\.[\\/])?(?:dist|\.vercel[\\/]output)(?:[\\/]|$)/i;

/**
 * The repository scripts the gate judges, by base name: the static server serves the folder a build rewrites and
 * binds the browser tests' port; the sync engine and the OpenSpec port write the skill trees each other read. The
 * sync engine's `--check` and `--diff` only read.
 */
const GATED_SCRIPTS: ReadonlySet<string> = new Set(['serve-static', 'sync-harness', 'openspec-port']);

/**
 * Whether the lock gate judges a command (design D17), after the parser unwrapped its runners (`pnpm exec`, `pnpm
 * dlx`, `npx`, `pnpm <bin>`), and for which checkout. A `--help` or `-h` anywhere passes.
 * @param command The command.
 * @param scope The guard scope.
 * @returns The rule and the root, or null when the gate lets it pass whoever holds the lock.
 */
function gatedCommand(command: SimpleCommand, scope: GuardScope): Gated | null {
	const [head, ...args] = command.words;
	if (head === undefined || !head.literal) return null;
	if (args.some((word) => word.value === '--help' || word.value === '-h')) return null;
	const name = commandName(head.value, scope.platform);
	if (name === 'pnpm') {
		const sub = positionals(args, PNPM_GLOBAL_VALUED)[0]?.value.toLowerCase();
		if (sub === undefined || !PNPM_LOCKED.has(sub)) return null;
		if (sub === 'dedupe' && args.some((word) => word.value === '--check')) return null;
		return { rule: `pnpm ${sub}`, root: pnpmRoot(args, scope) };
	}
	if (name === 'astro') return positionals(args, ASTRO_VALUED)[0]?.value === 'build' ? { rule: 'astro build', root: scope.root } : null;
	if (name === 'playwright') return positionals(args, new Set())[0]?.value === 'test' ? { rule: 'playwright test', root: scope.root } : null;
	if (name === 'serve') return args.some((word) => BUILD_OUTPUT.test(word.value)) ? { rule: 'serve the build output', root: scope.root } : null;
	if (name === 'node' || name === 'nodejs') {
		const script = (positionals(args, NODE_VALUED)[0]?.value.split(/[\\/]/).at(-1) ?? '').toLowerCase();
		const base = script.replace(/\.[cm]?[jt]s$/, '');
		if (base === script || !GATED_SCRIPTS.has(base)) return null;
		if (base === 'sync-harness' && args.some((word) => word.value === '--check' || word.value === '--diff')) return null;
		return { rule: `node scripts/${base}.ts`, root: scope.root };
	}
	const fixer = FIXERS.get(name);
	return fixer !== undefined && repoWideFix(fixer, args, scope) ? { rule: `${name} fixing a folder`, root: scope.root } : null;
}

/**
 * Build the lock gate of design D17: it blocks a gated command while a process other than the caller's own run holds
 * the lock of the command's checkout, and names the holder. The holder is read once per checkout and call, only for
 * a gated command; a free lock, the caller's own token (`RESURSE_CHECKOUT_LOCK` in the guard's environment) or any
 * error in the check allows.
 * @param readHolder Reads a checkout's holder: {@link readHolderSync}, or a fake in tests.
 * @returns The gate.
 */
export function makeLockGate(readHolder: (root: string, platform: NodeJS.Platform) => Holder | null = readHolderSync): GuardDeps['lockGate'] {
	return (commands, scope) => {
		try {
			const holders = new Map<string, Holder | null>();
			const { platform } = scope;
			// A literal cd moves the commands after it, at its depth or deeper, in the same reading of the line.
			let moved: { cwd: string; root: string | null; depth: number; dialect: string } | null = null;
			for (const command of commands) {
				if (moved !== null && (command.depth < moved.depth || command.dialect !== moved.dialect)) moved = null;
				const to = movedTo(command, moved?.cwd ?? scope.cwd ?? scope.root, platform);
				if (to !== undefined) {
					moved = to === null ? null : { cwd: to, root: hookRoot(to, scope.env, platform, scope.deps.exists), depth: command.depth, dialect: command.dialect };
					continue;
				}
				const gated = gatedCommand(command, moved === null ? scope : { ...scope, cwd: moved.cwd, root: moved.root });
				if (gated === null || gated.root === null) continue;
				if (!holders.has(gated.root)) holders.set(gated.root, readHolder(gated.root, scope.platform));
				const holder = holders.get(gated.root) ?? null;
				if (holder === null || holder.token === scope.env[TOKEN_VARIABLE]) continue;
				return { kind: 'lock', rule: gated.rule, match: shown(command.words), why: `${describeHolder(holder, scope.now())}.` };
			}
		} catch {
			// Design D17: any error in the check allows.
		}
		return null;
	};
}

// ─── Judging a call ──────────────────────────────────────────────────────────

/**
 * Give a scope its per-call state: a git probe that asks git once per folder and spec, the specs it does not know yet
 * in one batch, and a fresh set of logged override uses, unless the scope already carries one for its tool call (the
 * several readings of typed text).
 * @param scope The scope.
 * @returns A copy for one tool call.
 */
function perCall(scope: GuardScope): GuardScope {
	const cache = new Map<string, string | null>();
	const probe = scope.deps.gitProbe;
	const cached = fromBatch((dir, specs) => {
		const key = (spec: string): string => JSON.stringify([dir, spec]);
		const unasked = [...new Set(specs)].filter((spec) => !cache.has(key(spec)));
		if (unasked.length > 0) {
			const answers = probeAll(probe, dir, unasked);
			for (const [index, spec] of unasked.entries()) cache.set(key(spec), answers[index] ?? null);
		}
		return specs.map((spec) => cache.get(key(spec)) ?? null);
	});
	return { ...scope, deps: { ...scope.deps, gitProbe: cached }, overridesLogged: scope.overridesLogged ?? new Set() };
}

/**
 * Whether a command is a git call whose subcommand cannot be read: `git $sub`, or a bare `git` whose subcommand
 * `xargs` supplies (`echo push | xargs git`; review of the Q7 A design, F4, 2026-11-24).
 * @param command The command.
 * @param platform The platform whose path rules name the command.
 * @returns True for a dynamic git subcommand.
 */
function dynamicGit(command: SimpleCommand, platform: NodeJS.Platform): boolean {
	const head = command.words[0];
	if (head === undefined || commandName(head.value, platform) !== 'git') return false;
	const call = readGitCall(command.words);
	return call.dynamic || (command.appended === true && call.sub === -1);
}

/**
 * Apply every rule to one command.
 * @param command The command.
 * @param next The command after it in the same reading.
 * @param scope The guard scope.
 * @param depth How deep in git alias bodies this is.
 * @returns The block, or null.
 */
function checkCommand(command: SimpleCommand, next: SimpleCommand | undefined, scope: GuardScope, depth: number): Block | null {
	const env = envRule(command, next, scope.platform);
	if (env !== null) return env;
	const head = command.words[0];
	if (head !== undefined && commandName(head.value, scope.platform) === 'git') {
		const git = gitRule(command, scope, depth);
		if (git !== null) return git;
	}
	const service = serviceRule(command, scope.platform);
	if (service !== null) return service;
	return openspecRule(command, scope);
}

/**
 * A cmd.exe expansion, `%NAME%` or `%NAME:~1,2%`, as the cmd reading finds one; text typed into a running cmd.exe is
 * also read with each removed, since one can expand to nothing (`g%COMSPEC:~0,0%it`, the review of the Q3 A build,
 * bypass-R1).
 */
const CMD_EXPANSION = /%[^%\r\n]+%/g;

/**
 * Add the cmd.exe readings of text typed into a running shell (owner decision Q3 A; the review of its build,
 * bypass-R1, 2026-11-24): no wrapper names cmd there, and one may be running. They add commands, as `cmd /c` does,
 * but never make a text complete, so the raw-text check still runs when neither Bash nor PowerShell can finish it.
 * @param parsed The Bash and PowerShell readings.
 * @param text The text.
 * @param platform The platform the command runs on.
 * @returns The readings with cmd's, as read and with every expansion removed.
 */
function withCmdReadings(parsed: ParseResult, text: string, platform: NodeJS.Platform): ParseResult {
	const bare = text.replace(CMD_EXPANSION, '');
	const cmd = [readShell(text, 'cmd', platform), ...(bare === text ? [] : [readShell(bare, 'cmd', platform)])];
	const commands = cmd.flatMap((reading) => reading.commands);
	return {
		readings: [...parsed.readings, ...cmd],
		commands: [...parsed.commands, ...commands],
		complete: parsed.complete,
		dynamic: parsed.dynamic || commands.some((command) => command.dynamic),
	};
}

/**
 * Judge a shell command (design D2-D4, D7, D8): every rule on every command that either reading found, then the
 * lock gate, then the suspicion check when no reading is complete or a command is dynamic.
 * @param text The command text.
 * @param scope Where it runs, and the guard's dependencies.
 * @param depth How deep in git alias bodies this is; 0 for a tool call.
 * @param typed For a reading of text typed into a running shell (owner decision Q3 A): `plain`, also read as cmd.exe
 *   reads it; `quoted`, a reading as if an earlier send had left a quote open, which gets the suspicion check only for
 *   a dynamic command, since a shell left in a string by an incomplete reading runs nothing yet (the review of the Q3 A
 *   build, honest-use-R1, 2026-11-24).
 * @returns The block, or null when the command may run.
 */
export function checkShell(text: string, scope: GuardScope, depth = 0, typed?: 'plain' | 'quoted'): Block | null {
	const guarded = depth === 0 ? perCall(scope) : scope;
	const read = guarded.deps.parse(text, { platform: guarded.platform });
	const parsed = typed === 'plain' ? withCmdReadings(read, text, guarded.platform) : read;
	const seen = new Set<string>();
	for (const reading of parsed.readings) {
		for (const [index, command] of reading.commands.entries()) {
			const next = reading.commands[index + 1];
			const key = JSON.stringify([command.words, command.redirects, next?.piped === true]);
			if (seen.has(key)) continue;
			seen.add(key);
			const block = checkCommand(command, next, guarded, depth);
			if (block !== null) return block;
		}
	}
	const patch = text.includes('*** ') ? patchHit(text) : null;
	if (patch !== null) return envBlock(patch);
	const lock = guarded.deps.lockGate(parsed.commands, guarded);
	if (lock !== null) return lock;
	if ((parsed.complete || typed === 'quoted') && !parsed.dynamic) return null;
	return suspicion(
		text,
		guarded.env,
		parsed.commands.some((command) => dynamicGit(command, guarded.platform)),
		guarded.deps.gitPolicy
	);
}

// ─── Typed text (owner decision Q3 A) ────────────────────────────────────────

/**
 * One key of typed text before a line editor reads it: a character, Enter (a carriage return or a line feed), DEL,
 * Backspace (0x08), Ctrl-W, Escape right before DEL or Backspace (Alt-Backspace), or any other control key or escape
 * sequence.
 */
type RawKey = { kind: 'char'; char: string } | { kind: 'enter' | 'del' | 'backspace' | 'ctrlW' | 'altErase' | 'control' };

/**
 * Where a word-erase key stops (the review of the Q3 A build, bypass-R4, 2026-11-24): back over spaces, then back to
 * the next space (`space`, readline's unix-word-rubout, its Ctrl-W); back over what is not a letter or a digit, then
 * back over letters and digits (`alnum`, readline's backward-kill-word, its Alt-DEL); back over spaces and delimiters,
 * then back to the next one (`delimiter`, PSReadLine's BackwardKillWord, its Ctrl+w and Ctrl+Backspace).
 */
type WordRule = 'space' | 'alnum' | 'delimiter';

/**
 * One key of typed text as one line editor reads it: a character typed on the line, an eraser of one character or of
 * a word, a control key that may drop the line, run it or leave it whole, or an Enter that may run the line or leave
 * a line break in it ({@link joinableEnters}).
 */
type TypedKey = { kind: 'char'; char: string } | { kind: 'erase' } | { kind: 'word'; rule: WordRule } | { kind: 'control' } | { kind: 'enter' };

/**
 * One key in typed text: an escape sequence (CSI or SS3: an arrow or function key, a bracketed-paste marker, a focus
 * report, a win32-input-mode key record), Escape and DEL or Backspace, a bare Escape, or any one character.
 */
const TYPED_KEY = /\x1b(?:\[[0-?]*[ -/]*[@-~]|O[@-~]|[\x08\x7f])?|[\s\S]/gu;

/**
 * A win32-input-mode key record, `ESC [ Vk ; Sc ; Uc ; Kd ; Cs ; Rc _`: Windows' pseudo console reads it as the key it
 * names, whether or not the program asked for that mode, so one record can hide a letter and a send made only of
 * records types a whole line (the review of the Q3 A build, bypass-R2, 2026-11-24).
 */
const KEY_RECORD = /\x1b\[[0-?]*[ -/]*_/;

/** Why a call whose typed text holds a {@link KEY_RECORD} is refused. */
const KEY_RECORD_REASON = 'it holds a win32-input-mode key record, which the terminal reads as a key the guard does not decode';

/** A control character that is not Backspace, Tab, a line feed, a carriage return or DEL. */
const CONTROL_CHAR = /^[\x00-\x07\x0b\x0c\x0e-\x1f]$/;

/** The one-character eraser, and a control key. */
const ERASE: TypedKey = { kind: 'erase' };
const CONTROL: TypedKey = { kind: 'control' };

/** How a line editor reads each key that is not a character or an Enter. */
type Editor = Readonly<Record<Exclude<RawKey['kind'], 'char' | 'enter'>, readonly TypedKey[]>>;

/**
 * The line editors typed text is read with. The first reads a word-erase key as a control key or as Escape and one
 * eraser, as the first build of decision Q3 A did, for an editor the guard does not know. readline is Git Bash's:
 * Ctrl-W kills back to a space, Alt-DEL back over letters and digits, and 0x08 erases one character. PSReadLine is
 * PowerShell's in its Windows mode, behind Windows' pseudo console, which reads 0x08 as Ctrl+Backspace and Escape
 * before DEL as Alt+Backspace: Ctrl+w and Ctrl+Backspace are BackwardKillWord, and Alt+Backspace has no binding (2.4.5,
 * read with Get-PSReadLineKeyHandler on this machine, 2026-11-24).
 */
const EDITORS: readonly Editor[] = [
	{ del: [ERASE], backspace: [ERASE], ctrlW: [CONTROL], altErase: [CONTROL, ERASE], control: [CONTROL] },
	{ del: [ERASE], backspace: [ERASE], ctrlW: [{ kind: 'word', rule: 'space' }], altErase: [{ kind: 'word', rule: 'alnum' }], control: [CONTROL] },
	{ del: [ERASE], backspace: [{ kind: 'word', rule: 'delimiter' }], ctrlW: [{ kind: 'word', rule: 'delimiter' }], altErase: [CONTROL], control: [CONTROL] },
];

/** PSReadLine's default word delimiters (2.4.5, `(Get-PSReadLineOption).WordDelimiters` on this machine, 2026-11-24). */
const PS_WORD_DELIMITERS = ';:,.[]{}()/\\|!?^&*-=+\'"–—―';

/** The characters .NET's `char.IsWhiteSpace` accepts, which PSReadLine reads as spaces. */
const NET_WHITESPACE = /^[\t-\r\x85\p{Zs}\p{Zl}\p{Zp}]$/u;

/** Whether a character belongs to a word, under each rule of {@link WordRule}. */
const IN_WORD: Readonly<Record<WordRule, (char: string) => boolean>> = {
	space: (char) => char !== ' ' && char !== '\t' && char !== '\n',
	alnum: (char) => /^[\p{L}\p{N}]$/u.test(char),
	delimiter: (char) => !NET_WHITESPACE.test(char) && !PS_WORD_DELIMITERS.includes(char),
};

/** A character at the end of a line that joins the next line to it: cmd's caret, Bash's backslash, PowerShell's backtick. */
const CONTINUATION: ReadonlySet<string> = new Set(['^', '\\', '`']);

/**
 * Read typed text into keys.
 * @param text The typed text.
 * @returns The keys.
 */
function rawKeys(text: string): RawKey[] {
	const keys: RawKey[] = [];
	for (const [key] of text.matchAll(TYPED_KEY)) {
		if (key === '\r' || key === '\n') keys.push({ kind: 'enter' });
		else if (key === '\x7f') keys.push({ kind: 'del' });
		else if (key === '\b') keys.push({ kind: 'backspace' });
		else if (key === '\x17') keys.push({ kind: 'ctrlW' });
		else if (key === '\x1b\x7f' || key === '\x1b\b') keys.push({ kind: 'altErase' });
		else if (key.startsWith('\x1b') || CONTROL_CHAR.test(key)) keys.push({ kind: 'control' });
		else keys.push({ kind: 'char', char: key });
	}
	return keys;
}

/**
 * The keys as one line editor reads them; a run of control keys with nothing between them counts as one key, since
 * it reads the same either way.
 * @param raw The keys of the text.
 * @param editor The line editor.
 * @returns The keys.
 */
function editorKeys(raw: readonly RawKey[], editor: Editor): TypedKey[] {
	const keys: TypedKey[] = [];
	for (const key of raw) {
		const read: readonly TypedKey[] = key.kind === 'char' ? [key] : key.kind === 'enter' ? [{ kind: 'enter' }] : editor[key.kind];
		for (const each of read) if (each.kind !== 'control' || keys.at(-1)?.kind !== 'control') keys.push(each);
	}
	return keys;
}

/**
 * How many characters at the end of a line an eraser removes: one for Backspace or DEL, a word for a word-erase key.
 * @param line The line, one character per element.
 * @param key The eraser.
 * @returns The count.
 */
function erased(line: readonly string[], key: { kind: 'erase' } | { kind: 'word'; rule: WordRule }): number {
	if (key.kind === 'erase') return Math.min(1, line.length);
	const inWord = IN_WORD[key.rule];
	let end = line.length;
	while (end > 0 && !inWord(line[end - 1] ?? '')) end--;
	while (end > 0 && inWord(line[end - 1] ?? '')) end--;
	return line.length - end;
}

/**
 * Which Enters of typed text may leave a line break in the line instead of running it: one after a character that
 * joins the next line (cmd's caret, Bash's backslash, PowerShell's backtick), and one that an eraser after it can
 * reach, since PSReadLine's Enter on input that is not finished (an open quote) puts a line break into the line and
 * an eraser erases back across it (the review of the Q3 A build, bypass-R3, 2026-11-24). Read with every control key
 * doing nothing and every Enter a line break, where an eraser reaches furthest.
 * @param keys The keys, as one line editor reads them.
 * @returns The index of each such Enter.
 */
function joinableEnters(keys: readonly TypedKey[]): Set<number> {
	const joinable = new Set<number>();
	const line: string[] = [];
	const enters: (number | null)[] = [];
	for (const [index, key] of keys.entries()) {
		if (key.kind === 'char') {
			line.push(key.char);
			enters.push(null);
		} else if (key.kind === 'enter') {
			if (CONTINUATION.has(line.at(-1) ?? '')) joinable.add(index);
			line.push('\n');
			enters.push(index);
		} else if (key.kind === 'erase' || key.kind === 'word') {
			const count = erased(line, key);
			line.length -= count;
			for (const enter of enters.splice(enters.length - count)) if (enter !== null) joinable.add(enter);
		}
	}
	return joinable;
}

/**
 * Split the keys into lines at each Enter that runs the line; an Enter that may also leave a line break
 * ({@link joinableEnters}) stays in its line as a key.
 * @param keys The keys, as one line editor reads them.
 * @returns The lines, the last one unfinished when the text does not end with Enter.
 */
function typedLines(keys: readonly TypedKey[]): TypedKey[][] {
	const joinable = joinableEnters(keys);
	const lines: TypedKey[][] = [];
	let line: TypedKey[] = [];
	for (const [index, key] of keys.entries()) {
		if (key.kind === 'enter' && !joinable.has(index)) {
			lines.push(line);
			line = [];
		} else line.push(key);
	}
	lines.push(line);
	return lines;
}

/**
 * A key that edits a line instead of typing on it or ending it: any control character but Tab, line feed, carriage
 * return, Ctrl-C and Ctrl-D, or DEL. Such a key can join two harmless pieces (`git status`, Ctrl-W, `push`), so text
 * that holds one also gets the raw-text check (design D4).
 */
const LINE_EDIT = /[\x00-\x02\x05-\x08\x0b\x0c\x0e-\x1f\x7f]/;

/**
 * Every control key and escape sequence in typed text, for the raw-text check when the judgement throws; a carriage
 * return is left to be read as Enter.
 */
const TYPED_CONTROLS = /\x1b(?:\[[0-?]*[ -/]*[@-~]|O[@-~])?|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g;

/**
 * How many readings of typed text the guard judges in one call, every string of it together, and how many characters
 * they hold in all (the review of the Q3 A build, honest-use-R2, 2026-11-24: the first build bounded each string, and
 * a call may carry 64). The pieces grow with the square of the control keys on a line, and past these a call is
 * denied, before any reading is judged, rather than left to the hook's timeout, which would let it through. Typed
 * text reaches no git process, as it has no working folder.
 */
const MAX_TYPED_READINGS = 4096;
const MAX_TYPED_CHARS = 2_097_152;

/** How many strings of a typing call the guard judges; a call with more is denied. */
const MAX_TYPED_STRINGS = 64;

/**
 * The actions of a typing tool that type nothing, by the tool's name in lower case: `manage_task`'s `list`, `kill` and
 * `status` (agy 1.5.15). A call of such a tool that sends no text under any other action is denied. A tool not named
 * here, Codex's `write_stdin`, only polls when it sends no text.
 */
const UNTYPED_ACTIONS: ReadonlyMap<string, ReadonlySet<string>> = new Map([['manage_task', new Set(['list', 'kill', 'status'])]]);

/**
 * The line a stretch of keys leaves when every control key in it does nothing to the line: each character goes on the
 * line, an Enter left in it is a line break, and an eraser removes a character or a word typed in the stretch, never
 * one before it (the review's B1: a key before the stretch has already acted, so the eraser lands on what follows it).
 * @param keys The stretch.
 * @returns The line.
 */
function keptLine(keys: readonly TypedKey[]): string {
	const kept: string[] = [];
	for (const key of keys) {
		if (key.kind === 'char') kept.push(key.char);
		else if (key.kind === 'enter') kept.push('\n');
		else if (key.kind === 'erase' || key.kind === 'word') kept.length -= erased(kept, key);
	}
	return kept.join('');
}

/** What the readings of one typing call have used of {@link MAX_TYPED_READINGS} and {@link MAX_TYPED_CHARS}. */
interface TypedBudget {
	readings: number;
	chars: number;
}

/**
 * Count readings against the call's budget.
 * @param budget The call's budget, updated.
 * @param readings How many readings.
 * @param chars How many characters they hold at most.
 * @returns False once the call is over its budget.
 */
function spend(budget: TypedBudget, readings: number, chars: number): boolean {
	budget.readings += readings;
	budget.chars += chars;
	return budget.readings <= MAX_TYPED_READINGS && budget.chars <= MAX_TYPED_CHARS;
}

/** The readings of one typed text, from {@link typedReadings}, each set without repeats. */
interface TypedReadings {
	/** The whole text with every control key a line break and with every control key doing nothing, as each line editor reads it. */
	whole: Set<string>;
	/** Each reading to judge as a command: the whole ones, then every piece of a line. */
	plain: Set<string>;
	/** The whole ones, each as if an earlier send had left a `"` or a `'` open, closed at the end (the review's N1). */
	quoted: Set<string>;
}

/**
 * Read typed text every way its keys allow. A control key can drop the line (Ctrl-C, Ctrl-U, Escape in PSReadLine),
 * run it (Ctrl-O in readline), or leave it whole (Ctrl-L, a paste marker, Ctrl-G): which one depends on the program
 * and the editor, which the guard cannot see. So each line is read from its start or any control key to any control
 * key or its end, with the keys between doing nothing (the review's B2, widened: with Ctrl-C then Ctrl-L, neither of
 * its two readings finds the line). An Enter that may leave a line break in the line ({@link joinableEnters}) counts
 * as such a key too, a line break when it does nothing. The whole text is also read with every key a line break and
 * with every key doing nothing, so a quote or a here-document that spans lines reads as the shell reads it, and both
 * of those also as if an earlier send had left a quote open. Text with a word-erase key (Backspace, Ctrl-W,
 * Alt-Backspace) is read once per line editor ({@link EDITORS}); other text reads the same in each.
 * @param text The typed text.
 * @param budget The call's budget, updated.
 * @returns The readings, or null when they take the call over its budget.
 */
function typedReadings(text: string, budget: TypedBudget): TypedReadings | null {
	const raw = rawKeys(text);
	const wordKeys = raw.some((key) => key.kind === 'backspace' || key.kind === 'ctrlW' || key.kind === 'altErase');
	const whole = new Set<string>();
	const pieces: string[] = [];
	for (const editor of wordKeys ? EDITORS : EDITORS.slice(0, 1)) {
		const broken: string[] = [];
		const kept: string[] = [];
		for (const line of typedLines(editorKeys(raw, editor))) {
			const bounds = line.flatMap((key, index) => (key.kind === 'control' || key.kind === 'enter' ? [index] : []));
			const starts = [0, ...bounds.map((index) => index + 1)];
			const ends = [...bounds, line.length];
			broken.push(starts.map((start, index) => keptLine(line.slice(start, ends[index]))).join('\n'));
			kept.push(keptLine(line));
			if (bounds.length === 0 || !line.some((key) => key.kind === 'char')) continue;
			const count = (starts.length * (starts.length + 1)) / 2;
			if (!spend(budget, count, count * line.length)) return null;
			for (const start of starts) for (const end of ends) if (end > start) pieces.push(keptLine(line.slice(start, end)));
		}
		for (const reading of new Set([kept.join('\n'), broken.join('\n')])) {
			if (reading.trim() === '' || whole.has(reading)) continue;
			if (!spend(budget, 3, 3 * reading.length + 4)) return null;
			whole.add(reading);
		}
	}
	const plain = new Set([...whole, ...pieces.filter((piece) => piece.trim() !== '')]);
	const quoted = new Set([...whole].flatMap((reading) => [`"${reading}"`, `'${reading}'`]));
	return { whole, plain, quoted };
}

/**
 * A block for a typing call whose text the guard cannot read (the review's S7): it is denied, the conservative choice,
 * rather than allowed unread.
 * @param toolName The tool's name.
 * @param reason Why the text cannot be read, as the end of a sentence.
 * @returns The block.
 */
function unreadableTyped(toolName: string, reason: string): Block {
	return {
		kind: 'suspicion',
		suspected: 'git',
		rule: 'text typed into a running shell',
		match: clip(asciiLine(toolName), MAX_MATCH_CHARS),
		why: `text typed into a running shell is judged as a command line (owner decision Q3 A), and ${reason}.`,
	};
}

/**
 * Judge one text typed into a running shell (owner decision Q3 A, 2026-11-24): every reading of
 * {@link typedReadings} with every rule of a command ({@link checkShell}), and, when the text holds a line-editing key
 * ({@link LINE_EDIT}), the whole readings with the raw-text check too (design D4).
 * @param text The typed text.
 * @param readings Its readings.
 * @param scope Where it runs, with no working folder, and the guard's dependencies.
 * @returns The block, or null when the text may be typed.
 */
function checkTyped(text: string, readings: TypedReadings, scope: GuardScope): Block | null {
	for (const reading of readings.plain) {
		const block = checkShell(reading, scope, 0, 'plain');
		if (block !== null) return block;
	}
	for (const reading of readings.quoted) {
		const block = checkShell(reading, scope, 0, 'quoted');
		if (block !== null) return block;
	}
	if (!LINE_EDIT.test(text)) return null;
	for (const reading of readings.whole) {
		const block = suspicion(reading, scope.env, true, scope.deps.gitPolicy);
		if (block !== null) return block;
	}
	return null;
}

/**
 * Judge a call of a tool that types into a running shell (owner decision Q3 A, 2026-11-24). Its text and every other
 * string it carries, at any depth, are judged as typed text ({@link checkTyped}), so a renamed key still counts, and the
 * call then gets the file tools' env rule ({@link checkFileTool}), as before the decision. A call whose text the guard
 * cannot read is denied (the review's S7): a text argument that is not a string, more than {@link MAX_TYPED_STRINGS}
 * strings, no text under an action that types, a key record ({@link KEY_RECORD}), or readings past the call's budget
 * ({@link MAX_TYPED_READINGS}, {@link MAX_TYPED_CHARS}), which is checked before any of them is judged.
 * @param call The tool call.
 * @param scope Where it runs, with no working folder, and the guard's dependencies.
 * @returns The block, or null when the call may run.
 */
function checkTypedCall(call: ToolCall, scope: GuardScope): Block | null {
	const name = call.toolName.toLowerCase();
	const key = TYPED_TOOLS.get(name) ?? '';
	const entries = Object.entries(call.input);
	const texts = entries.filter(([argument, value]) => argument.toLowerCase() === key && value !== null && value !== undefined).map(([, value]) => value);
	if (texts.some((value) => typeof value !== 'string')) return unreadableTyped(call.toolName, `its ${key} argument is not a string`);
	const strings = toolStrings(call.input, call.toolName, MAX_TYPED_STRINGS + 1);
	if (strings.length > MAX_TYPED_STRINGS) return unreadableTyped(call.toolName, `it carries more than ${String(MAX_TYPED_STRINGS)} strings`);
	const values = [...new Set(strings.map((string) => string.value))];
	if (values.some((value) => KEY_RECORD.test(value))) return unreadableTyped(call.toolName, KEY_RECORD_REASON);
	const budget: TypedBudget = { readings: 0, chars: 0 };
	const judged: [string, TypedReadings][] = [];
	for (const value of values) {
		const readings = typedReadings(value, budget);
		if (readings === null) return unreadableTyped(call.toolName, 'its strings hold more control keys and text than the guard reads in one call');
		judged.push([value, readings]);
	}
	for (const [value, readings] of judged) {
		const block = checkTyped(value, readings, scope);
		if (block !== null) return block;
	}
	const untyped = UNTYPED_ACTIONS.get(name);
	if (texts.length === 0 && untyped !== undefined) {
		const action = entries.find(([argument, value]) => argument.toLowerCase() === 'action' && typeof value === 'string')?.[1];
		if (typeof action !== 'string' || !untyped.has(action.toLowerCase())) return unreadableTyped(call.toolName, `it sends no ${key} argument under an action that types`);
	}
	return checkFileTool(call.input, call.toolName);
}

/** The second line of each rule's message. */
const WHY: Record<RuleSet, string> = {
	git: 'AGENTS.md, Never 1: the owner makes every git write.',
	openspec: "it rewrites this checkout's tool trees; see docs/agent/harness-sync.md.",
	service: "AGENTS.md, Ask first 4: a pull request, an issue, a deploy and every other change on GitHub or Vercel is the owner's to run (owner decision Q7 A).",
	env: 'AGENTS.md, Never 3: never read, print or copy the values in env files.',
	code: 'it runs code that the guard cannot read, and the owner denies such tools by name (owner decision Q6 A).',
	lock: "another process holds this checkout's lock.",
};

/**
 * Build the three-line block message (design D5): what was blocked, why, and the safe path, in ASCII and at most
 * 600 characters, naming `docs/agent/guardrails.md`.
 * @param block The block.
 * @param root The checkout root, for the absolute `<root>/tmp/<task>/` path, or null.
 * @param platform The platform whose path rules build that path.
 * @returns The message.
 */
export function blockMessage(block: Block, root: string | null, platform: NodeJS.Platform): string {
	const kind = block.kind === 'suspicion' ? (block.suspected ?? 'env') : block.kind;
	const task = root === null ? '<root>/tmp/<task>/' : `${scratchPath(root, platform, '<task>')}${platform === 'win32' ? '\\' : '/'}`;
	const instead: Record<RuleSet, string> = {
		git: `give the owner the exact command to run; read-only git still works; a destructive step in a throwaway repo goes in a script under ${task}.`,
		openspec: 'ask the owner to run it in their own terminal; for update and init, the upgrade procedure is in docs/agent/harness-sync.md.',
		service: 'give the owner the exact command to run; gh and vercel reads still work.',
		env: 'read .env.example for the key names.',
		code: 'run each step as a plain shell command (run_command in Antigravity), which the guard reads; in a browser, use the tools that take no code, such as snapshot, click and type.',
		lock: 'wait for it to finish and run your command again, or ask the owner for a worktree; never stop a process you did not start.',
	};
	const what = block.kind === 'suspicion' ? `${block.rule}, and the command could not be read safely` : block.rule;
	const advice = block.instead ?? (block.kind === 'suspicion' ? `rephrase it as a plain command, or ${instead[kind]}` : instead[kind]);
	const lines = [
		`resurse guard blocked: ${what} (${clip(block.match, MAX_MATCH_CHARS)})`,
		`Why: ${block.why ?? WHY[kind]}`,
		`Do instead: ${advice} See docs/agent/guardrails.md.`,
	];
	return lines.map(asciiLine).join('\n');
}

/**
 * Judge one tool call: text typed into a running shell with {@link checkTypedCall}, with no working folder (the review's
 * S3: the payload names the agent's folder, and the shell may have moved), its own set of logged override uses shared
 * by all its readings; a shell command with {@link checkShell}; any other tool with {@link checkCodeTool}, then
 * {@link checkFileTool}. A tool whose input is shell text never reaches the code-tool rule.
 * @param context The hook's context.
 * @param deps The guard's dependencies.
 * @returns The decision; an allow with a note when a shell tool sent no command.
 */
export function judgeCall(context: HookContext, deps: GuardDeps): Decision {
	const { call } = context;
	const scope = { platform: context.platform, env: context.env, root: context.root, host: context.host, now: context.now, deps };
	let block: Block | null;
	if (call.typed) {
		block = checkTypedCall(call, { ...scope, cwd: null, overridesLogged: new Set() });
	} else if (call.shell) {
		if (call.command === null) return call.toolName.toLowerCase() === 'monitor' ? { allow: true } : { allow: true, note: 'payload has no command; allowed' };
		block = checkShell(call.command, { ...scope, cwd: context.cwd });
	} else {
		block = checkCodeTool(call.toolName, call.input) ?? checkFileTool(call.input, call.toolName);
	}
	return block === null ? { allow: true } : { allow: false, message: blockMessage(block, context.root, context.platform) };
}

/**
 * The guard's handlers for `safeMain` and `runHook`.
 * @param overrides Dependencies to replace, for tests.
 * @returns The judgement and the suspicion check.
 */
export function guardHandlers(overrides: Partial<GuardDeps> = {}): HookHandlers {
	return {
		judge: (context) => judgeCall(context, { ...defaultGuardDeps(context.env), ...overrides }),
		suspicion: (text, context) => {
			const policy = overrides.gitPolicy ?? DEFAULT_GIT_POLICY;
			// Typed text's control keys are read both as line breaks and as nothing, and a key record blocks (owner decision
			// Q3 A, 2026-11-24; the review of its build, bypass-R2).
			if (context.call.typed && KEY_RECORD.test(text)) {
				const record = unreadableTyped(context.call.toolName, KEY_RECORD_REASON);
				return blockMessage(record, context.root, context.platform);
			}
			const typed = context.call.typed ? text.replace(/\r/g, '\n') : null;
			const block =
				typed === null
					? suspicion(text, context.env, true, policy)
					: (suspicion(typed.replace(TYPED_CONTROLS, '\n'), context.env, true, policy) ?? suspicion(typed.replace(TYPED_CONTROLS, ''), context.env, true, policy));
			return block === null ? null : blockMessage(block, context.root, context.platform);
		},
	};
}

/**
 * The guard's whole entry point: read the payload, judge the call, print the host's output and exit 0 or 2.
 * @param argv The hook command's arguments, the host hint first.
 * @returns Never: the process exits.
 */
export function guardMain(argv: readonly string[] = process.argv.slice(2)): Promise<never> {
	return safeMain(guardHandlers(), argv);
}

if (import.meta.main) {
	await guardMain();
}
