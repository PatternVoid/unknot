import type { Config } from '../config.ts';
import type { Model } from '../model.ts';
import { limit, plural, type Finding, type Rule } from './types.ts';

interface Hop {
  component: string;
  prop: string;
  line: number;
  to: string;
}

const dirOf = (file: string) => (file.includes('/') ? file.slice(0, file.lastIndexOf('/')) : '.');

function propDrilling(model: Model, config: Config): Finding[] {
  const min = limit(config, drilling, 'minComponents');
  const drilled = (component: string, prop: string) => {
    const use = model.components.get(component)?.props.get(prop);
    return use && !use.used && use.passes.length ? use : undefined;
  };
  const continued = new Set<string>();
  for (const [key, info] of model.components) {
    for (const [prop] of info.props) for (const pass of drilled(key, prop)?.passes ?? []) if (drilled(pass.child, pass.attr)) continued.add(`${pass.child}.${pass.attr}`);
  }
  const longest = (component: string, prop: string, seen: Set<string>): Hop[] => {
    const use = drilled(component, prop);
    const id = `${component}.${prop}`;
    if (!use || seen.has(id)) return [];
    seen.add(id);
    let rest: Hop[] = [];
    let chosen = use.passes[0]!;
    for (const pass of use.passes) {
      const found = longest(pass.child, pass.attr, seen);
      if (found.length > rest.length) {
        rest = found;
        chosen = pass;
      }
    }
    seen.delete(id);
    return [{ component, prop, line: chosen.line, to: chosen.child }, ...rest];
  };
  const out: Finding[] = [];
  const together = new Map<string, Finding[]>();
  for (const [key, info] of model.components) {
    for (const [prop] of info.props) {
      if (!drilled(key, prop) || continued.has(`${key}.${prop}`)) continue;
      const chain = longest(key, prop, new Set());
      if (chain.length < min) continue;
      const end = chain[chain.length - 1]!.to;
      const names = [...chain.map((h) => model.components.get(h.component)!.name), model.components.get(end)?.name ?? end.slice(end.indexOf('#') + 1)];
      const folders = new Set([...chain.map((h) => h.component), end].map((id) => dirOf(id.slice(0, id.indexOf('#')))));
      const finding: Finding = {
        rule: 'prop-drilling',
        key: `${key}.${prop}`,
        title: `\`${prop}\` passes through ${plural(chain.length, 'component', 'components')} that never use it`,
        at: `${info.file}:${chain[0]!.line}`,
        notes: chain.map((h) => `${model.components.get(h.component)!.file}:${h.line}: ${model.components.get(h.component)!.name} only hands \`${h.prop}\` down`),
        body: [names.join(' ━▶ '), ...(folders.size > 1 ? [`crosses ${folders.size} folders: ${[...folders].join(', ')}`] : [])],
      };
      out.push(finding);
      const path = [...chain.map((h) => h.component), end].join(' ');
      together.set(path, [...(together.get(path) ?? []), finding]);
    }
  }
  for (const group of together.values()) {
    if (group.length < 2) continue;
    for (const finding of group) finding.body.push(`${plural(group.length, 'prop', 'props')} take this path: one fix removes all of them`);
  }
  return out;
}

const drilling: Rule = {
  id: 'prop-drilling',
  scope: 'React, Preact, Solid (JSX)',
  summary: 'A prop travels through {minComponents} or more components that only hand it to a child. Every layer on the way has to know a value it does not use.',
  fix: 'Let the component that owns the value render the one that needs it (pass it as children), or put the value in a context or store the consumer reads itself.',
  options: { minComponents: 3 },
  run: propDrilling,
};

function wideComponents(model: Model, config: Config): Finding[] {
  const max = limit(config, wideComponent, 'max');
  const seen = new Set<string>();
  const out: Finding[] = [];
  for (const h of model.hooks) {
    const key = `${h.file}#${h.name}`;
    if (h.state + h.effects <= max || seen.has(key)) continue;
    seen.add(key);
    out.push({
      rule: 'wide-component',
      key,
      title: `\`${h.name}\` holds ${plural(h.state, 'piece', 'pieces')} of state and ${plural(h.effects, 'effect', 'effects')}, more than ${max} together`,
      at: `${h.file}:${h.line}`,
      notes: [],
      body: [],
    });
  }
  return out;
}

const wideComponent: Rule = {
  id: 'wide-component',
  scope: 'React, Preact, Solid',
  summary: 'A component or a custom hook declares more than {max} state hooks and effects (useState, useReducer, useEffect and the like). It is several features sharing one function: none of them can be read, tested or reused without the rest.',
  fix: 'Group the state by the feature it serves and move each group with its effects into its own hook or child component.',
  options: { max: 15 },
  run: wideComponents,
};

export const reactRules: Rule[] = [drilling, wideComponent];
