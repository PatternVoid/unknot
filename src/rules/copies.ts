import type { Config } from '../config.ts';
import type { Model, TypeInfo } from '../model.ts';
import { limit, plural, SEPARATOR, type Finding, type Rule } from './types.ts';

const SNAPSHOT = /\/migrations?\//;
const VERSION = /\/v\d+\//;

function duplicateTypes(model: Model, config: Config): Finding[] {
  const min = limit(config, duplicateType, 'minMembers');
  const groups = new Map<string, Map<string, TypeInfo>>();
  for (const t of model.types) {
    if (t.size < min || SNAPSHOT.test(`/${t.file}`)) continue;
    const id = `${t.pkg}\u0000${t.name}\u0000${t.shape}`;
    if (!groups.has(id)) groups.set(id, new Map());
    if (!groups.get(id)!.has(t.file)) groups.get(id)!.set(t.file, t);
  }
  const out: Finding[] = [];
  for (const copies of groups.values()) {
    if (new Set([...copies.keys()].map((file) => `/${file}`.replace(VERSION, '/v/'))).size < 2) continue;
    const list = [...copies.values()].sort((a, b) => a.file.localeCompare(b.file));
    const first = list[0]!;
    out.push({
      rule: 'duplicate-type',
      key: list.map((t) => `${t.file}#${t.name}`).join(SEPARATOR),
      title: `\`${first.name}\` is declared ${list.length} times with the same ${plural(first.size, 'member', 'members')}`,
      at: `${first.file}:${first.line}`,
      notes: list.slice(0, 8).map((t) => `${t.file}:${t.line}: a copy of ${t.name}`),
      body: list.length > 8 ? [`and ${list.length - 8} more copies`] : [],
    });
  }
  return out;
}

const duplicateType: Rule = {
  id: 'duplicate-type',
  scope: 'TypeScript',
  summary: 'An interface, object type, union or enum with {minMembers} or more members is declared again under the same name with the same members in another file of the same package. The copies will drift apart, and nothing will say which one is true. Copies under migrations, and copies whose paths differ only by a version folder (v1, v2), are kept on purpose and do not count.',
  fix: 'Keep one declaration in the module that owns the concept and import it everywhere else.',
  options: { minMembers: 4 },
  run: duplicateTypes,
};

export const copyRules: Rule[] = [duplicateType];
