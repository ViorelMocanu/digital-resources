# Pilot: does a code graph help coding agents here?

> 2026-12-28. SpannerCG (`@google-cloud/spannercg` 0.1.19) in its local mode, on commit `c573db9`. Windows 11, Node 26.15.0, Claude Code 2.1.355 with Claude Opus 5.6.

## Verdict

**Decision, 2026-12-28:** the owner dropped the integration and kept this report.

**Do not merge it.** The agents answered every question completely and correctly without SpannerCG, so it had nothing to add. It did not make them cheaper either: 5% fewer tokens and the same number of tool calls, where the rule set beforehand asked for at least 25% fewer of one of them.

The questions were chosen to be harder than a name search, because an earlier pilot in another project had ended with the same perfect score on both sides. They were still not hard enough to make the agents miss anything. The repository is small (124 code files), and an agent reads the relevant part of it in about ten commands.

## Results

Missed and wrong count file paths over all runs of a row. The other columns show the mean, with the lowest and highest run in brackets.

| Question                        | Setup   | Runs | Missed | Wrong | Total tokens                 | Tool calls      | Seconds         | Cost, USD  | Runs that used the graph |
| ------------------------------- | ------- | ---- | ------ | ----- | ---------------------------- | --------------- | --------------- | ---------- | ------------------------ |
| Q1 helper that answers a `Map`  | without | 3    | 0      | 0     | 240,020 (205,937 to 291,689) | 7.0 (6 to 9)    | 53 (35 to 78)   | 0.49       | –                        |
| Q1 helper that answers a `Map`  | with    | 3    | 0      | 0     | 231,502 (225,847 to 237,588) | 8.0 (8 to 8)    | 37 (35 to 40)   | 0.46       | 1 of 3                   |
| Q2 function deep in the scripts | without | 4    | 0      | 0     | 442,114 (326,111 to 529,298) | 13.0 (12 to 14) | 116 (54 to 199) | 0.81       | –                        |
| Q2 function deep in the scripts | with    | 4    | 0      | 0     | 458,990 (364,151 to 559,401) | 13.3 (10 to 17) | 57 (51 to 64)   | 0.79       | 4 of 4                   |
| Q3 content field                | without | 3    | 0      | 0     | 303,972 (273,768 to 360,023) | 10.0 (9 to 11)  | 74 (39 to 97)   | 0.64       | –                        |
| Q3 content field                | with    | 3    | 0      | 0     | 247,224 (226,596 to 263,643) | 8.7 (7 to 10)   | 37 (32 to 40)   | 0.53       | 1 of 3                   |
| **Sum of the means**            | without | 10   | 0      | 0     | 986,106                      | 30.0            | 243             | 1.93       | –                        |
| **Sum of the means**            | with    | 10   | 0      | 0     | 937,715 (-5%)                | 29.9 (0%)       | 132 (-46%)      | 1.78 (-8%) | 6 of 10                  |

- **Tokens:** the ranges of the two setups are apart only in Q3. That is not the graph's work, because two of those three runs never called it.
- **Time:** lower with the graph in every question, but the ranges overlap in all three, and time was not part of the rule. The runs without it came first, on a busier computer, so the difference may not come from the graph.
- **Use:** six of ten runs called the graph, each of them once, and searched by hand as well. All ten spent one call on loading the tool.

## How accurate the graph is by itself

Its command line against the established answers, with no agent involved. "Direct users" is `callers`, "reach" is `impact` at its default depth, "tests" is `affected`.

| Question | What was asked                                      | `.ts` missed | `.ts` wrong | `.astro` missed | `.astro` wrong |
| -------- | --------------------------------------------------- | ------------ | ----------- | --------------- | -------------- |
| Q1       | Direct users of `byId`                              | 1 of 1       | 2           | 3 of 3          | 4              |
| Q1       | Direct users of `collections`, the object around it | 1 of 1       | 2           | 0 of 3          | 1              |
| Q1       | Reach of `collections`                              | 1 of 2       | 0           | 0 of 7          | 0              |
| Q1       | Tests for the changed file                          | 0 of 2       | 2           | –               | –              |
| Q2       | Direct users of `normaliseRoot`                     | 0 of 4       | 0           | –               | –              |
| Q2       | Reach of `normaliseRoot`                            | 0 of 6       | 2           | –               | –              |
| Q2       | Tests for the changed file                          | 0 of 6       | 4           | –               | –              |
| Q3       | Direct users of the field `menu`                    | –            | –           | 4 of 4          | 0              |
| Q3       | Reach of the field `menu`                           | –            | –           | 7 of 7          | 0              |

- **Plain functions: good.** Q2 is the case it is made for. It found every file to edit and every test, plus tests that import the module and never reach the function.
- **A function inside a function: the wrong one.** For `byId` it knows only the exported sort helper of the same name, and lists the users of that one. Asked about the object around it, it finds the right components.
- **A field of a content collection: nothing.** Fields are not in the graph, and content fields are what this site's templates mostly read.
- **Reach in `.astro`: good at the default depth.** At depth 10 it names every page, because every page has the header and the footer: 11 wrong routes in Q1.
- **One false link:** for Q2 it lists `test/contentIntegrity.test.ts`, which has no connection to the changed file.

## What it would cost here

- **Install:** 140 more packages. `node_modules` grows from 485 to 694 MB, in every checkout and every CI run.
- **Advisories:** six new ones among the development tools (five moderate, one low), all under this package. None reaches the site.
- **Install policy:** one of the new packages has an install script, so pnpm 11 stops the install until `allowBuilds` names it.
- **Index:** 156 files, 9 MB, about 17 seconds, by hand in every new checkout or worktree. Only files that git tracks were in it.
- **Start:** 4 to 6 seconds in every agent session.
- **Tools:** the server shows agents one tool, `spannercg_explore`. It hides the ones for callers and reach in a repository under 500 files.
- **A trap with `pnpm exec`:** when `node_modules` is older than the manifest, pnpm runs an install before the server starts, prints into the stream the agent reads and runs this repository's `postinstall`. The tested setup switches that off with `--config.verify-deps-before-run=false`.
- **Network:** no connection was open while the server answered five questions, with its release check switched off.
- **The site:** all 163 built files are identical with and without the package.

| Agent tool         | Would get it                                  | Checked          |
| ------------------ | --------------------------------------------- | ---------------- |
| Claude Code        | yes, `.mcp.json`                              | yes, in the runs |
| Cursor             | yes, `.cursor/mcp.json`                       | not started      |
| Copilot in VS Code | yes, `.vscode/mcp.json`                       | not started      |
| Gemini CLI         | yes, `.gemini/settings.json`                  | not started      |
| Codex              | yes, `.codex/config.toml`                     | not started      |
| Grok               | unknown: no file of its own here              | no               |
| Antigravity        | no: its server list exists only at user level | no               |

## How it was measured

The questions, the answers, the scoring and the rule were written and hashed before the first run.

- **Q1:** `collections.byId` in `src/utils/collections.ts` answers a plain object instead of a `Map`. 4 files to edit, 7 routes and 2 tests to re-check. Two routes import another `byId`, which is a trap.
- **Q2:** `normaliseRoot` in `scripts/lib/checkout-root.ts` returns an object. 4 files to edit, 6 tests to re-check, some reached through two other files. Three more tests import the module and never reach the function.
- **Q3:** the field `menu` of the categories, and only of the categories, gets a new name. 4 files to edit, 7 routes to re-check. Two other collections have a `menu` too, and one use sits behind `as any`, where the type check is silent.

The answers came from making each change and undoing it: type errors, a log line in the function while the unit tests ran, markers searched in the 56 built pages, and a search by hand. SpannerCG was not used for them.

- **Runs:** headless Claude Code, read-only, the same prompts and settings in both setups, first without and then with SpannerCG. The only server was SpannerCG, and only in the second setup.
- **Count:** 23 runs. Three of the first setup were killed when the session that controlled them was cut off; they have no result and were repeated. That left one extra run per setup for Q2 instead of the planned three.
- **Total tokens** include what was read from and written to the cache. The 20 finished runs cost 12.74 USD.
- **The rule:** merge only if SpannerCG finds real dependencies that the other runs miss and adds no wrong ones, or if the accuracy is the same with at least 25% fewer tokens or tool calls. Overlapping ranges count as no difference.
- **No run saw the answers:** checked in all 20 transcripts.

## Limits

- The runs without the graph were perfect, so a gain in accuracy could not show. That is also the finding: at this size there was nothing to gain on questions of this kind.
- Three or four runs per cell show large effects only.
- Read-only questions, one model, one agent tool.
- The setup with the graph also had one line in `AGENTS.md` that tells agents to ask it first.

**When to look again:** when the code passes 500 files, where SpannerCG shows its other tools, or when agents start to miss dependencies in real work.
