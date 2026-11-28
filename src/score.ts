import type { Finding } from './rules/types.ts';

export const WEIGHTS: Record<string, number> = {
  'module-cycle': 5,
  'import-cycle': 3,
  tangle: 3,
  'field-leak': 3,
  'shared-state': 0,
  'forward-ref': 3,
  'wide-injection': 2,
  'shallow-module': 2,
  'prop-drilling': 2,
  'wide-component': 0,
  'duplicate-type': 0,
  'long-file': 1,
  'wide-directory': 1,
};

const PRIOR_FILES = 300;
const GRADES: [string, number, string][] = [
  ['A', 18, 'brightgreen'],
  ['B', 27, 'green'],
  ['C', 36, 'yellow'],
  ['D', 48, 'orange'],
  ['F', Infinity, 'red'],
];

export interface Score {
  grade: string;
  knots: number;
  findings: number;
  files: number;
}

const classOf = (side: string) => side.slice(side.indexOf('#') + 1);

function hubs(pairs: [string, string][]): number {
  let left = pairs;
  let count = 0;
  while (left.length) {
    const degree = new Map<string, number>();
    for (const pair of left) for (const side of pair) degree.set(side, (degree.get(side) ?? 0) + 1);
    const [hub] = [...degree].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]!;
    left = left.filter((pair) => !pair.includes(hub));
    count++;
  }
  return count;
}

export function score(findings: Finding[], files: number): Score {
  const owner = (f: Finding) => f.key.slice(0, f.key.lastIndexOf('.'));
  const forwarded = new Set(findings.filter((f) => f.rule === 'forward-ref').map((f) => f.key.replace('->', ' ')));
  const tangled = findings.filter((f) => f.rule === 'tangle').map((f) => f.key.split(' ~ ') as [string, string]).filter(([a, b]) => !b || (!forwarded.has(`${a} ${classOf(b)}`) && !forwarded.has(`${b} ${classOf(a)}`)));
  const counted = new Map(findings.filter((f) => f.rule !== 'tangle').map((f) => [f.rule === 'field-leak' || f.rule === 'prop-drilling' ? `${f.rule} ${owner(f)}` : `${f.rule} ${f.key}`, f.rule]));
  const weight = [...counted.values()].reduce((sum, rule) => sum + (WEIGHTS[rule] ?? 1), 0) + hubs(tangled) * WEIGHTS.tangle!;
  const knots = Math.round((weight / (files + PRIOR_FILES)) * 10000) / 10;
  const grade = GRADES.find(([, limit]) => knots <= limit)![0];
  return { grade, knots, findings: findings.length, files };
}

export function scoreLine(s: Score): string {
  return `unknot score: ${s.grade}  ${s.knots} knots per 1000 files (${s.findings} findings in ${s.files} files)`;
}

export function badge(s: Score): string {
  const color = GRADES.find(([grade]) => grade === s.grade)![2];
  return `[![unknot: ${s.grade}](https://img.shields.io/badge/unknot-${s.grade}-${color})](https://github.com/PatternVoid/unknot)`;
}
