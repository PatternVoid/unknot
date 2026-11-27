---
name: score
description: Grade the structure of a TypeScript or JavaScript codebase from A to F with unknot, in knots per 1000 files, and compare it with the public leaderboard of popular AI repositories. Use when asked how clean, tangled or well structured a codebase is, for an architecture score or grade, or for an unknot badge.
argument-hint: "[dir]"
allowed-tools: Bash(npx --yes unknot@0.1.1:*)
---

# Grade the codebase

```bash
npx --yes unknot@0.1.1 $ARGUMENTS --score
```

The line looks like `unknot score: B  24.6 knots per 1000 files (38 findings in 1808 files)`. Known debt counts too: the grade describes the whole codebase, not only what is new.

Grades: A up to 18 knots per 1000 files, B up to 27, C up to 36, D up to 48, F above. The same scale ranks the most starred TypeScript repositories of the AI ecosystem: https://github.com/PatternVoid/unknot/blob/main/LEADERBOARD.md

Tell the user the grade, the number, and what drives it. To see the drivers run `npx --yes unknot@0.1.1 $ARGUMENTS --all` and group the findings by rule: cycles and tangles weigh the most, long files and wide folders the least.

For a README badge:

```bash
npx --yes unknot@0.1.1 $ARGUMENTS --badge
```
