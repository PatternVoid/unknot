# unknot

[![ci](https://github.com/PatternVoid/unknot/actions/workflows/ci.yml/badge.svg)](https://github.com/PatternVoid/unknot/actions/workflows/ci.yml) [![npm](https://img.shields.io/npm/v/unknot)](https://www.npmjs.com/package/unknot) [![unknot: A](https://img.shields.io/badge/unknot-A-brightgreen)](LEADERBOARD.md) [![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**Your agent ties knots. unknot finds them and makes the agent untie them.**

Agents write code that compiles, passes tests and still ties itself up: folders that import each other, services that reach into each other's state, wrappers that wrap nothing, props carried through five components. No test fails and no linter complains, because none of it lives in one file. `unknot` reads the whole project with the TypeScript compiler, builds the real dependency graph, and stops the agent the moment a new knot appears.

```bash
npx unknot init
```

One command: today's knots are recorded as known debt, Claude Code gets a Stop hook, your `AGENTS.md` gets the rules. From this turn on the agent cannot finish with a new knot in the code.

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

Every finding names the exact files and lines and says which way the fix goes. A cycle of fourteen folders becomes "remove these four imports".

## How knotted is your codebase

```bash
npx unknot --score
```

```text
unknot score: B  24.6 knots per 1000 files (38 findings in 1808 files)
```

A grade from A to F, measured the same way as **[the leaderboard](LEADERBOARD.md)**: the most starred TypeScript repositories of the AI ecosystem, ranked by the knots in their code. Put yours next to them:

```bash
npx unknot --badge
```

```markdown
[![unknot: B](https://img.shields.io/badge/unknot-B-green)](https://github.com/PatternVoid/unknot)
```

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
