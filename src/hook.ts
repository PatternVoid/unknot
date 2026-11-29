import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ALLOW_FILE } from './allow.ts';

const SOURCE = /\.([cm]?[jt]sx?|vue|svelte|astro)$/;
const RECENT = '3 hours ago';
const ADVICE = 'Fix each finding from first principles (which layer is lower, why outsiders need the field, what the wrapper adds); do not add them to the allow file.';

function git(cwd: string, ...args: string[]) {
  const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return r.status === 0 ? r.stdout : null;
}

function readInput(): { cwd?: string; stop_hook_active?: boolean } {
  try {
    return JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
  } catch {
    return {};
  }
}

function projectRoot(cwd: string, top: string) {
  for (let dir = cwd; dir.startsWith(top); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, ALLOW_FILE)) || fs.existsSync(path.join(dir, '.unknot.json'))) return dir;
    if (dir === top) break;
  }
  return top;
}

export function stopHook(cli: string) {
  const input = readInput();
  if (input.stop_hook_active) return;
  const given = path.resolve(input.cwd || process.cwd());
  const cwd = fs.existsSync(given) ? fs.realpathSync(given) : given;
  const top = git(cwd, 'rev-parse', '--show-toplevel')?.trim();
  if (!top) return;
  const root = projectRoot(cwd, top);
  const status = git(top, 'status', '--porcelain', '--untracked-files=all', '-z') ?? '';
  const recent = git(top, 'log', `--since=${RECENT}`, '--name-only', '--pretty=format:', '-z') ?? '';
  const changed = status.split('\0').filter(Boolean);
  const touched = [...changed.map((l) => l.slice(3)), ...recent.split(/[\0\n]/)].some((f) => SOURCE.test(f) && !f.endsWith('.d.ts'));
  if (!touched) return;

  const untracked = changed.filter((l) => l.startsWith('??')).map((l) => {
    const stat = fs.statSync(path.join(top, l.slice(3)), { throwIfNoEntry: false });
    return `${l}:${stat?.size}:${stat?.mtimeMs}`;
  });
  const state = createHash('sha256').update(root).update(git(top, 'rev-parse', 'HEAD') ?? '').update(status).update(git(top, 'diff', 'HEAD') ?? '').update(untracked.join('\n')).digest('hex');
  const dir = path.join(os.tmpdir(), 'unknot-hook');
  const mark = path.join(dir, createHash('sha256').update(root).digest('hex').slice(0, 16));
  if (fs.existsSync(mark) && fs.readFileSync(mark, 'utf8') === state) return;
  const say = (message: object) => console.log(JSON.stringify(message));
  const run = (...args: string[]) => spawnSync(process.execPath, [cli, root, ...args], { encoding: 'utf8', timeout: 150_000, maxBuffer: 16 * 1024 * 1024 });
  const broken = (r: ReturnType<typeof run>) => (r.status === 0 || r.status === 1 ? null : `unknot could not check ${root}: ${(r.stderr || r.error?.message || 'no output').trim().split('\n')[0]}`);

  if (!fs.existsSync(path.join(root, ALLOW_FILE))) {
    const adopted = run('--update-allow');
    say({ systemMessage: broken(adopted) ?? `${adopted.stdout.trim()} (${path.basename(root)}: first run, existing debt recorded)` });
    return;
  }
  let checked = run();
  let note: string | undefined;
  if (checked.stdout.includes('unknot --adopt')) {
    const adopted = run('--adopt');
    if (adopted.status === 0 || adopted.status === 1) note = `${adopted.stdout.trim()} (${path.basename(root)}: ${ALLOW_FILE} brought up to date with this unknot version)`;
    checked = run();
  }
  if (checked.status === 0) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(mark, state);
    if (note) say({ systemMessage: note });
    return;
  }
  const failure = broken(checked);
  if (failure) return say({ systemMessage: failure });
  const report = checked.stdout.trim().split('\n').slice(-120).join('\n');
  say({ decision: 'block', reason: `unknot found new structure problems in ${root}. ${ADVICE}\n\n${report}`, ...(note ? { systemMessage: note } : {}) });
}
