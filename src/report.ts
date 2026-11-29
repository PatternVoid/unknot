import type { Verdict } from './allow.ts';
import { describe, plural, type Finding, type Rule } from './rules/types.ts';

export type Format = 'text' | 'json' | 'sarif' | 'github';
export const FORMATS: Format[] = ['text', 'json', 'sarif', 'github'];

const paint = (on: boolean) => (on ? (c: number, s: string) => `\u001b[${c}m${s}\u001b[0m` : (_: number, s: string) => s);

function place(at: string) {
  const m = /^(.*?):(\d+)$/.exec(at);
  return m ? { file: m[1]!, line: Number(m[2]) } : { file: at, line: 1 };
}

function block(f: Finding, label: string, tint: number, color: ReturnType<typeof paint>) {
  return [`${color(tint, `${label}[${f.rule}]`)}: ${f.title}`, `  --> ${f.at}`, ...f.notes.map((n) => `  = note: ${n}`), ...f.body.map((b) => `    ${b}`), ''].join('\n');
}

export interface Summary {
  files: number;
  seconds: number;
  showKnown: boolean;
  tty: boolean;
  notes: string[];
  unresolved: number;
  outdated: boolean;
}

export function render(format: Format, verdict: Verdict, rules: Rule[], summary: Summary): string {
  if (format === 'json') {
    const tag = (list: Finding[], status: string) => list.map((f) => ({ ...f, status }));
    return JSON.stringify({ files: summary.files, unresolved: summary.unresolved, ...(summary.outdated ? { baseline: 'outdated' } : {}), findings: [...tag(verdict.fresh, 'new'), ...tag(verdict.unadopted, summary.outdated ? 'not-in-baseline' : 'new-rule'), ...tag(verdict.known, 'allowed')], fixed: verdict.fixed }, null, 2);
  }
  if (format === 'sarif') {
    const result = (f: Finding, level: string) => ({
      ruleId: f.rule,
      level,
      message: { text: [f.title, ...f.notes, ...f.body].join('\n') },
      partialFingerprints: { unknot: `${f.rule} ${f.key}` },
      locations: [{ physicalLocation: { artifactLocation: { uri: place(f.at).file }, region: { startLine: place(f.at).line } } }],
    });
    return JSON.stringify(
      {
        $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
        version: '2.1.0',
        runs: [
          {
            tool: { driver: { name: 'unknot', rules: rules.map((r) => ({ id: r.id, shortDescription: { text: describe(r, {}) }, help: { text: r.fix } })) } },
            results: [...verdict.fresh.map((f) => result(f, 'error')), ...verdict.unadopted.map((f) => result(f, 'warning'))],
          },
        ],
      },
      null,
      2,
    );
  }
  if (format === 'github') {
    const escape = (s: string) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
    const property = (s: string) => escape(s).replace(/:/g, '%3A').replace(/,/g, '%2C');
    const line = (f: Finding, level: string) => `::${level} file=${property(place(f.at).file)},line=${place(f.at).line},title=unknot ${f.rule}::${escape([f.title, ...f.notes, ...f.body].join('\n'))}`;
    return [...verdict.fresh.map((f) => line(f, 'error')), ...verdict.unadopted.map((f) => line(f, 'warning')), tail(verdict, summary)].join('\n');
  }
  const color = paint(summary.tty);
  return [
    ...verdict.fresh.map((f) => block(f, 'error', 31, color)),
    ...verdict.unadopted.map((f) => block(f, summary.outdated ? 'not-in-baseline' : 'new-rule', 36, color)),
    ...(summary.showKnown ? verdict.known.map((f) => block(f, 'allowed', 33, color)) : []),
    tail(verdict, summary),
  ].join('\n');
}

function tail(verdict: Verdict, summary: Summary) {
  const byRule = new Map<string, number>();
  for (const f of verdict.fresh) byRule.set(f.rule, (byRule.get(f.rule) ?? 0) + 1);
  const detail = [...byRule].map(([r, n]) => `${r} ${n}`).join(', ');
  return [
    `unknot: ${summary.files} files in ${summary.seconds.toFixed(1)}s, ${verdict.fresh.length} new${detail ? ` (${detail})` : ''}${summary.outdated && verdict.unadopted.length ? `, ${verdict.unadopted.length} not in the baseline` : ''}, ${verdict.known.length} allowed`,
    ...(verdict.unadopted.length && !summary.outdated ? [`unknot: ${verdict.unadopted.length} from rules added since the baseline was written; \`unknot --adopt\` records them as debt`] : []),
    ...(verdict.fixed.length ? [`unknot: ${plural(verdict.fixed.length, 'allowed entry is', 'allowed entries are')} fixed; \`unknot --update-allow\` drops ${verdict.fixed.length === 1 ? 'it' : 'them'}`] : []),
    ...summary.notes,
  ].join('\n');
}
