import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const cli = path.join(import.meta.dirname, '..', 'bin', 'unknot.mjs');
const cases = path.join(import.meta.dirname, 'cases');
const expected = JSON.parse(fs.readFileSync(path.join(cases, 'expected.json'), 'utf8')) as Record<string, { files: number; unresolved: number; findings: string[] }>;

export function measure(name: string) {
  const run = spawnSync(process.execPath, [cli, path.join(cases, name), '--all', '--format', 'json'], { encoding: 'utf8' });
  const out = JSON.parse(run.stdout) as { files: number; unresolved: number; findings: { rule: string; key: string }[] };
  return { files: out.files, unresolved: out.unresolved, findings: out.findings.map((f) => `${f.rule} ${f.key}`).sort() };
}

for (const [name, want] of Object.entries(expected)) {
  test(`case ${name}`, () => {
    assert.deepEqual(measure(name), want);
  });
}

test('every case folder has an expectation', () => {
  const folders = fs.readdirSync(cases, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  assert.deepEqual(folders.sort(), Object.keys(expected).sort());
});
