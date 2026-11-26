import type { Finding } from './rules/types.ts';

export const WEIGHTS: Record<string, number> = {
  'module-cycle': 5,
  'import-cycle': 3,
  tangle: 3,
  'field-leak': 3,
  'forward-ref': 3,
  'wide-injection': 2,
  'shallow-module': 2,
  'prop-drilling': 2,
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

export function score(findings: Finding[], files: number): Score {
  const counted = new Map(findings.map((f) => [f.rule === 'field-leak' ? `${f.rule} ${f.key.slice(0, f.key.lastIndexOf('.'))}` : `${f.rule} ${f.key}`, f.rule]));
  const weight = [...counted.values()].reduce((sum, rule) => sum + (WEIGHTS[rule] ?? 1), 0);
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
