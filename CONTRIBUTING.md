# Contributing

Development runs the TypeScript sources directly, so it needs Node 22.18 or newer. The published package is compiled and runs on Node 20.11+.

```bash
npm install
npm run check
```

`npm run check` runs the type check, the tests and unknot on its own source. All three pass before a pull request is merged.

## A new rule

A rule earns its place when what it reports is a real structural problem every time. Before you open a pull request, run the rule on two or three real codebases and read every finding.

1. Collect the facts the rule needs in `src/model.ts`.
2. Add the rule to a file in `src/rules/` with its `id`, `scope`, `summary` and `fix`, and register it in `src/rules/index.ts`.
3. Add a fixture under `test/sample/src/` that the rule reports, and one it must leave alone.
4. Add the rule to the table in `README.md` and to `CHANGELOG.md`.

Thresholds live in the rule's `options` with their defaults and are read with `limit(config, rule, name)` from `src/rules/types.ts`, never constants buried in the rule.

## A new framework

Component formats live in `src/sfc.ts`: return the script of the file with every other character blanked, so line numbers stay true. Framework-specific facts belong in `src/model.ts`, the rule in `src/rules/`.

## Style

No comments in code: names and small functions carry the meaning. Messages say what was found and where, in plain words.
