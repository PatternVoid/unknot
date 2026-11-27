# unknot

[![ci](https://github.com/PatternVoid/unknot/actions/workflows/ci.yml/badge.svg)](https://github.com/PatternVoid/unknot/actions/workflows/ci.yml) [![npm](https://img.shields.io/npm/v/unknot)](https://www.npmjs.com/package/unknot) [![leaderboard](https://img.shields.io/badge/leaderboard-104_AI_repos_graded-blueviolet)](#the-leaderboard) [![unknot: A](https://img.shields.io/badge/unknot-A-brightgreen)](LEADERBOARD.md) [![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**Your agent ties knots. unknot finds them and makes the agent untie them.**

`unknot` is an architecture linter for TypeScript and JavaScript projects written with AI agents. It reads the whole project through the TypeScript compiler, finds the structural knots that no test and no ordinary linter catches, grades the codebase from A to F, and plugs into Claude Code, Codex, Cursor and CI so the agent cannot finish a task with a new knot.

- **Finds** folders that import each other, classes that reach into each other's state, wrappers that wrap nothing, props carried through components that never use them.
- **Grades** any repository from A to F with one command, on the same scale as the leaderboard below.
- **Guards** the code from now on: today's knots are recorded as known debt, only new ones fail.

```bash
npx unknot --score   # grade your repository
npx unknot init      # make your agent keep it clean
```

[The leaderboard](#the-leaderboard) · [What a knot looks like](#what-a-knot-looks-like) · [The rules](#the-knots) · [Claude Code hook](#claude-code) · [CI](#ci)

## The leaderboard

How knotted is the code of the AI ecosystem? Same rules and thresholds for everyone, no configuration, every finding published.

<!-- leaderboard:start -->
**104 of the most starred TypeScript repositories of the AI ecosystem**, 425,772 source files, read by `unknot` with zero configuration on 2026-11-26. Grades A: 16 · B: 25 · C: 28 · D: 19 · F: 16.

### The 10 cleanest

| # | | Repository | Stars | Knots / 1000 files |
|---|---|---|---|---|
| 1 | ![A](https://img.shields.io/badge/-A-brightgreen) | [Egonex-AI/Understand-Anything](https://github.com/Egonex-AI/Understand-Anything) | 95k | 2.0 |
| 2 | ![A](https://img.shields.io/badge/-A-brightgreen) | [thesysdev/openui](https://github.com/thesysdev/openui) | 16k | 7.2 |
| 3 | ![A](https://img.shields.io/badge/-A-brightgreen) | [corsairdev/corsair](https://github.com/corsairdev/corsair) | 16k | 7.8 |
| 4 | ![A](https://img.shields.io/badge/-A-brightgreen) | [shadcn-ui/ui](https://github.com/shadcn-ui/ui) | 129k | 8.5 |
| 5 | ![A](https://img.shields.io/badge/-A-brightgreen) | [yamadashy/repomix](https://github.com/yamadashy/repomix) | 29k | 9.2 |
| 6 | ![A](https://img.shields.io/badge/-A-brightgreen) | [millionco/react-doctor](https://github.com/millionco/react-doctor) | 15k | 10.7 |
| 7 | ![A](https://img.shields.io/badge/-A-brightgreen) | [vercel/ai](https://github.com/vercel/ai) | 28k | 11.8 |
| 8 | ![A](https://img.shields.io/badge/-A-brightgreen) | [ahmedkhaleel2004/gitdiagram](https://github.com/ahmedkhaleel2004/gitdiagram) | 19k | 13.6 |
| 9 | ![A](https://img.shields.io/badge/-A-brightgreen) | [botpress/botpress](https://github.com/botpress/botpress) | 15k | 13.6 |
| 10 | ![A](https://img.shields.io/badge/-A-brightgreen) | [openclaw/openclaw](https://github.com/openclaw/openclaw) | 395k | 13.7 |

### The 10 knottiest

| # | | Repository | Stars | Knots / 1000 files |
|---|---|---|---|---|
| 104 | ![F](https://img.shields.io/badge/-F-red) | [teambit/bit](https://github.com/teambit/bit) | 19k | 278.9 |
| 103 | ![F](https://img.shields.io/badge/-F-red) | [siyuan-note/siyuan](https://github.com/siyuan-note/siyuan) | 47k | 140.9 |
| 102 | ![F](https://img.shields.io/badge/-F-red) | [google-gemini/gemini-cli](https://github.com/google-gemini/gemini-cli) | 109k | 102.1 |
| 101 | ![F](https://img.shields.io/badge/-F-red) | [eclipse-theia/theia](https://github.com/eclipse-theia/theia) | 22k | 85.9 |
| 100 | ![F](https://img.shields.io/badge/-F-red) | [QwenLM/qwen-code](https://github.com/QwenLM/qwen-code) | 31k | 75.1 |
| 99 | ![F](https://img.shields.io/badge/-F-red) | [OrchestratorInc/agent-orchestrator](https://github.com/OrchestratorInc/agent-orchestrator) | 15k | 69.3 |
| 98 | ![F](https://img.shields.io/badge/-F-red) | [udecode/plate](https://github.com/udecode/plate) | 17k | 64.5 |
| 97 | ![F](https://img.shields.io/badge/-F-red) | [novuhq/novu](https://github.com/novuhq/novu) | 40k | 64.4 |
| 96 | ![F](https://img.shields.io/badge/-F-red) | [leon-ai/leon](https://github.com/leon-ai/leon) | 18k | 62.6 |
| 95 | ![F](https://img.shields.io/badge/-F-red) | [getmaxun/maxun](https://github.com/getmaxun/maxun) | 19k | 61.1 |

**[See all 104 repositories, every finding and how it was measured →](LEADERBOARD.md)**
<!-- leaderboard:end -->

### Where is yours

```bash
npx unknot --score
```

```text
unknot score: B  24.6 knots per 1000 files (38 findings in 1808 files)
```

Put the grade in your README:

```bash
npx unknot --badge
```

```markdown
[![unknot: B](https://img.shields.io/badge/unknot-B-green)](https://github.com/PatternVoid/unknot)
```

## What a knot looks like

Agents write code that compiles, passes tests and still ties itself up. No test fails and no linter complains, because none of it lives in one file. `unknot` builds the real dependency graph of the project and names the exact files and lines, and which way the fix goes:

```text
error[module-cycle]: 4 modules import each other; 2 imports go against the layers
  --> src/payments/refunds.ts
  = note: upward import: src/payments/refunds.ts -> src/orders/orders.service.ts
  = note: upward import: src/common/errors.ts -> src/orders/order.dto.ts
    layers, lowest first: src/common ◀ src/payments ◀ src/shipping ◀ src/orders

error[field-leak]: `Mailer.paused` is changed outside `Mailer`: 2 files in 2 modules
  --> src/mail/mailer.service.ts:31
  = note: src/worker/worker.service.ts:58
    Mailer.paused ◀━ src/worker, src/cli

error[prop-drilling]: `locale` passes through 3 components that never use it
  --> src/ui/Shell.tsx:4
    Shell ━▶ Layout ━▶ Panel ━▶ Field

unknot: 549 files in 8.0s, 3 new (module-cycle 1, field-leak 1, prop-drilling 1), 0 allowed
```

A cycle of fourteen folders becomes "remove these four imports".

## Start

```bash
npx unknot init
```

One command: today's knots are recorded as known debt, Claude Code gets a Stop hook, your `AGENTS.md` gets the rules. From this turn on the agent cannot finish with a new knot in the code.

## Zero configuration

`npx unknot` runs with nothing installed and nothing configured. There is no architecture to describe first: the layers are read from the code itself. It finds every `tsconfig.json` in the repository, monorepos and project references included, and reads plain JavaScript projects that have none.

| Stack | Coverage |
|---|---|
| TypeScript, JavaScript | every rule, type-aware through the TypeScript compiler |
| NestJS, Angular | providers, constructor injection, `inject()`, `forwardRef` |
| React, Preact, Solid | components and props across files |
| Vue, Svelte, Astro | `<script>` and `<script setup>` blocks and frontmatter join the import graph under their own file names |
| Monorepos | workspaces, `references`, path aliases |

## The knots

| Rule | What it finds |
|---|---|
| `module-cycle` | Folders that import each other at runtime. The finding puts them in layer order and names the few imports that go upward. |
| `import-cycle` | Files that import each other in a loop no folder cycle explains: inside one module, or through a parent folder. |
| `tangle` | Two classes in different files that use each other. |
| `field-leak` | Another file assigns to a field of a class with behaviour, or mutates the collection it holds. |
| `shallow-module` | A file full of functions that only pass their own arguments to another module. |
| `wide-injection` | A class that takes more than 9 collaborators (services, not values) through its constructor or `inject()`. |
| `forward-ref` | `forwardRef()` used to silence a dependency cycle in NestJS or Angular. |
| `prop-drilling` | A prop that travels through 3 or more components that only hand it down. |
| `wide-directory` | A directory with more than 40 source files and subdirectories. Migrations and generated `components/ui` folders do not count. |
| `long-file` | A file with more than 1500 lines of code. Blank lines, comments, data tables and dictionaries are not counted. |

`npx unknot --list-rules` prints them, `npx unknot --explain <rule>` says what a rule means and how to fix it from first principles.

One idea stands behind every rule: **deep modules, narrow interfaces** (John Ousterhout, *A Philosophy of Software Design*).

The rules are precise by design. An import the compiler erases is not a dependency, and neither is a lazy `import()` or a `require()` inside a function. A class named only in a type does not tangle. Reading a field is not a leak, and neither is assigning a handler slot such as `onmessage`. A facade that does real work is not a shallow module. Value objects are not wide injections. Decorated controller methods are not wrappers. A parent folder and its children are one module. What `unknot` reports is real.

## Old knots stay, new knots do not

`unknot init` writes `.unknot.allow`: the structural debt the project has today. From then on the run fails only on **new** findings. Fixing an old entry never fails anything, and a cycle that got smaller still counts as known.

```bash
npx unknot --update-allow   # record the current state again
npx unknot --adopt          # record findings of rules added by a new version
npx unknot --all            # show the known debt too
```

## Make agents fix what they break

### Claude Code

`npx unknot init` adds this Stop hook to `.claude/settings.json`. The agent gets the report and keeps working until the structure is clean.

```json
{
  "hooks": {
    "Stop": [{ "hooks": [{ "type": "command", "command": "npx unknot hook", "timeout": 180 }] }]
  }
}
```

The hook runs only when source files changed, checks the nearest folder with a `.unknot.allow` or `.unknot.json` (the repository root otherwise), and skips a tree it has already passed.

### Codex, Cursor and every other agent

`npx unknot init` writes these rules into `AGENTS.md`:

```markdown
Run `npx unknot` before finishing a task.
A finding is fixed from first principles, not by moving code around to hide it:
which module is the lower layer, why does anyone outside need this field,
what single call would the caller want. Fix the leaks of one class together.
Never add entries to `.unknot.allow`.
```

## CI

```yaml
- run: npx unknot --format github
```

`--format github` annotates the pull request diff. `--format sarif` feeds GitHub code scanning, `--format json` feeds everything else.

| Exit code | Meaning |
|---|---|
| 0 | no new findings |
| 1 | new findings |
| 2 | usage or setup error |

## Options

```text
unknot [dir] [options]

  --update-allow     write every current finding into .unknot.allow
  --adopt            record findings of rules added since the baseline, keep the rest
  --all              show known debt too
  --score            grade the whole project from A to F, known debt included
  --badge            print a README badge with the grade
  --rule <id>        only these rules (repeat or separate with commas)
  --format <name>    text | json | sarif | github
  --json             same as --format json
  --list-rules       print every rule
  --explain <id>     what a rule means and how to fix it

unknot init [dir]    record today's debt, add the Claude Code Stop hook and the rules for agents
unknot hook          Claude Code Stop hook
```

## Configuration

Optional `.unknot.json` in the project root:

```json
{
  "projects": ["backend/tsconfig.json", "frontend/tsconfig.app.json"],
  "ignore": ["scripts/**", "src/generated/**"],
  "rules": {
    "long-file": { "max": 1000 },
    "wide-directory": { "max": 25 },
    "wide-injection": { "max": 7 },
    "prop-drilling": { "minComponents": 2 },
    "shallow-module": { "minForwards": 3 },
    "forward-ref": false
  }
}
```

Skipped on their own: test, spec, vitest, cypress and story files, folders named `test`, `tests`, `__tests__`, `__mocks__`, `testing`, `fixtures` and `e2e`, `.d.ts`, `.json`, `node_modules`, minified files and JavaScript build output. An unknown rule, option or key in `.unknot.json` is an error, not a silent no-op.

## How to untie a knot

- **Cycle.** Read the layer order in the finding. Move the piece both sides share into the lower layer, or invert the call. Remove the named upward imports and the whole cycle is gone.
- **Tangle.** One owner calls both classes; the other side receives a callback or an event and stops knowing its partner.
- **Field leak.** Ask what the outsider is trying to do and give the class a method that says it: `pause()` instead of `paused = true`.
- **Shallow module.** Call the target directly, or give the wrapper real work.
- **Prop drilling.** Let the owner of the value render the consumer as `children`, or let the consumer read a context or store.
- **Wide injection.** Group collaborators by the job they serve and split the class along those jobs.

## Develop

```bash
npm install
npm run check   # types, tests, and unknot on itself
npm run build
```

New rules and framework support are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT
