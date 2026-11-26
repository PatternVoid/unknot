import type { Config } from '../config.ts';
import type { Model } from '../model.ts';
import { limit, plural, type Finding, type Rule } from './types.ts';

interface Hop {
  component: string;
  prop: string;
  line: number;
  to: string;
}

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
  for (const [key, info] of model.components) {
    for (const [prop] of info.props) {
      if (!drilled(key, prop) || continued.has(`${key}.${prop}`)) continue;
      const chain = longest(key, prop, new Set());
      if (chain.length < min) continue;
      const end = chain[chain.length - 1]!.to;
      const names = [...chain.map((h) => model.components.get(h.component)!.name), end.slice(end.indexOf('#') + 1)];
      out.push({
        rule: 'prop-drilling',
        key: `${key}.${prop}`,
        title: `\`${prop}\` passes through ${plural(chain.length, 'component', 'components')} that never use it`,
        at: `${info.file}:${chain[0]!.line}`,
        notes: chain.map((h) => `${model.components.get(h.component)!.file}:${h.line}: ${model.components.get(h.component)!.name} only hands \`${h.prop}\` down`),
        body: [names.join(' ━▶ ')],
      });
    }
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

export const reactRules: Rule[] = [drilling];
