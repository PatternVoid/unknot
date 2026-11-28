import { enabled, SetupError, type Config } from '../config.ts';
import type { Model } from '../model.ts';
import { classRules } from './classes.ts';
import { copyRules } from './copies.ts';
import { graphRules } from './graph.ts';
import { reactRules } from './react.ts';
import { shapeRules } from './shape.ts';
import type { Finding, Rule } from './types.ts';

export const RULES: Rule[] = [...graphRules, ...classRules, ...shapeRules, ...reactRules, ...copyRules];

export function runRules(model: Model, config: Config): Finding[] {
  return RULES.filter((rule) => enabled(config, rule.id))
    .flatMap((rule) => rule.run(model, config))
    .sort((a, b) => a.rule.localeCompare(b.rule) || a.key.localeCompare(b.key));
}

export function checkRules(config: Config) {
  for (const [id, setting] of Object.entries(config.rules ?? {})) {
    const rule = RULES.find((r) => r.id === id);
    if (!rule) throw new SetupError(`.unknot.json "rules": unknown rule ${id}`);
    if (typeof setting === 'boolean') continue;
    if (!setting || typeof setting !== 'object') throw new SetupError(`.unknot.json "rules": ${id} must be false or an object of options`);
    for (const [name, value] of Object.entries(setting)) {
      if (!rule.options || !(name in rule.options)) throw new SetupError(`.unknot.json "rules": ${id} has no option ${name}${rule.options ? ` (it has ${Object.keys(rule.options).join(', ')})` : ''}`);
      if (typeof value !== 'number') throw new SetupError(`.unknot.json "rules": ${id}.${name} must be a number`);
    }
  }
}
