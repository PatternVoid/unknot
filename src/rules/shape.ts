import type { Config } from '../config.ts';
import type { Model } from '../model.ts';
import { dirOf, limit, type Finding, type Rule } from './types.ts';

function shallowModules(model: Model, config: Config): Finding[] {
  const min = limit(config, shallowModule, 'minForwards');
  const out: Finding[] = [];
  for (const [file, list] of model.forwards) {
    if (list.length < min) continue;
    out.push({
      rule: 'shallow-module',
      key: file,
      title: `\`${file}\` has ${list.length} functions that only pass their arguments on`,
      at: `${file}:${list[0]!.line}`,
      notes: list.slice(0, 8).map((f) => `${file}:${f.line}: ${f.name} ━▶ ${f.target}`),
      body: ['each one adds a name to learn and hides nothing'],
    });
  }
  return out;
}

const FLAT_BY_CONVENTION = /(^|\/)(migrations?(\/.*)?|components\/ui|registry(\/[^/]+)*\/ui)$/;

function wideDirectories(model: Model, config: Config): Finding[] {
  const max = limit(config, wideDirectory, 'max');
  const members = new Map<string, Set<string>>();
  for (const file of model.files) {
    let child = file;
    for (let dir = dirOf(file); ; child = dir, dir = dirOf(dir)) {
      if (!members.has(dir)) members.set(dir, new Set());
      members.get(dir)!.add(child);
      if (dir === '.') break;
    }
  }
  const out: Finding[] = [];
  for (const [dir, set] of members) {
    if (set.size <= max || FLAT_BY_CONVENTION.test(dir)) continue;
    out.push({ rule: 'wide-directory', key: dir, title: `\`${dir}/\` is wide: it holds ${set.size} files and directories, more than ${max}`, at: [...set].filter((m) => model.files.has(m)).sort()[0] ?? dir, notes: [], body: [] });
  }
  return out;
}

function longFiles(model: Model, config: Config): Finding[] {
  const max = limit(config, longFile, 'max');
  const out: Finding[] = [];
  for (const [file, lines] of model.lines) {
    if (lines > max) out.push({ rule: 'long-file', key: file, title: `\`${file}\` is long: it has ${lines} lines, more than ${max}`, at: `${file}:1`, notes: [], body: [] });
  }
  return out;
}

const shallowModule: Rule = {
  id: 'shallow-module',
  scope: 'TypeScript, JavaScript',
  summary: 'A file has {minForwards} or more functions or methods that only pass their own arguments to a function of another module. Decorated methods (controllers, resolvers) and methods an implemented interface or an abstract base class requires do not count. Framework entry points in route files (route handlers, loader, action) do not count either. A file or a class counts only when at least half of its functions or public methods pass through; a class that creates the collaborator itself, only when all of them do.',
  fix: 'Call the target directly, or give the wrapper real work: one call that says what the caller wants.',
  options: { minForwards: 3 },
  run: shallowModules,
};

const wideDirectory: Rule = {
  id: 'wide-directory',
  scope: 'layout',
  summary: 'A directory holds more than {max} source files and subdirectories. Nobody can hold its contents in mind, so it has stopped being a module. Migrations and ui kit folders (components/ui, registry/**/ui) are flat by convention and do not count.',
  fix: 'Find the two or three things the directory is about and give each its own folder with a narrow entry point.',
  options: { max: 40 },
  run: wideDirectories,
};

const longFile: Rule = {
  id: 'long-file',
  scope: 'layout',
  summary: 'A source file has more than {max} lines of code. Blank lines, comments, enums, data tables, dictionaries and template text are not counted.',
  fix: 'Find the separate concepts living in the file and move each behind its own small interface; do not cut the file at arbitrary lines.',
  options: { max: 1500 },
  run: longFiles,
};

export const shapeRules: Rule[] = [shallowModule, wideDirectory, longFile];
