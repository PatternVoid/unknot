import fs from 'node:fs';
import path from 'node:path';

export interface Config {
  projects?: string[];
  ignore?: string[];
  rules?: Record<string, boolean | Record<string, number>>;
}

export class SetupError extends Error {}

export function readConfig(root: string): Config {
  const file = path.join(root, '.unknot.json');
  if (!fs.existsSync(file)) return {};
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new SetupError(`.unknot.json is not valid JSON: ${(error as Error).message}`);
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new SetupError('.unknot.json must hold an object');
  const config = raw as Config;
  const strings = (value: unknown) => value === undefined || (Array.isArray(value) && value.every((v) => typeof v === 'string'));
  if (!strings(config.projects)) throw new SetupError('.unknot.json "projects" must be a list of paths');
  if (!strings(config.ignore)) throw new SetupError('.unknot.json "ignore" must be a list of globs');
  if (config.rules !== undefined && (!config.rules || typeof config.rules !== 'object' || Array.isArray(config.rules))) throw new SetupError('.unknot.json "rules" must be an object');
  const unknown = Object.keys(config).find((key) => !['projects', 'ignore', 'rules'].includes(key));
  if (unknown) throw new SetupError(`.unknot.json has an unknown key "${unknown}": use projects, ignore, rules`);
  for (const project of config.projects ?? []) if (!fs.existsSync(path.resolve(root, project))) throw new SetupError(`.unknot.json "projects": ${project} does not exist`);
  return config;
}

export function enabled(config: Config, rule: string) {
  return config.rules?.[rule] !== false;
}
