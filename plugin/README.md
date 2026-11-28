# unknot for Claude Code

Architecture guard for TypeScript and JavaScript code written with AI agents. The plugin keeps Claude from finishing a turn with a new structural knot in the code: folders that import each other, classes that reach into each other's state, wrappers that wrap nothing, props carried through components that never use them. No test and no file-level linter catches these, because none of them lives in one file.

![unknot](icon.png)

## What you get

| Component | What it does |
|---|---|
| Stop hook | After a turn that changed source files it runs the `unknot` linter on the project. With a new knot in the code Claude gets the report, with exact files and lines, and keeps working until the structure is clean. |
| `/unknot:untie` | The skill Claude follows to fix each of the 13 kinds of finding from first principles instead of moving code around to hide it. |
| `/unknot:check` | Runs the report on demand. `--all` shows the known debt too. |
| `/unknot:score` | Grades the codebase from A to F in knots per 1000 files, on the same scale as the public leaderboard of popular AI repositories. |

The 13 rules: `module-cycle`, `import-cycle`, `tangle`, `field-leak`, `shared-state`, `shallow-module`, `wide-injection`, `forward-ref`, `prop-drilling`, `wide-component`, `duplicate-type`, `wide-directory`, `long-file`. They work on TypeScript, JavaScript, NestJS, Angular, React, Preact, Solid, Vue, Svelte and Astro, with zero configuration.

## How it behaves

The hook runs only when source files changed since the last clean run, checks the nearest folder with a `.unknot.allow` or `.unknot.json` (the repository root otherwise) and skips a tree it has already passed. On the first run in a project it records the knots that already exist in `.unknot.allow`, so only new ones stop a turn. Old debt never fails anything.

## What the plugin runs, reads and writes

- It runs the open-source npm package [`unknot`](https://www.npmjs.com/package/unknot), pinned to an exact version, through `npx`. The first run downloads that package and its one dependency, `typescript`, from the npm registry.
- It reads the source files of the project you are working in and runs read-only `git` commands (`status`, `diff`, `log`, `rev-parse`) to see what changed.
- It writes `.unknot.allow` in the project (the recorded debt) and a small state file in the operating system's temporary folder, so an unchanged tree is not checked twice.
- It sends nothing anywhere. No telemetry, no network calls besides the npm download, no credentials, no account.

## Requirements

Node.js 20.11 or newer and `git`.

## Links

Documentation, the full rule reference and the leaderboard: https://github.com/PatternVoid/unknot

Issues: https://github.com/PatternVoid/unknot/issues

License: MIT
