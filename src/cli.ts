import fs from 'node:fs';
import path from 'node:path';
import { ALLOW_FILE, FORMAT, judge, readBaseline, writeBaseline } from './allow.ts';
import { readConfig, SetupError } from './config.ts';
import { stopHook } from './hook.ts';
import { install } from './init.ts';
import { collect, emptyModel } from './model.ts';
import { workspace } from './packages.ts';
import { createProgram, globToRegExp, isSource, plan, sameFile } from './projects.ts';
import { FORMATS, render, type Format } from './report.ts';
import { checkRules, RULES, runRules } from './rules/index.ts';
import { describe, plural } from './rules/types.ts';
import { badge, score, scoreLine } from './score.ts';

const HELP = `unknot [dir] [options]

Architecture linter for TypeScript and JavaScript: deep modules, narrow interfaces.
Findings listed in ${ALLOW_FILE} are known debt and do not fail the run.

  --update-allow     write every current finding into ${ALLOW_FILE}
  --adopt            record findings the baseline does not know yet (new rules, older unknot), keep the rest
  --all              show known debt too
  --score            grade the whole project from A to F, known debt included
  --badge            print a README badge with the grade
  --rule <id>        only these rules (repeat or separate with commas)
  --format <name>    ${FORMATS.join(' | ')}
  --json             same as --format json
  --list-rules       print every rule
  --explain <id>     what a rule means and how to fix it
  --version, --help

unknot init [dir] record today's debt, add the Claude Code Stop hook and the rules for agents
unknot hook       Claude Code Stop hook: check the project the agent worked in

Exit code: 0 clean, 1 new findings or a baseline that needs --adopt, 2 usage or setup error.`;

interface Options {
  dir: string;
  update: boolean;
  adopt: boolean;
  all: boolean;
  score: boolean;
  badge: boolean;
  format: Format;
  rules: string[];
  explain: string | null;
  mode: 'check' | 'help' | 'version' | 'list' | 'explain' | 'hook' | 'init';
}

class UsageError extends SetupError {}

function parse(argv: string[]): Options {
  const out: Options = { dir: '.', update: false, adopt: false, all: false, score: false, badge: false, format: 'text', rules: [], explain: null, mode: 'check' };
  const dirs: string[] = [];
  if (argv[0] === 'hook' || argv[0] === 'help') return { ...out, mode: argv[0] };
  if (argv[0] === 'init') {
    if (argv.length > 2 || argv[1]?.startsWith('-')) throw new UsageError('unknot init takes one optional directory');
    return { ...out, mode: 'init', dir: argv[1] ?? '.' };
  }
  const queue = argv.flatMap((a) => (a.startsWith('--') && a.includes('=') ? [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] : [a]));
  const value = (flag: string) => {
    const v = queue.shift();
    if (v === undefined) throw new UsageError(`${flag} needs a value`);
    return v;
  };
  while (queue.length) {
    const a = queue.shift()!;
    if (a === '--update-allow') out.update = true;
    else if (a === '--adopt') out.adopt = true;
    else if (a === '--all') out.all = true;
    else if (a === '--score') out.score = true;
    else if (a === '--badge') out.badge = true;
    else if (a === '--json') out.format = 'json';
    else if (a === '--format') {
      const f = value(a) as Format;
      if (!FORMATS.includes(f)) throw new UsageError(`unknown format ${f}: use ${FORMATS.join(', ')}`);
      out.format = f;
    } else if (a === '--rule') out.rules.push(...value(a).split(','));
    else if (a === '--explain') {
      out.explain = value(a);
      out.mode = 'explain';
    } else if (a === '--list-rules') out.mode = 'list';
    else if (a === '-h' || a === '--help') out.mode = 'help';
    else if (a === '-v' || a === '--version') out.mode = 'version';
    else if (a.startsWith('-')) throw new UsageError(`unknown option ${a}`);
    else dirs.push(a);
  }
  if (dirs.length > 1) throw new UsageError(`one directory at a time, got ${dirs.join(' and ')}`);
  out.dir = dirs[0] ?? '.';
  const unknown = [...out.rules, ...(out.explain ? [out.explain] : [])].find((id) => !RULES.some((r) => r.id === id));
  if (unknown) throw new UsageError(`unknown rule ${unknown}: see --list-rules`);
  if (out.update && out.adopt) throw new UsageError('--update-allow and --adopt do not go together');
  return out;
}

function version() {
  const file = path.join(import.meta.dirname, '..', 'package.json');
  return (JSON.parse(fs.readFileSync(file, 'utf8')) as { version: string }).version;
}

function check(opts: Options) {
  const given = path.resolve(opts.dir);
  if (!fs.statSync(given, { throwIfNoEntry: false })?.isDirectory()) throw new UsageError(`${given}: no such directory`);
  const root = fs.realpathSync.native(given);
  const config = readConfig(root);
  checkRules(config);
  const ignore = (config.ignore ?? []).map(globToRegExp);
  const accept = (file: string) => isSource(file, root, ignore);
  const { units, aliases } = plan(root, config.projects?.length ? config.projects.map((p) => path.resolve(root, p)) : undefined, accept);
  if (!units.length) throw new UsageError(`no TypeScript or JavaScript sources under ${root}`);
  const model = emptyModel(root);
  model.packages = workspace(root);
  model.aliases = aliases;
  const started = Date.now();
  const done = new Set<string>();
  for (const unit of units) {
    const program = createProgram(unit.project, model.packages, unit.others);
    for (const file of collect(model, program, accept, (file) => !done.has(sameFile(file)) && unit.mine(file))) done.add(sameFile(file));
  }
  const active = RULES.map((r) => r.id).filter((id) => config.rules?.[id] !== false);
  const findings = runRules(model, config).filter((f) => !opts.rules.length || opts.rules.includes(f.rule));
  const allowPath = path.join(root, ALLOW_FILE);
  const baseline = readBaseline(allowPath);
  const verdict = judge(findings, baseline, opts.rules.length ? opts.rules : active);
  if (opts.update || opts.adopt) {
    if (opts.rules.length) throw new UsageError('--rule cannot be combined with writing the baseline');
    const kept = opts.update ? findings : [...verdict.known, ...verdict.unadopted];
    writeBaseline(allowPath, kept, active);
    console.log(`unknot: ${plural(kept.length, 'finding', 'findings')} recorded in ${ALLOW_FILE}${opts.adopt && verdict.fresh.length ? `; ${plural(verdict.fresh.length, 'new finding', 'new findings')} left to fix` : ''}`);
    return opts.adopt && verdict.fresh.length ? 1 : 0;
  }
  if (opts.score || opts.badge) {
    if (opts.rules.length) throw new UsageError('--rule cannot be combined with the score');
    const graded = score(findings, model.files.size);
    if (opts.format === 'json') console.log(JSON.stringify(opts.badge ? { ...graded, badge: badge(graded) } : graded, null, 2));
    else console.log(opts.badge ? badge(graded) : scoreLine(graded));
    return 0;
  }
  const outdated = baseline.exists && baseline.format < FORMAT;
  const notes = [
    ...(outdated ? [`unknot: ${ALLOW_FILE} was written by an older unknot${verdict.unadopted.length ? `, and ${plural(verdict.unadopted.length, 'finding is', 'findings are')} not in it` : ''}; run \`unknot --adopt\` once to bring it up to date, after that only new findings fail`] : []),
    ...(model.unresolved.size ? [`unknot: ${plural(model.unresolved.size, 'import', 'imports')} of this project's own code did not resolve (path aliases or workspace packages), so cycles through them are not seen; install dependencies or check "paths" in tsconfig`] : []),
  ];
  console.log(render(opts.format, verdict, RULES, { notes, outdated, unresolved: model.unresolved.size, files: model.files.size, seconds: (Date.now() - started) / 1000, showKnown: opts.all, tty: !!process.stdout.isTTY }));
  return verdict.fresh.length || (outdated && verdict.unadopted.length) ? 1 : 0;
}

export function main(argv = process.argv.slice(2)) {
  try {
    const opts = parse(argv);
    if (opts.mode === 'help') console.log(HELP);
    else if (opts.mode === 'version') console.log(version());
    else if (opts.mode === 'list') for (const r of RULES) console.log(`${r.id.padEnd(16)} ${r.scope.padEnd(42)} ${describe(r, {})}`);
    else if (opts.mode === 'hook') stopHook(process.argv[1]!);
    else if (opts.mode === 'init') {
      const root = path.resolve(opts.dir);
      if (!fs.existsSync(path.join(root, ALLOW_FILE))) check({ ...opts, update: true });
      else console.log(`unknot: ${ALLOW_FILE} already there, debt left as recorded`);
      for (const line of install(root)) console.log(`unknot: ${line}`);
    }
    else if (opts.mode === 'explain') {
      const r = RULES.find((x) => x.id === opts.explain)!;
      console.log(`${r.id} (${r.scope})\n\n${describe(r, readConfig(path.resolve(opts.dir)))}\n\nFix: ${r.fix}`);
    } else return check(opts);
    return 0;
  } catch (error) {
    console.error(`unknot: ${error instanceof SetupError ? error.message : `internal error, please report it: ${(error as Error).stack ?? error}`}`);
    return 2;
  }
}
