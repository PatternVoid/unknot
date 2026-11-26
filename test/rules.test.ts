import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import type { Config } from '../src/config.ts';
import { collect, emptyModel } from '../src/model.ts';
import { createProgram, expandProject, isSource } from '../src/projects.ts';
import { runRules } from '../src/rules/index.ts';

const root = path.join(import.meta.dirname, 'sample');
const model = emptyModel(root);
for (const project of expandProject(path.join(root, 'tsconfig.json'))) collect(model, createProgram(project), (f) => isSource(f, root, []));
const run = (config: Config = {}) => runRules(model, config);
const findings = run();
const keys = findings.map((f) => `${f.rule} ${f.key}`);
const of = (rule: string, list = findings) => list.filter((f) => f.rule === rule);

test('field read and written from other modules leaks', () => {
  assert.ok(keys.includes('field-leak src/queue/run-queue.ts#RunQueue.items'));
  assert.ok(keys.includes('field-leak src/queue/run-queue.ts#RunQueue.head'));
  assert.ok(!keys.some((k) => k.includes('RunQueue.limit')));
});

test('modules importing each other form a cycle', () => {
  assert.ok(keys.includes('module-cycle src/kinds <-> src/socket'));
});

test('classes knowing each other are a tangle', () => {
  assert.ok(keys.includes('tangle src/app/tasks.ts#Tasks ~ src/app/timers.ts#Timers'));
});

test('classes that only name each other in types are not a tangle', () => {
  assert.ok(!keys.some((k) => k.startsWith('tangle') && k.includes('Label')));
});

test('functions that only pass their arguments to another module flag the file shallow', () => {
  assert.ok(keys.includes('shallow-module src/facade/facade.ts'));
  const notes = findings.find((f) => f.key === 'src/facade/facade.ts')!.notes.join('\n');
  assert.ok(notes.includes('Facade.one') && !notes.includes('Facade.round') && !notes.includes('Facade.sum'));
  assert.ok(!keys.includes('shallow-module src/store/store.ts'));
  assert.ok(!keys.includes('shallow-module src/facade/port.ts'));
});

test('readonly fields and function-valued fields are an interface, not a leak', () => {
  assert.ok(!keys.some((k) => k.startsWith('field-leak') && k.includes('Facade')));
});

test('a cycle names the imports that go against the layers', () => {
  const cycle = of('module-cycle')[0]!;
  assert.ok(cycle.notes.length > 0 && cycle.notes.every((n) => n.startsWith('upward import: ')));
});

test('type-only imports do not make cycles', () => {
  assert.ok(!keys.some((k) => k.startsWith('module-cycle') && k.includes('report')));
});

test('files of one folder importing each other are an import cycle, folders are not repeated', () => {
  assert.deepEqual(of('import-cycle').map((f) => f.key), ['src/cycle/parse.ts <-> src/cycle/render.ts']);
});

test('a constructor with too many collaborators is wide', () => {
  assert.deepEqual(of('wide-injection').map((f) => f.key), ['src/nest/orders.service.ts#OrdersService']);
  assert.equal(of('wide-injection', run({ rules: { 'wide-injection': { max: 10 } } })).length, 0);
});

test('forwardRef from a DI framework is reported with its owner and target', () => {
  assert.deepEqual(of('forward-ref').map((f) => f.key), ['src/nest/orders.service.ts#OrdersService->Dep']);
});

test('a prop handed down by three components that never use it is drilling', () => {
  const drill = of('prop-drilling');
  assert.deepEqual(drill.map((f) => f.key), ['src/ui/Shell.tsx#Shell.locale']);
  assert.equal(drill[0]!.body[0], 'Shell ━▶ Layout ━▶ Panel ━▶ Field');
  assert.equal(of('prop-drilling', run({ rules: { 'prop-drilling': { minComponents: 4 } } })).length, 0);
});

test('a Vue component takes part in the import graph under its own name', () => {
  assert.ok(model.files.has('src/vue/Counter.vue'));
  assert.ok(keys.includes('module-cycle src/vue <-> src/vuestore'));
});

test('long files count code, not data literals', () => {
  const long = of('long-file', run({ rules: { 'long-file': { max: 50 } } })).map((f) => f.key);
  assert.deepEqual(long, ['src/data/logic.ts']);
});

test('wide directories count files and subdirectories', () => {
  const wide = of('wide-directory', run({ rules: { 'wide-directory': { max: 10 } } })).map((f) => f.key);
  assert.deepEqual(wide, ['src']);
});

test('a rule can be switched off', () => {
  assert.equal(of('tangle', run({ rules: { tangle: false } })).length, 0);
});
