import fs from 'node:fs';
import type { Finding } from './rules/types.ts';
import { SEPARATOR } from './rules/types.ts';

export const ALLOW_FILE = '.unknot.allow';
const FIRST_RULES = ['module-cycle', 'tangle', 'field-leak', 'shallow-module'];
const GROUP_RULES = new Set(['module-cycle', 'import-cycle', 'duplicate-type']);
export const FORMAT = 2;
const HEADER = ['# Structure debt that existed when this project adopted unknot.', '# Fixing an entry never fails the run; anything not listed here does.'];

export interface Baseline {
  exists: boolean;
  format: number;
  entries: Set<string>;
  rules: Set<string>;
}

const entryOf = (f: Finding) => `${f.rule} ${f.key}`;

export function readBaseline(file: string): Baseline {
  if (!fs.existsSync(file)) return { exists: false, format: FORMAT, entries: new Set(), rules: new Set() };
  const lines = fs.readFileSync(file, 'utf8').split('\n').map((l) => l.trim());
  const listed = lines.find((l) => l.startsWith('# rules:'));
  const format = lines.find((l) => l.startsWith('# format:'));
  return {
    exists: true,
    format: (format && Number(format.slice(9))) || 1,
    entries: new Set(lines.filter((l) => l && !l.startsWith('#'))),
    rules: new Set(listed ? listed.slice(8).trim().split(/\s+/).filter(Boolean) : FIRST_RULES),
  };
}

export function writeBaseline(file: string, findings: Finding[], rules: string[]) {
  const body = [...new Set(findings.map(entryOf))].sort();
  fs.writeFileSync(file, [...HEADER, `# format: ${FORMAT}`, `# rules: ${[...rules].sort().join(' ')}`, ...body].join('\n') + '\n');
}

export interface Verdict {
  fresh: Finding[];
  known: Finding[];
  unadopted: Finding[];
  fixed: string[];
}

const folderOf = (file: string) => (file.includes('/') ? file.slice(0, file.lastIndexOf('/')) : '.');
const within = (dir: string, folder: string) => dir === folder || dir.startsWith(folder + '/');
const apart = (a: string, b: string) => a !== '.' && b !== '.' && !within(a, b) && !within(b, a);

export function judge(findings: Finding[], baseline: Baseline, active: string[]): Verdict {
  const groups = [...baseline.entries].filter((e) => GROUP_RULES.has(e.slice(0, e.indexOf(' ')))).map((e) => ({ entry: e, rule: e.slice(0, e.indexOf(' ')), members: new Set(e.slice(e.indexOf(' ') + 1).split(SEPARATOR)) }));
  const matched = new Set<string>();
  const live = new Set(findings.filter((f) => f.rule === 'module-cycle').map((f) => (baseline.entries.has(entryOf(f)) ? entryOf(f) : groups.find((g) => g.rule === 'module-cycle' && f.key.split(SEPARATOR).every((m) => g.members.has(m)))?.entry)));
  const verdict: Verdict = { fresh: [], known: [], unadopted: [], fixed: [] };
  for (const f of findings) {
    const entry = entryOf(f);
    const members = f.key.split(SEPARATOR);
    const subset = GROUP_RULES.has(f.rule) ? groups.find((g) => g.rule === f.rule && members.every((m) => g.members.has(m))) : undefined;
    const inside = f.rule === 'import-cycle' ? groups.find((g) => g.rule === 'module-cycle' && members.every((m) => [...g.members].some((folder) => within(folderOf(m), folder)))) : undefined;
    const spread = members.some((a) => members.some((b) => apart(folderOf(a), folderOf(b))));
    const cover = baseline.entries.has(entry) ? entry : (subset ?? (inside && spread && !live.has(inside.entry) ? inside : undefined))?.entry;
    if (cover) {
      matched.add(cover);
      verdict.known.push(f);
    } else if (baseline.exists && (!baseline.rules.has(f.rule) || baseline.format < FORMAT)) verdict.unadopted.push(f);
    else verdict.fresh.push(f);
  }
  verdict.fixed = [...baseline.entries].filter((e) => !matched.has(e) && active.includes(e.slice(0, e.indexOf(' '))));
  return verdict;
}
