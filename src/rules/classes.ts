import type { Config } from '../config.ts';
import type { Model } from '../model.ts';
import { dirOf, limit, plural, type Finding, type Rule } from './types.ts';

const nameOf = (key: string) => key.slice(key.indexOf('#') + 1);
const fileOf = (key: string) => key.slice(0, key.indexOf('#'));

function tangles(model: Model): Finding[] {
  const out: Finding[] = [];
  const seen = new Set<string>();
  const inert = (key: string) => {
    const info = model.classes.get(key);
    return !!info && (info.data || info.methods === 0);
  };
  for (const [a, refs] of model.classRefs) {
    for (const [b, at] of refs) {
      const back = model.classRefs.get(b)?.get(a);
      if (!back || (inert(a) && inert(b))) continue;
      const key = [a, b].sort().join(' ~ ');
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        rule: 'tangle',
        key,
        title: `\`${nameOf(a)}\` and \`${nameOf(b)}\` know each other`,
        at: `${at.file}:${at.line}`,
        notes: [`${at.file}:${at.line}: ${nameOf(a)} uses ${nameOf(b)}`, `${back.file}:${back.line}: ${nameOf(b)} uses ${nameOf(a)}`],
        body: [`${nameOf(a)} (${fileOf(a)}) ◀━━▶ ${nameOf(b)} (${fileOf(b)})`],
      });
    }
  }
  return out;
}

function fieldLeaks(model: Model, config: Config): Finding[] {
  const minUsers = limit(config, fieldLeak, 'minUsers');
  const out: Finding[] = [];
  for (const [key, byField] of model.fieldUses) {
    const info = model.classes.get(key);
    if (!info || info.methods === 0) continue;
    for (const [field, users] of byField) {
      if (!info.fields.has(field) || users.size < minUsers) continue;
      const modules = new Set([...users.keys()].map(dirOf));
      const others = [...byField.keys()].filter((f) => f !== field && info.fields.has(f));
      const kept = [...info.fields.keys()].filter((f) => !byField.has(f));
      out.push({
        rule: 'field-leak',
        key: `${key}.${field}`,
        title: `\`${info.name}.${field}\` is changed outside \`${info.name}\`: ${plural(users.size, 'file', 'files')} in ${plural(modules.size, 'module', 'modules')}`,
        at: `${info.file}:${info.fields.get(field)}`,
        notes: [...users].slice(0, 8).map(([f, line]) => `${f}:${line}`),
        body: [`${info.name}.${field} ◀━ ${[...modules].join(', ')}`, ...(others.length ? [`also changed outside: ${others.join(', ')}`] : []), ...(kept.length ? [`kept: ${kept.join(', ')}`] : [])],
      });
    }
  }
  return out;
}

function wideInjections(model: Model, config: Config): Finding[] {
  const max = limit(config, wideInjection, 'max');
  const seen = new Set<string>();
  const out: Finding[] = [];
  for (const inj of model.injections) {
    if (inj.deps.length <= max || seen.has(inj.key)) continue;
    seen.add(inj.key);
    out.push({
      rule: 'wide-injection',
      key: inj.key,
      title: `\`${inj.name}\` depends on ${inj.deps.length} collaborators, more than ${max}`,
      at: `${inj.file}:${inj.line}`,
      notes: [],
      body: [`${inj.name} ━▶ ${inj.deps.join(', ')}`],
    });
  }
  return out;
}

function forwardRefs(model: Model): Finding[] {
  const seen = new Set<string>();
  const out: Finding[] = [];
  for (const ref of model.forwardRefs) {
    const key = `${ref.file}#${ref.owner}->${ref.target}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      rule: 'forward-ref',
      key,
      title: `\`${ref.owner}\` reaches \`${ref.target}\` through forwardRef: the reference is deferred because the two cannot be loaded in order`,
      at: `${ref.file}:${ref.line}`,
      notes: [],
      body: [`${ref.owner} ◀━━▶ ${ref.target}`],
    });
  }
  return out;
}

function sharedStates(model: Model, config: Config): Finding[] {
  const min = limit(config, sharedState, 'minWriters');
  const out: Finding[] = [];
  for (const [key, state] of model.states) {
    if (state.writers.size < min) continue;
    const writers = [...state.writers].sort((a, b) => a[0].localeCompare(b[0]));
    out.push({
      rule: 'shared-state',
      key,
      title: `\`${state.name}\` is module state that ${plural(writers.length, 'other file changes', 'other files change')}`,
      at: `${state.file}:${state.line}`,
      notes: writers.slice(0, 8).map(([file, line]) => `${file}:${line}: writes to ${state.name}`),
      body: writers.length > 8 ? [`and ${writers.length - 8} more writers`] : [],
    });
  }
  return out;
}

const sharedState: Rule = {
  id: 'shared-state',
  scope: 'TypeScript, JavaScript',
  summary: 'A module-level object, array, Map or Set is changed from {minWriters} or more other files: a property is assigned, or the collection is mutated (push, set, delete). The module that declares the state no longer controls it.',
  fix: 'Keep the variable private to its module and export functions that say what the callers want to do with it.',
  options: { minWriters: 2 },
  run: sharedStates,
};

const fieldLeak: Rule = {
  id: 'field-leak',
  scope: 'TypeScript, JavaScript',
  summary: 'Another file assigns to a public field of a class with behaviour, or mutates the collection it holds (push, set, delete). The class no longer controls its own state. Reading a field is fine, and so is assigning a handler slot such as onmessage or a framework-managed property (a decorated one, a Svelte $state field). A class with only fields, getters and static members is a record, not behaviour.',
  fix: 'Ask what the outsider is trying to do and give the class a method that says it. Fix all leaks of one class together.',
  options: { minUsers: 1 },
  run: fieldLeaks,
};

const wideInjection: Rule = {
  id: 'wide-injection',
  scope: 'NestJS, Angular, any constructor injection',
  summary: 'A class takes more than {max} collaborators through its constructor or inject(). It is several services sharing one name.',
  fix: 'Group the collaborators by the job they serve and split the class along those jobs; do not hide them behind a facade.',
  options: { max: 9 },
  run: wideInjections,
};

export const classRules: Rule[] = [
  {
    id: 'tangle',
    scope: 'TypeScript, JavaScript',
    summary: 'Two classes in different files use each other. Neither can change, move or be tested without the other.',
    fix: 'Pick one owner that calls both, or let one side hand the other a callback or an event; the other side stops knowing about it.',
    run: tangles,
  },
  fieldLeak,
  sharedState,
  wideInjection,
  {
    id: 'forward-ref',
    scope: 'NestJS, Angular',
    summary: 'forwardRef() defers a reference to a provider or module in another file because the two cannot be loaded in order. The dependency knot is still there, it just no longer fails at startup. A component that refers to itself is fine.',
    fix: 'Decide which side is lower. Move what both need into a third provider, or let the lower side emit an event the upper side handles.',
    run: forwardRefs,
  },
];
