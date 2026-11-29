import { plural, type Finding } from './rules/types.ts';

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

const CYCLE_FOLDER = 0.5;
const PRIOR_FILES = 300;
const MIN_FILES = 50;
const UNGRADED = 'n/a';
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
  const cost = (f: Finding) => (WEIGHTS[f.rule] ?? 1) + (f.rule === 'module-cycle' ? (f.key.split(' <-> ').length - 2) * CYCLE_FOLDER : 0);
  const counted = new Map(findings.filter((f) => f.rule !== 'tangle' && !f.part).map((f) => [f.rule === 'field-leak' || f.rule === 'prop-drilling' ? `${f.rule} ${owner(f)}` : `${f.rule} ${f.key}`, cost(f)]));
  const weight = [...counted.values()].reduce((sum, points) => sum + points, 0) + hubs(tangled) * WEIGHTS.tangle!;
  const knots = Math.round((weight / (files + PRIOR_FILES)) * 10000) / 10;
  const grade = files < MIN_FILES ? UNGRADED : GRADES.find(([, limit]) => knots <= limit)![0];
  return { grade, knots, findings: findings.length, files };
}

export function scoreLine(s: Score): string {
  const counted = `${plural(s.findings, 'finding', 'findings')} in ${plural(s.files, 'file', 'files')}`;
  if (s.grade === UNGRADED) return `unknot score: not graded, fewer than ${MIN_FILES} source files (${counted})`;
  return `unknot score: ${s.grade}  knot index ${s.knots} (${counted})`;
}

export function badge(s: Score): string {
  const color = GRADES.find(([grade]) => grade === s.grade)?.[2] ?? 'lightgrey';
  return `[![unknot: ${s.grade}](https://img.shields.io/badge/unknot-${encodeURIComponent(s.grade)}-${color})](https://github.com/PatternVoid/unknot)`;
}
