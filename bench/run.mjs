import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const cli = resolve(here, '..', 'bin', 'unknot.mjs');
const resultsDir = join(here, 'results');
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const listFile = resolve(flag('--list', join(here, 'repos.json')));
const workDir = resolve(flag('--work', join(here, '.clones')));
const concurrency = Number(flag('--jobs', '3'));
const only = flag('--only', '');
const again = args.includes('--again');

mkdirSync(resultsDir, { recursive: true });
mkdirSync(workDir, { recursive: true });

function run(cmd, cmdArgs, { cwd, timeoutMs, env }) {
  return new Promise((done) => {
    const child = spawn(cmd, cmdArgs, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    const out = [];
    const err = [];
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);
    child.stdout.on('data', (d) => out.push(d));
    child.stderr.on('data', (d) => err.push(d));
    child.on('close', (code) => {
      clearTimeout(timer);
      done({ code, timedOut, stdout: Buffer.concat(out).toString('utf8'), stderr: Buffer.concat(err).toString('utf8') });
    });
  });
}

const slug = (repo) => repo.replace('/', '__');

async function measure(entry) {
  const out = join(resultsDir, `${slug(entry.repo)}.json`);
  const before = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : null;
  if (before && !(again && before.commit)) return 'cached';
  const dir = join(workDir, slug(entry.repo));
  rmSync(dir, { recursive: true, force: true });
  const record = { ...entry, measuredAt: new Date().toISOString() };
  const git = (gitArgs, timeoutMs) => run('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'protocol.file.allow=never', ...gitArgs], { cwd: workDir, timeoutMs, env: { GIT_LFS_SKIP_SMUDGE: '1', GIT_TERMINAL_PROMPT: '0' } });
  const url = `https://github.com/${entry.repo}.git`;
  let clone;
  if (before) {
    mkdirSync(dir, { recursive: true });
    clone = await git(['-C', dir, 'init', '--quiet'], 30_000);
    if (clone.code === 0) clone = await git(['-C', dir, 'fetch', '--depth', '1', '--no-tags', '--quiet', url, before.commit], 15 * 60_000);
    if (clone.code === 0) clone = await git(['-C', dir, 'checkout', '--quiet', 'FETCH_HEAD'], 5 * 60_000);
  } else clone = await git(['clone', '--depth', '1', '--single-branch', '--no-tags', '--quiet', url, dir], 15 * 60_000);
  if (clone.code !== 0) {
    record.error = clone.timedOut ? 'clone timed out' : `clone failed: ${clone.stderr.trim().slice(-300)}`;
  } else {
    const head = await run('git', ['-C', dir, 'rev-parse', 'HEAD'], { cwd: workDir, timeoutMs: 30_000 });
    record.commit = head.stdout.trim();
    for (const own of ['.unknot.json', '.unknot.allow']) if (existsSync(join(dir, own))) renameSync(join(dir, own), join(dir, `${own}.set-aside`));
    const started = Date.now();
    const scan = await run(process.execPath, ['--max-old-space-size=24576', cli, dir, '--all', '--format', 'json'], { cwd: here, timeoutMs: 30 * 60_000 });
    record.seconds = Math.round((Date.now() - started) / 100) / 10;
    if (scan.timedOut) record.error = 'scan timed out';
    else if (scan.code !== 0 && scan.code !== 1) record.error = `scan exit ${scan.code}: ${scan.stderr.trim().slice(-400)}`;
    else {
      try {
        const parsed = JSON.parse(scan.stdout);
        record.files = parsed.files;
        record.unresolved = parsed.unresolved ?? 0;
        record.findings = parsed.findings;
      } catch (e) {
        record.error = `bad json: ${String(e).slice(0, 200)}`;
      }
    }
  }
  rmSync(dir, { recursive: true, force: true });
  writeFileSync(out, JSON.stringify(record, null, 1));
  return record.error ? `error: ${record.error}` : `${record.files} files, ${record.findings.length} findings, ${record.seconds}s`;
}

const list = JSON.parse(readFileSync(listFile, 'utf8')).filter((e) => !only || only.split(',').includes(e.repo));
let next = 0;
let finished = 0;
async function worker() {
  while (next < list.length) {
    const entry = list[next++];
    const status = await measure(entry).catch((e) => `crash: ${e}`);
    finished++;
    console.log(`[${finished}/${list.length}] ${entry.repo}: ${status}`);
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));
