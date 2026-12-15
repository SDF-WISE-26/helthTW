<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->

## Project Docs

| Path                                             | Content                                                                                                                                                                                                                                                    |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`docs/workflow.md`](docs/workflow.md)           | Branches, commits, PRs, automated checks                                                                                                                                                                                                                   |
| [`docs/decisions/`](docs/decisions/)             | Decisions with reasons, one file each, the name says the topic. Before changing an area or choosing a tool or pattern, list the folder and read only the files that fit the task. Skip them for brainstorming. If one is superseded, follow its successor. |
| [`docs/specs/`](docs/specs/)                     | What each area must do, one file per area (e.g. `frontend.md`)                                                                                                                                                                                             |
| [`docs/design-system.md`](docs/design-system.md) | How screens are built: tokens, patterns, rules. Read before any frontend UI work                                                                                                                                                                           |
| [`docs/deployment.md`](docs/deployment.md)       | The HTW VMs: operations, rollback, setup from scratch                                                                                                                                                                                                      |

## Project Rules

- Branches: `feature/<ticket>`, `bug/<ticket>` or `hotfix/<ticket>`, ticket number only. Without a ticket: `doku/<name>` (may merge to `main`) and `experiment/<name>` (must not).
- Commits and PR titles follow Conventional Commits: `<type>(<scope>): <description>`. The scope is required, lowercase (e.g. `frontend`, `backend`, `db`, `repo`). Allowed types: `feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert`.
- PRs keep their commit history and are squash-merged.
- Frontend code is grouped by area in `apps/frontend/src/features/<area>/`, routes stay thin (decision 0013).
- Frontend UI: build screens from `components/patterns/` and `components/ui/`, never style past them (`docs/design-system.md`). Inspect visible changes in the browser at 390px in light and dark mode. Attach both screenshots to the PR.

## Maintaining Docs

- Keep everything as short as possible. New files only if the content fits nowhere else.
- Changes to `docs/` go through PRs like code.
- `decisions/`: when a discussion ends in a decision that is expensive to reverse, suggest recording it. One file per decision, `<YYYY-MM-DD>-<topic>.md` with an English topic. Structure: `# Title`, then bullets **Status** (proposed, accepted or superseded by `<file name>`) · **Date** · **Involved** · **Ref**, then **Decision**, **Why**, **Rejected**, optionally **Caution**. Accepted on merge. Never rewrite one: add a new file and set the old one's status to "superseded by `<file name>`".
- `specs/`: describe _what_ an area must do, not how it looks or is built.
- `workflow.md`: update in the same PR when hooks or pipelines change.
