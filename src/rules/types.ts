import type { Config } from '../config.ts';
import type { Model } from '../model.ts';

export interface Finding {
  rule: string;
  key: string;
  title: string;
  at: string;
  notes: string[];
  body: string[];
  part?: string;
}

export interface Rule {
  id: string;
  scope: string;
  summary: string;
  fix: string;
  options?: Record<string, number>;
  run(model: Model, config: Config): Finding[];
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const dirOf = (file: string) => {
  const cut = file.lastIndexOf('/');
  return cut < 0 ? '.' : file.slice(0, cut);
};
export const SEPARATOR = ' <-> ';

export function limit(config: Config, rule: Rule, name: string) {
  const own = config.rules?.[rule.id];
  const value = typeof own === 'object' ? own[name] : undefined;
  return typeof value === 'number' ? value : rule.options![name]!;
}

export function describe(rule: Rule, config: Config) {
  return rule.summary.replace(/\{(\w+)\}/g, (_, name: string) => String(limit(config, rule, name)));
}
