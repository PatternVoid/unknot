import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { score } from '../src/score.ts';

const here = dirname(fileURLToPath(import.meta.url));
const MIN_FILES = 200;
const records = readdirSync(join(here, 'results')).map((name) => JSON.parse(readFileSync(join(here, 'results', name), 'utf8')));
const scanned = records.filter((r) => !r.error);
const ranked = scanned
  .filter((r) => r.files >= MIN_FILES)
  .map((r) => {
    const count = (...rules) => r.findings.filter((f) => rules.includes(f.rule)).length;
    return { ...r, graded: score(r.findings, r.files), cycles: count('module-cycle', 'import-cycle'), tangles: count('tangle'), leaks: count('field-leak'), drilling: count('prop-drilling'), shape: count('long-file', 'wide-directory') };
  })
  .sort((a, b) => a.graded.knots - b.graded.knots);

const stars = (n) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));
const row = (r, place) => `| ${place} | ${r.graded.grade} | [${r.repo}](https://github.com/${r.repo}) | ${stars(r.stars)} | ${r.files.toLocaleString('en-US')} | ${r.graded.knots.toFixed(1)} | ${r.cycles} | ${r.tangles} | ${r.leaks} | ${r.drilling} | ${r.shape} | \`${r.commit.slice(0, 7)}\` |`;
const head = '| # | Grade | Repository | Stars | Files | Knots / 1000 files | Cycles | Tangles | Field leaks | Prop drilling | Long files, wide folders | Commit |\n|---|---|---|---|---|---|---|---|---|---|---|---|';
const grades = ['A', 'B', 'C', 'D', 'F'].map((grade) => `${grade}: ${ranked.filter((r) => r.graded.grade === grade).length}`).join(' · ');
const totalFiles = scanned.reduce((sum, r) => sum + r.files, 0);
const totalFindings = scanned.reduce((sum, r) => sum + r.findings.length, 0);
const day = scanned.map((r) => r.measuredAt.slice(0, 10)).sort().at(-1);

const text = `# The unknot leaderboard

${scanned.length} of the most starred TypeScript repositories of the AI ecosystem, read by \`unknot\` with zero configuration on ${day}: ${totalFiles.toLocaleString('en-US')} source files, ${totalFindings.toLocaleString('en-US')} structural findings.

A knot is a place where the structure of the code works against the next change: folders that import each other, classes that reach into each other's state, wrappers that wrap nothing, props carried through components that never use them. The score is knots per 1000 source files, weighted by how hard each kind is to undo. Lower is better.

Grades: ${grades}

## The 15 cleanest

${head}
${ranked.slice(0, 15).map((r, i) => row(r, i + 1)).join('\n')}

## The 15 knottiest

${head}
${ranked.slice(-15).reverse().map((r, i) => row(r, ranked.length - i)).join('\n')}

## Everyone

<details><summary>All ${ranked.length} repositories</summary>

${head}
${ranked.map((r, i) => row(r, i + 1)).join('\n')}

</details>

## How it was measured

- The list: GitHub search for TypeScript repositories under the topics ai, llm, agents, ai-agents, agent, mcp, claude, claude-code, openai and chatgpt, pushed since May 2026, not archived, not forks, the top ${records.length} by stars. The list is in [bench/repos.json](bench/repos.json).
- Each repository is cloned at the commit in the table and read with \`unknot --all --format json\`: default rules, default thresholds, no configuration file.
- Weights: module cycle 5; import cycle, tangle, field leak, forwardRef 3; wide injection, shallow module, prop drilling 2; long file, wide directory 1.
- One design decision counts once. Field leaks count once per class, prop drilling once per component it starts in, and tangles as the number of hub classes that explain them: a god object tangled with 27 services is one knot, not 27. A pair already reported as forwardRef is not counted again as a tangle.
- The score divides by the number of files plus 300, so a handful of findings in a small project does not sink it.
- Only hand-written product source is read: tests, generated files, vendored code, examples, demos and benchmarks are left out.
- Grades: A up to 18 knots per 1000 files, B up to 27, C up to 36, D up to 48, F above. Repositories under ${MIN_FILES} source files are scanned and left out of the ranking.
- Every finding with its files and lines is in [bench/results/](bench/results).
- Checked by hand, twice. Independent reviewers verified 260 findings line by line against the source: 95 from 8 repositories across the ranking, then 165 from the 10 lowest-graded ones. Every cause of a miss became a rule fix with a test, and all ${scanned.length} repositories were measured again at the same commits. The rules added in 0.1.3 (\`duplicate-type\`, \`shared-state\`, \`wide-component\`) went through the same check on 46 findings before release. The samples and every verdict are in [bench/audit/](bench/audit).
- The grade counts the ten rules the ranking started with, so grades stay comparable between versions; the three newer rules are reported in every scan.

Run it yourself:

\`\`\`bash
node bench/run.mjs          # clone, scan, write results/
node bench/leaderboard.mjs  # write this file
\`\`\`

Your own repository:

\`\`\`bash
npx unknot --score
\`\`\`
`;
writeFileSync(resolve(here, '..', 'LEADERBOARD.md'), text);

const badge = (grade) => `![${grade}](https://img.shields.io/badge/-${grade}-${{ A: '2ea043', B: '56a64b', C: 'bf8700', D: 'bc4c00', F: 'cf222e' }[grade]}?style=flat-square)`;
const place = new Map(ranked.map((r, i) => [r.repo, i + 1]));
const famous = [...ranked].sort((a, b) => b.stars - a.stars).slice(0, 15);
const famousRow = (r) => `| ${badge(r.graded.grade)} | [${r.repo}](https://github.com/${r.repo}) | ${stars(r.stars)} | ${r.files.toLocaleString('en-US')} | ${r.graded.knots.toFixed(1)} | ${place.get(r.repo)} of ${ranked.length} |`;
const count = (grade) => ranked.filter((r) => r.graded.grade === grade).length;
const first = ranked[0];
const last = ranked.at(-1);
const block = `<!-- leaderboard:start -->
We ran \`unknot\` with zero configuration over the **${ranked.length} most starred TypeScript repositories of the AI ecosystem**: ${totalFiles.toLocaleString('en-US')} source files, ${totalFindings.toLocaleString('en-US')} structural findings, every one published with its file and line.

| Grade | ${badge('A')} | ${badge('B')} | ${badge('C')} | ${badge('D')} | ${badge('F')} |
|---|---|---|---|---|---|
| Repositories | ${count('A')} | ${count('B')} | ${count('C')} | ${count('D')} | ${count('F')} |

The 15 most starred of them, and where each one stands:

| Grade | Repository | Stars | Files | Knots / 1000 files | Rank |
|---|---|---|---|---|---|
${famous.map(famousRow).join('\n')}

Cleanest of all: [${first.repo}](https://github.com/${first.repo}) at ${first.graded.knots.toFixed(1)} knots per 1000 files. Knottiest: [${last.repo}](https://github.com/${last.repo}) at ${last.graded.knots.toFixed(1)}.

**[Full leaderboard: all ${ranked.length} repositories, the method and every finding →](LEADERBOARD.md)**
<!-- leaderboard:end -->`;
const readmePath = resolve(here, '..', 'README.md');
const readme = readFileSync(readmePath, 'utf8');
const marked = /<!-- leaderboard:start -->[\s\S]*<!-- leaderboard:end -->/;
if (!marked.test(readme)) throw new Error('README.md has no leaderboard markers');
writeFileSync(readmePath, readme.replace(marked, () => block));
console.log(`ranked ${ranked.length} of ${scanned.length} scanned (${records.length - scanned.length} failed), grades ${grades}`);
