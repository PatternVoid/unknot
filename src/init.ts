import fs from 'node:fs';
import path from 'node:path';
import { ALLOW_FILE } from './allow.ts';
import { SetupError } from './config.ts';

const HOOK_COMMAND = 'npx unknot hook';

const AGENT_RULES = `## Structure

Run \`npx unknot\` before finishing a task.
A finding is fixed from first principles, not by moving code around to hide it:
which module is the lower layer, why does anyone outside need this field,
what single call would the caller want. Fix the leaks of one class together.
Never add entries to \`${ALLOW_FILE}\`.
`;

type Hook = { type?: string; command?: string; timeout?: number };
type Settings = Record<string, unknown> & { hooks?: Record<string, unknown> & { Stop?: { hooks?: Hook[] }[] } };

function addHook(root: string): string {
  const file = path.join(root, '.claude', 'settings.json');
  const shown = path.relative(root, file);
  let settings: Settings = {};
  if (fs.existsSync(file)) {
    try {
      settings = JSON.parse(fs.readFileSync(file, 'utf8')) as Settings;
    } catch (error) {
      throw new SetupError(`${file} is not valid JSON: ${(error as Error).message}`);
    }
  }
  const stop = settings.hooks?.Stop ?? [];
  if (stop.some((group) => group.hooks?.some((hook) => hook.command?.includes('unknot hook')))) return `${shown}: Stop hook already there`;
  settings.hooks = { ...settings.hooks, Stop: [...stop, { hooks: [{ type: 'command', command: HOOK_COMMAND, timeout: 180 }] }] };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(settings, null, 2)}\n`);
  return `${shown}: Stop hook added, a turn that ties a new knot is handed back to Claude with the report`;
}

function addAgentRules(root: string): string {
  const name = ['CLAUDE.md', 'AGENTS.md'].find((candidate) => fs.existsSync(path.join(root, candidate))) ?? 'AGENTS.md';
  const file = path.join(root, name);
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const holder = ['CLAUDE.md', 'AGENTS.md'].find((candidate) => fs.existsSync(path.join(root, candidate)) && fs.readFileSync(path.join(root, candidate), 'utf8').includes('npx unknot'));
  if (holder) return `${holder}: rules already there`;
  const gap = current ? (current.endsWith('\n') ? '\n' : '\n\n') : '';
  fs.writeFileSync(file, `${current}${gap}${AGENT_RULES}`);
  return `${name}: rules for agents ${current ? 'added' : 'written'}`;
}

export function install(root: string): string[] {
  return [addHook(root), addAgentRules(root)];
}
