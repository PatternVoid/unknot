import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { judge, readBaseline, writeBaseline } from '../src/allow.ts';
import type { Finding } from '../src/rules/types.ts';
import { scriptOf } from '../src/sfc.ts';

const finding = (rule: string, key: string): Finding => ({ rule, key, title: key, at: 'a.ts:1', notes: [], body: [] });
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'unknot-test-'));
const cli = path.join(import.meta.dirname, '..', 'bin', 'unknot.mjs');
const sample = path.join(import.meta.dirname, 'sample');
const unknot = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });

test('baseline allows listed findings, a shrunk cycle, and reports the rest as new', () => {
  const file = path.join(temp(), '.unknot.allow');
  writeBaseline(file, [finding('module-cycle', 'a <-> b <-> c'), finding('field-leak', 'x.ts#X.y')], ['module-cycle', 'field-leak']);
  const verdict = judge([finding('module-cycle', 'a <-> c'), finding('field-leak', 'x.ts#X.z'), finding('long-file', 'big.ts')], readBaseline(file), ['module-cycle', 'field-leak', 'long-file', 'tangle', 'import-cycle']);
  assert.deepEqual(verdict.known.map((f) => f.key), ['a <-> c']);
  assert.deepEqual(verdict.fresh.map((f) => f.key), ['x.ts#X.z']);
  assert.deepEqual(verdict.unadopted.map((f) => f.key), ['big.ts']);
  assert.deepEqual(verdict.fixed, ['field-leak x.ts#X.y']);
});

test('a baseline without a rule list is read as the first four rules', () => {
  const file = path.join(temp(), '.unknot.allow');
  fs.writeFileSync(file, '# format: 2\ntangle a ~ b\n');
  const verdict = judge([finding('tangle', 'c ~ d'), finding('import-cycle', 'a <-> b')], readBaseline(file), ['module-cycle', 'field-leak', 'long-file', 'tangle', 'import-cycle']);
  assert.equal(verdict.fresh.length, 1);
  assert.equal(verdict.unadopted.length, 1);
});

test('without a baseline every finding is new', () => {
  const verdict = judge([finding('long-file', 'big.ts')], readBaseline(path.join(temp(), 'none')), ['long-file']);
  assert.equal(verdict.fresh.length, 1);
});

test('component scripts keep their line numbers', () => {
  const vue = scriptOf('A.vue', '<template>\n  <p/>\n</template>\n<script setup lang="ts">\nimport x from "./x";\n</script>\n');
  assert.equal(vue.code.split('\n')[4], 'import x from "./x";');
  assert.equal(vue.tsx, false);
  const astro = scriptOf('A.astro', '---\nimport y from "./y";\n---\n<p>{y}</p>\n');
  assert.equal(astro.code.split('\n')[1], 'import y from "./y";');
  assert.ok(!astro.code.includes('<p>'));
});

test('cli exits 1 on findings and prints every format', () => {
  const text = unknot(sample);
  assert.equal(text.status, 1);
  assert.match(text.stdout, /error\[module-cycle\]/);
  const json = JSON.parse(unknot(sample, '--format', 'json').stdout);
  assert.ok(json.findings.every((f: { status: string }) => f.status === 'new'));
  const sarif = JSON.parse(unknot(sample, '--format=sarif').stdout);
  assert.equal(sarif.version, '2.1.0');
  assert.ok(sarif.runs[0].results.length > 0);
  assert.match(unknot(sample, '--format', 'github').stdout, /^::error file=src\//m);
});

test('cli rejects unknown options and rules with exit code 2', () => {
  assert.equal(unknot('--nope').status, 2);
  assert.equal(unknot('--rule', 'nope').status, 2);
  assert.equal(unknot('--explain', 'tangle').status, 0);
});

test('cli reads plain JavaScript without a tsconfig', () => {
  const dir = temp();
  fs.mkdirSync(path.join(dir, 'a'));
  fs.mkdirSync(path.join(dir, 'b'));
  fs.writeFileSync(path.join(dir, 'a', 'one.js'), "import { two } from '../b/two.js';\nexport const one = () => two();\n");
  fs.writeFileSync(path.join(dir, 'b', 'two.js'), "import { one } from '../a/one.js';\nexport const two = () => one();\n");
  const out = unknot(dir);
  assert.equal(out.status, 1);
  assert.match(out.stdout, /error\[module-cycle\]: 2 modules import each other/);
  assert.equal(unknot(dir, '--update-allow').status, 0);
  assert.equal(unknot(dir).status, 0);
});

test('a Vite Vue project with references, aliases and two script blocks is read whole', () => {
  const out = JSON.parse(unknot(path.join(import.meta.dirname, 'vue-app'), '--format', 'json').stdout);
  assert.equal(out.files, 5);
  const cycle = out.findings.find((f: Finding) => f.rule === 'module-cycle');
  assert.equal(cycle.key, 'src/components <-> src/stores');
  assert.deepEqual(cycle.notes, ['upward import: src/stores/cart.ts -> src/components/Cart.vue']);
});

function project(files: Record<string, string>) {
  const dir = temp();
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  return dir;
}
const TSCONFIG = '{ "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler", "strict": true, "noEmit": true, "experimentalDecorators": true }, "include": ["**/*.ts"] }';
const TSX_CONFIG = '{ "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler", "strict": true, "noEmit": true, "jsx": "preserve" }, "include": ["**/*.ts", "**/*.tsx"] }';
const rulesOf = (dir: string) => (JSON.parse(unknot(dir, '--format', 'json').stdout).findings as Finding[]).map((f) => `${f.rule} ${f.key}`);

test('ignore globs match whole folders and nested files', () => {
  const dir = project({
    '.unknot.json': '{ "ignore": ["scripts/**", "**/gen/*.ts"] }',
    'scripts/x/one.ts': "import { two } from '../y/two';\nexport const one = () => two();\n",
    'scripts/y/two.ts': "import { one } from '../x/one';\nexport const two = () => one();\n",
    'src/gen/g.ts': 'export const g = 1;\n',
  });
  assert.equal(JSON.parse(unknot(dir, '--format', 'json').stdout).files, 0);
});

test('a broken config or a missing directory is a setup error, not a finding', () => {
  assert.equal(unknot(project({ '.unknot.json': '{ "ignore": ["a"], }', 'a.ts': 'export {};\n' })).status, 2);
  assert.equal(unknot(project({ '.unknot.json': '{ "ignore": "a" }', 'a.ts': 'export {};\n' })).status, 2);
  assert.equal(unknot(path.join(temp(), 'missing')).status, 2);
});

test('a reference to a missing project is skipped', () => {
  const dir = project({ 'tsconfig.json': '{ "include": ["*.ts"], "references": [{ "path": "./gone.json" }] }', 'a.ts': 'export {};\n' });
  assert.equal(unknot(dir).status, 0);
});

test('an import the compiler erases is not a dependency, a require is', () => {
  const erased = project({
    'tsconfig.json': TSCONFIG,
    'a/a.ts': "import { B } from '../b/b';\nexport class A {\n  label(b: B) {\n    return String(b);\n  }\n}\n",
    'b/b.ts': "import { A } from '../a/a';\nexport class B {\n  owner: A | null = null;\n}\n",
  });
  assert.deepEqual(rulesOf(erased), []);
  const required = project({ 'a/one.js': "const two = require('../b/two.js');\nmodule.exports = () => two();\n", 'b/two.js': "const one = require('../a/one.js');\nmodule.exports = () => one();\n" });
  assert.deepEqual(rulesOf(required), ['module-cycle a <-> b']);
});

test('a loop through a parent folder is an import cycle', () => {
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'src/a/x.ts': "import { y } from '../b/y';\nexport const x = () => y();\n",
    'src/b/y.ts': "import { main } from '../main';\nexport const y = () => main();\n",
    'src/main.ts': "import { x } from './a/x';\nexport const main = () => x();\n",
  });
  assert.deepEqual(rulesOf(dir), ['import-cycle src/a/x.ts <-> src/b/y.ts <-> src/main.ts']);
});

test('value objects, self references and plain reads are left alone', () => {
  const fields = Array.from({ length: 11 }, (_, i) => `public readonly f${i}: string`).join(', ');
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'address.ts': `export class Address {\n  constructor(${fields}) {}\n}\n`,
    'rating.ts': "import { forwardRef } from '@angular/core';\nexport class Rating {\n  static providers = [{ useExisting: forwardRef(() => Rating) }];\n}\n",
    'user.ts': 'export class User {\n  email = "";\n  isAdmin() {\n    return this.email.endsWith("@corp");\n  }\n}\n',
    'mail/send.ts': "import { User } from '../user';\nexport const to = (u: User) => u.email;\n",
  });
  assert.deepEqual(rulesOf(dir), []);
});

test('a very deep expression does not overflow the stack', () => {
  const dir = project({ 'sql.js': `export const q = ${Array.from({ length: 4000 }, () => "'x'").join(' + ')};\n` });
  assert.equal(unknot(dir).status, 0);
});

test('--rule leaves other rules of the baseline alone', () => {
  const dir = project({ 'a/one.js': "import { two } from '../b/two.js';\nexport const one = () => two();\n", 'b/two.js': "import { one } from '../a/one.js';\nexport const two = () => one();\n" });
  unknot(dir, '--update-allow');
  assert.doesNotMatch(unknot(dir, '--rule', 'tangle').stdout, /fixed/);
});

const META = TSCONFIG.replace('"experimentalDecorators": true', '"experimentalDecorators": true, "emitDecoratorMetadata": true');
const DECORATOR = 'export const Mark = (): any => () => undefined;\n';

test('decorator metadata keeps class types at runtime, interfaces and const enums stay erased', () => {
  const kept = project({
    'tsconfig.json': META,
    'mark.ts': DECORATOR,
    'a.ts': "import { Mark } from './mark';\nimport { B } from './b';\nexport class A {\n  @Mark() b!: B;\n}\n",
    'b.ts': "import { Mark } from './mark';\nimport { A } from './a';\nexport class B {\n  @Mark() a!: A;\n}\n",
  });
  assert.deepEqual(rulesOf(kept), ['import-cycle a.ts <-> b.ts']);
  const erased = project({
    'tsconfig.json': META,
    'mark.ts': DECORATOR,
    'a.ts': "import { Mark } from './mark';\nimport { Opts, Mode } from './opts';\n@Mark()\nexport class A {\n  constructor(private o: Opts) {}\n  mode() {\n    return this.o ? Mode.On : Mode.Off;\n  }\n}\n",
    'opts.ts': "import { A } from './a';\nexport interface Opts {\n  owner?: A;\n}\nexport const enum Mode {\n  On,\n  Off,\n}\n",
  });
  assert.deepEqual(rulesOf(erased), []);
});

test('import = require is a dependency', () => {
  const dir = project({
    'tsconfig.json': TSCONFIG.replace('"module": "ESNext", "moduleResolution": "Bundler"', '"module": "CommonJS", "moduleResolution": "Node10"'),
    'a/one.ts': "import two = require('../b/two');\nexport const one = () => two.two();\n",
    'b/two.ts': "import one = require('../a/one');\nexport const two = () => one.one();\n",
  });
  assert.deepEqual(rulesOf(dir), ['module-cycle a <-> b']);
});

test('field-leak sees writes through casts and nested fields, not calls on a held service', () => {
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'store.ts': 'export class Store {\n  items: string[] | null = [];\n  cfg = { a: 1 };\n  http = { delete: (_: string) => 1, set: () => 1 };\n  touch() {\n    return this.items;\n  }\n}\n',
    'use/use.ts': "import { Store } from '../store';\nexport function use(s: Store) {\n  s.items!.push('x');\n  s.cfg.a = 2;\n  s.http.delete('/x');\n  s.http.set();\n}\n",
  });
  assert.deepEqual(rulesOf(dir), ['field-leak store.ts#Store.cfg', 'field-leak store.ts#Store.items']);
});

test('wide-injection ignores value objects and injected configuration strings', () => {
  const values = Array.from({ length: 10 }, (_, i) => `public readonly m${i}: Money`).join(', ');
  const strings = Array.from({ length: 10 }, (_, i) => `@Mark() private s${i}: string`).join(', ');
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'mark.ts': DECORATOR,
    'order.ts': `export interface Money {\n  cents: number;\n}\nexport class Order {\n  constructor(${values}) {}\n}\n`,
    'cfg.ts': `import { Mark } from './mark';\nexport class Cfg {\n  constructor(${strings}) {}\n}\n`,
  });
  assert.deepEqual(rulesOf(dir), []);
});

test('fixing a baselined folder cycle does not fail on the file loop it used to hide', () => {
  const files = {
    'tsconfig.json': TSCONFIG,
    'src/a/x.ts': "import { y } from './y';\nimport { z } from '../b/z';\nexport const x = (): number => y() + z();\n",
    'src/a/y.ts': "import { x } from './x';\nexport const y = (): number => x();\n",
    'src/b/z.ts': "import { x } from '../a/x';\nexport const z = (): number => x();\n",
  };
  const dir = project(files);
  unknot(dir, '--update-allow');
  fs.writeFileSync(path.join(dir, 'src/a/x.ts'), "import { y } from './y';\nexport const x = (): number => y();\n");
  assert.equal(unknot(dir).status, 0);
});

test('config mistakes and extra directories are reported', () => {
  const base = { 'a.ts': 'export {};\n' };
  for (const config of ['{ "rules": { "long-flie": false } }', '{ "rules": { "long-file": { "maxx": 1 } } }', '{ "rules": { "long-file": { "max": "1" } } }', '{ "rulez": {} }', '{ "projects": ["nope/tsconfig.json"] }']) {
    assert.equal(unknot(project({ ...base, '.unknot.json': config })).status, 2, config);
  }
  assert.equal(unknot(sample, sample).status, 2);
});

test('the hook checks the project with the baseline and sees paths with spaces', () => {
  const dir = project({
    'backend/.unknot.allow': '# format: 2\n# rules: module-cycle\n',
    'backend/a x/one.js': "import { two } from '../b x/two.js';\nexport const one = () => two();\n",
    'backend/b x/two.js': "import { one } from '../a x/one.js';\nexport const two = () => one();\n",
  });
  spawnSync('git', ['init', '-q', dir]);
  const out = spawnSync(process.execPath, [cli, 'hook'], { encoding: 'utf8', input: JSON.stringify({ cwd: path.join(dir, 'backend') }) });
  const message = JSON.parse(out.stdout);
  assert.equal(message.decision, 'block');
  assert.match(message.reason, /module-cycle/);
  assert.ok(!fs.existsSync(path.join(dir, '.unknot.allow')));
});

test('init records the debt, adds the Stop hook and the agent rules, and is safe to repeat', () => {
  const dir = temp();
  fs.cpSync(sample, dir, { recursive: true });
  fs.rmSync(path.join(dir, '.unknot.allow'), { force: true });
  fs.mkdirSync(path.join(dir, '.claude'));
  fs.writeFileSync(path.join(dir, '.claude', 'settings.json'), JSON.stringify({ model: 'x', hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo done' }] }] } }));
  const first = unknot('init', dir);
  assert.equal(first.status, 0, first.stderr);
  assert.ok(fs.existsSync(path.join(dir, '.unknot.allow')));
  const settings = JSON.parse(fs.readFileSync(path.join(dir, '.claude', 'settings.json'), 'utf8'));
  assert.equal(settings.model, 'x');
  assert.deepEqual(settings.hooks.Stop.map((group: { hooks: { command: string }[] }) => group.hooks[0]?.command), ['echo done', 'npx unknot hook']);
  assert.match(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), /npx unknot/);
  const again = unknot('init', dir);
  assert.equal(again.status, 0, again.stderr);
  assert.match(again.stdout, /already there/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, '.claude', 'settings.json'), 'utf8')).hooks.Stop.length, 2);
  assert.equal(unknot(dir).status, 0);
});

test('the score grades a project and every rule has a weight', async () => {
  const { RULES } = await import('../src/rules/index.ts');
  const { WEIGHTS, score, badge } = await import('../src/score.ts');
  for (const rule of RULES) assert.ok(rule.id in WEIGHTS, rule.id);
  assert.equal(score([finding('duplicate-type', 'a.ts#A <-> b.ts#A'), finding('shared-state', 'a.ts#s'), finding('wide-component', 'a.tsx#A')], 50).knots, 0);
  assert.equal(score([], 50).grade, 'A');
  assert.equal(score([finding('module-cycle', 'a <-> b')], 50).knots, 14.3);
  assert.equal(score([finding('field-leak', 'x.ts#X.a'), finding('field-leak', 'x.ts#X.b')], 700).knots, 3);
  assert.equal(score(Array.from({ length: 100 }, (_, i) => finding('tangle', `t${i}`)), 1000).grade, 'F');
  assert.match(badge(score([], 500)), /unknot-A-brightgreen/);
  const graded = unknot(sample, '--score');
  assert.equal(graded.status, 0, graded.stderr);
  assert.match(graded.stdout, /^unknot score: not graded, fewer than 50 source files \(\d+ findings in \d+ files\)/);
});

test('a handler slot assigned by the owner of a connection is not a field leak', () => {
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'client.ts': 'export class Client {\n  onmessage: ((data: string) => void) | null = null;\n  paused = false;\n  send(data: string) {\n    return data.length;\n  }\n}\n',
    'use/use.ts': "import { Client } from '../client';\nexport function wire(c: Client) {\n  c.onmessage = () => undefined;\n  c.paused = true;\n}\n",
  });
  assert.deepEqual(rulesOf(dir), ['field-leak client.ts#Client.paused']);
});

test('a require inside a function is lazy and does not close a cycle', () => {
  const lazy = project({ 'a/one.js': "export const one = () => require('../b/two.js').two();\n", 'b/two.js': "const { one } = require('../a/one.js');\nexport const two = () => one();\n" });
  assert.deepEqual(rulesOf(lazy), []);
  const eager = project({ 'a/one.js': "const { two } = require('../b/two.js');\nexport const one = () => two();\n", 'b/two.js': "const { one } = require('../a/one.js');\nexport const two = () => one();\n" });
  assert.deepEqual(rulesOf(eager), ['module-cycle a <-> b']);
});

test('long-file counts lines of code, not blank lines and comments', () => {
  const body = Array.from({ length: 20 }, (_, i) => `  // step ${i}\n\n  total += ${i};`).join('\n');
  const dir = project({ '.unknot.json': '{ "rules": { "long-file": { "max": 30 } } }', 'calc.js': `export function calc() {\n  let total = 0;\n${body}\n  return total;\n}\n` });
  assert.deepEqual(rulesOf(dir), []);
  const dense = project({ '.unknot.json': '{ "rules": { "long-file": { "max": 30 } } }', 'calc.js': `export function calc() {\n  let total = 0;\n${Array.from({ length: 40 }, (_, i) => `  total += ${i};`).join('\n')}\n  return total;\n}\n` });
  assert.deepEqual(rulesOf(dense), ['long-file calc.js']);
});

test('shallow-module leaves facades with real work, factory instances and unresolved interfaces alone', () => {
  const impl = 'export class Engine {\n  start(a: string) {\n    return a.length;\n  }\n  stop(a: string) {\n    return a.length;\n  }\n  reset(a: string) {\n    return a.length;\n  }\n}\nexport const make = () => new Engine();\n';
  const worker = "import { Engine } from './engine';\nexport class Car {\n  private engine = new Engine();\n  start(a: string) {\n    return this.engine.start(a);\n  }\n  stop(a: string) {\n    return this.engine.stop(a);\n  }\n  reset(a: string) {\n    return this.engine.reset(a);\n  }\n  drive(a: string) {\n    const n = a.length * 2;\n    return n + 1;\n  }\n  park(a: string) {\n    const n = a.length * 3;\n    return n + 1;\n  }\n  wash(a: string) {\n    const n = a.length * 4;\n    return n + 1;\n  }\n  sell(a: string) {\n    const n = a.length * 5;\n    return n + 1;\n  }\n}\n";
  const instance = "import { make } from './engine';\nconst engine = make();\nexport const start = (a: string) => engine.start(a);\nexport const stop = (a: string) => engine.stop(a);\nexport const reset = (a: string) => engine.reset(a);\n";
  const unresolved = "import type { Port } from 'not-installed';\nimport { Engine } from './engine';\nexport class Adapter implements Port {\n  private engine = new Engine();\n  start(a: string) {\n    return this.engine.start(a);\n  }\n  stop(a: string) {\n    return this.engine.stop(a);\n  }\n  reset(a: string) {\n    return this.engine.reset(a);\n  }\n}\n";
  const thin = "import { Engine } from './engine';\nexport class Thin {\n  private engine = new Engine();\n  start(a: string) {\n    return this.engine.start(a);\n  }\n  stop(a: string) {\n    return this.engine.stop(a);\n  }\n  reset(a: string) {\n    return this.engine.reset(a);\n  }\n}\n";
  const dir = project({ 'tsconfig.json': TSCONFIG, 'engine.ts': impl, 'car.ts': worker, 'instance.ts': instance, 'adapter.ts': unresolved, 'thin.ts': thin });
  assert.deepEqual(rulesOf(dir), ['shallow-module thin.ts']);
});

test('migrations and generated ui folders may be wide; vitest files are tests', () => {
  const files: Record<string, string> = {};
  for (let i = 0; i < 45; i++) {
    files[`db/migrations/m${i}.js`] = `export const up${i} = ${i};\n`;
    files[`web/components/ui/c${i}.js`] = `export const c${i} = ${i};\n`;
    files[`lib/f${i}.vitest.js`] = `export const t${i} = ${i};\n`;
    files[`core/k${i}.js`] = `export const k${i} = ${i};\n`;
  }
  assert.deepEqual(rulesOf(project(files)), ['wide-directory core']);
});

test('long-file does not count blank lines and comments after a template literal with a substitution', () => {
  const step = (i: number) => `  // step ${i}\n\n  /** doc ${i} */\n  total += \`\${total} and \${${i}}\`.length;`;
  const dir = project({ '.unknot.json': '{ "rules": { "long-file": { "max": 30 } } }', 'calc.js': `export function calc() {\n  let total = 0;\n${Array.from({ length: 20 }, (_, i) => step(i)).join('\n')}\n  return total;\n}\n` });
  assert.deepEqual(rulesOf(dir), []);
});

test('generated files, examples and dot folders are not product source', () => {
  const cycle = (dir: string) => ({ [`${dir}/a/one.ts`]: "import { two } from '../b/two';\nexport const one = () => two();\n", [`${dir}/b/two.ts`]: "import { one } from '../a/one';\nexport const two = () => one();\n" });
  const dir = project({
    'tsconfig.json': TSCONFIG,
    ...cycle('examples/demo'),
    ...cycle('.agents/tool'),
    ...cycle('app/examples'),
    'named/a/one.ts': "import { two } from '../b/two';\nexport const autoGeneratedIds = true;\nexport const one = () => two();\n",
    'named/b/two.ts': "import { one } from '../a/one';\nexport const two = () => one();\n",
    ...cycle('src/generated'),
    'gen/a/one.ts': "// Code generated by tool. DO NOT EDIT.\nimport { two } from '../b/two';\nexport const one = () => two();\n",
    'gen/b/two.ts': "/* @generated */\nimport { one } from '../a/one';\nexport const two = () => one();\n",
    ...cycle('src/real'),
  });
  assert.deepEqual(rulesOf(dir).sort(), ['module-cycle app/examples/a <-> app/examples/b', 'module-cycle named/a <-> named/b', 'module-cycle src/real/a <-> src/real/b']);
});

test('a callback slot of any name assigned from outside is not a field leak', () => {
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'registry.ts': 'export class Registry {\n  startCallback: ((id: string) => void) | undefined;\n  count = 0;\n  start(id: string) {\n    this.startCallback?.(id);\n  }\n}\n',
    'use/use.ts': "import { Registry } from '../registry';\nexport function wire(r: Registry) {\n  r.startCallback = () => undefined;\n  r.count = 1;\n}\n",
  });
  assert.deepEqual(rulesOf(dir), ['field-leak registry.ts#Registry.count']);
});

test('binding a prop to an event of a child is using it, not drilling it', () => {
  const dir = project({
    'tsconfig.json': TSX_CONFIG,
    'ui.tsx': 'export function Button(props: { onClick: () => void }) {\n  return <button onClick={props.onClick} />;\n}\n',
    'app.tsx': "import { Button } from './ui';\nexport function Top({ onKeep }: { onKeep: () => void }) {\n  return <Mid onKeep={onKeep} />;\n}\nexport function Mid({ onKeep }: { onKeep: () => void }) {\n  return <Low onKeep={onKeep} />;\n}\nexport function Low({ onKeep }: { onKeep: () => void }) {\n  return <Actions onKeep={onKeep} />;\n}\nexport function Actions({ onKeep }: { onKeep: () => void }) {\n  return <Button onClick={onKeep} />;\n}\n",
  });
  assert.deepEqual(rulesOf(dir), ['prop-drilling app.tsx#Top.onKeep']);
  const short = project({
    'tsconfig.json': TSX_CONFIG,
    'ui.tsx': 'export function Button(props: { onClick: () => void }) {\n  return <button onClick={props.onClick} />;\n}\n',
    'app.tsx': "import { Button } from './ui';\nexport function Top({ onKeep }: { onKeep: () => void }) {\n  return <Mid onKeep={onKeep} />;\n}\nexport function Mid({ onKeep }: { onKeep: () => void }) {\n  return <Actions onKeep={onKeep} />;\n}\nexport function Actions({ onKeep }: { onKeep: () => void }) {\n  return <Button onClick={onKeep} />;\n}\n",
  });
  assert.deepEqual(rulesOf(short), []);
  const renamed = project({
    'tsconfig.json': TSX_CONFIG,
    'app.tsx': "export function Page({ userId }: { userId: string }) {\n  return <Layout id={userId} />;\n}\nexport function Layout({ id }: { id: string }) {\n  return <Panel value={id} />;\n}\nexport function Panel({ value }: { value: string }) {\n  return <Leaf label={value} />;\n}\nexport function Leaf({ label }: { label: string }) {\n  return <b>{label}</b>;\n}\n",
  });
  assert.deepEqual(rulesOf(renamed), ['prop-drilling app.tsx#Page.userId']);
});

test('a callback handed down under a shorter or prefixed name is still drilled, wiring it to a plain event is using it', () => {
  const leaf = "export function Leaf({ onRetryProvider, onSave }: { onRetryProvider?: () => void; onSave?: () => void }) {\n  return <button onClick={onRetryProvider ?? onSave} />;\n}\n";
  const shorter = project({
    'tsconfig.json': TSX_CONFIG,
    'app.tsx': `export function Top({ onRetryModelProvider }: { onRetryModelProvider: () => void }) {\n  return <Mid onRetryProvider={onRetryModelProvider} />;\n}\nexport function Mid({ onRetryProvider }: { onRetryProvider: () => void }) {\n  return <Low onRetryProvider={onRetryProvider} />;\n}\nexport function Low({ onRetryProvider }: { onRetryProvider: () => void }) {\n  return <Leaf onRetryProvider={onRetryProvider} />;\n}\n${leaf}`,
  });
  assert.deepEqual(rulesOf(shorter), ['prop-drilling app.tsx#Top.onRetryModelProvider']);
  const prefixed = project({
    'tsconfig.json': TSX_CONFIG,
    'app.tsx': `export function Top({ handleSave }: { handleSave: () => void }) {\n  return <Mid handleSave={handleSave} />;\n}\nexport function Mid({ handleSave }: { handleSave: () => void }) {\n  return <Low onSave={handleSave} />;\n}\nexport function Low({ onSave }: { onSave: () => void }) {\n  return <Leaf onSave={onSave} />;\n}\n${leaf}`,
  });
  assert.deepEqual(rulesOf(prefixed), ['prop-drilling app.tsx#Top.handleSave']);
  const wired = project({
    'tsconfig.json': TSX_CONFIG,
    'app.tsx': "export function Top({ onFilterChange }: { onFilterChange: () => void }) {\n  return <Mid onFilterChange={onFilterChange} />;\n}\nexport function Mid({ onFilterChange }: { onFilterChange: () => void }) {\n  return <Low onChange={onFilterChange} />;\n}\nexport function Low({ onChange }: { onChange: () => void }) {\n  return <Field onChange={onChange} />;\n}\nexport function Field({ onChange }: { onChange: () => void }) {\n  return <input onChange={onChange} />;\n}\n",
  });
  assert.deepEqual(rulesOf(wired), []);
});

test('the score counts one knot per hub class, per drilling component and per forwardRef pair', async () => {
  const { score } = await import('../src/score.ts');
  const hub = ['a.ts#A', 'b.ts#B', 'c.ts#C', 'd.ts#D'].map((other) => finding('tangle', ['cfg.ts#Config', other].sort().join(' ~ ')));
  assert.equal(score(hub, 700).knots, 3);
  assert.equal(score([...hub, finding('tangle', 'x.ts#X ~ y.ts#Y')], 700).knots, 6);
  assert.equal(score([finding('prop-drilling', 'app.tsx#Top.a'), finding('prop-drilling', 'app.tsx#Top.b')], 700).knots, 2);
  assert.equal(score([finding('forward-ref', 'm.ts#AModule->BModule'), finding('tangle', 'm.ts#AModule ~ n.ts#BModule')], 700).knots, 3);
  assert.equal(score([finding('forward-ref', 'x/m.ts#AModule->BModule'), finding('tangle', 'y/m.ts#AModule ~ y/n.ts#BModule')], 700).knots, 6);
});

test('a dictionary with a few formatter functions is still data, not a long file', () => {
  const entries = Array.from({ length: 60 }, (_, i) => `  key${i}: 'value ${i}',`).join('\n');
  const dict = `export const EN = {\n${entries}\n  count: (n) => String(n),\n};\nexport default {\n${entries}\n};\n`;
  assert.deepEqual(rulesOf(project({ '.unknot.json': '{ "rules": { "long-file": { "max": 30 } } }', 'i18n.js': dict })), []);
  const handlers = `export const handlers = {\n${Array.from({ length: 20 }, (_, i) => `  h${i}(a) {\n    return a + ${i};\n  },`).join('\n')}\n};\n`;
  assert.deepEqual(rulesOf(project({ '.unknot.json': '{ "rules": { "long-file": { "max": 30 } } }', 'handlers.js': handlers })), ['long-file handlers.js']);
});

test('a cycle that closes only through a barrel names the direct imports', () => {
  const bodyOf = (dir: string) => (JSON.parse(unknot(dir, '--format', 'json').stdout).findings as Finding[]).filter((f) => f.rule === 'import-cycle').map((f) => f.body);
  const barrel = project({
    'tsconfig.json': TSCONFIG,
    'src/cart/index.ts': "export { total } from './total';\nexport { price } from './price';\n",
    'src/cart/total.ts': "import { price } from './index';\nexport const total = () => price() * 2;\n",
    'src/cart/price.ts': 'export const price = () => 1;\n',
  });
  assert.deepEqual(bodyOf(barrel), [['closes only through a barrel, the cheap fix:', '  src/cart/total.ts imports src/cart/index.ts: import src/cart/price.ts directly']]);
  const loading = project({
    'tsconfig.json': TSCONFIG,
    'src/cart/index.ts': "import './register';\nexport { total } from './total';\nexport { price } from './price';\n",
    'src/cart/register.ts': 'console.log(1);\n',
    'src/cart/total.ts': "import { price } from './index';\nexport const total = () => price() * 2;\n",
    'src/cart/price.ts': 'export const price = () => 1;\n',
  });
  assert.deepEqual(bodyOf(loading)[0]!.slice(2), ['  src/cart/index.ts also loads ./register for side effects: keep those imports where they still run first']);
  const real = project({
    'tsconfig.json': TSCONFIG,
    'src/cart/index.ts': "export { total } from './total';\nexport { price } from './price';\n",
    'src/cart/total.ts': "import { price } from './index';\nexport const total = () => price() * 2;\n",
    'src/cart/price.ts': "import { total } from './index';\nexport const price = (): number => (total.length ? 1 : 2);\n",
  });
  assert.deepEqual(bodyOf(real), [['in the cycle: src/cart/index.ts, src/cart/price.ts, src/cart/total.ts']]);
});

const findingsOf = (dir: string, rule: string) => (JSON.parse(unknot(dir, '--all', '--format', 'json').stdout).findings as Finding[]).filter((f) => f.rule === rule);

test('a type declared twice with the same members in one package is a duplicate, across packages it is not', () => {
  const user = 'export interface User {\n  id: string;\n  name: string;\n  email: string;\n  role: string;\n}\n';
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'package.json': '{}',
    'src/a/user.ts': user,
    'src/b/account.ts': 'export interface User {\n  role: string;\n  email: string;\n  id: string;\n  name: string;\n}\nexport type Pair = { a: number; b: number; c: number };\n',
    'src/c/other.ts': 'export interface User {\n  id: number;\n  name: string;\n  email: string;\n  role: string;\n}\nexport type Pair = { a: number; b: number; c: number };\n',
    'web/package.json': '{}',
    'web/user.ts': user,
  });
  assert.deepEqual(findingsOf(dir, 'duplicate-type').map((f) => f.key), ['src/a/user.ts#User <-> src/b/account.ts#User']);
});

test('module state written from two other files is shared state; one writer, a handler slot and a regex are not', () => {
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'src/store.ts': 'export const cache = new Map<string, number>();\nexport const settings = { retries: 1, onDone: null as null | (() => void) };\nexport const single: string[] = [];\nexport const PATTERN = /a/g;\n',
    'src/a.ts': "import { cache, settings, single, PATTERN } from './store';\ncache.set('a', 1);\nsettings.onDone = () => undefined;\nsingle.push('a');\nPATTERN.lastIndex = 0;\nexport const size = () => cache.size;\n",
    'src/b.ts': "import { cache, settings, PATTERN } from './store';\nexport const slow = () => {\n  settings.retries = 5;\n  settings.onDone = () => undefined;\n  cache.delete('a');\n  PATTERN.lastIndex = 0;\n};\n",
    'src/c.ts': "import { settings } from './store';\nexport const fast = () => {\n  settings.retries = 0;\n};\n",
    'src/store.test-support.ts': "import { single } from './store';\nexport const reset = () => single.splice(0);\n",
  });
  assert.deepEqual(findingsOf(dir, 'shared-state').map((f) => f.key), ['src/store.ts#cache', 'src/store.ts#settings']);
});

test('a component with too many state hooks and effects is wide', () => {
  const states = Array.from({ length: 14 }, (_, i) => `  const [s${i}, set${i}] = useState(${i});`).join('\n');
  const dir = project({
    'tsconfig.json': TSX_CONFIG,
    'react.d.ts': 'declare module "react" {\n  export function useState<T>(v: T): [T, (v: T) => void];\n  export function useEffect(fn: () => void, deps?: unknown[]): void;\n}\ndeclare namespace JSX { interface IntrinsicElements { [name: string]: unknown } }\n',
    'src/Wide.tsx': `import { useState, useEffect } from 'react';\nexport function Wide() {\n${states}\n  useEffect(() => { const inner = () => useState(0); void inner; }, []);\n  useEffect(() => undefined, []);\n  return <div>{s0}</div>;\n}\nexport function Narrow() {\n  const [a] = useState(0);\n  return <div>{a}</div>;\n}\n`,
  });
  assert.deepEqual(findingsOf(dir, 'wide-component').map((f) => f.key), ['src/Wide.tsx#Wide']);
});

test('an awaited import() at the top level of a module is a load-time import, a lazy one is not', () => {
  const awaited = project({
    'tsconfig.json': TSCONFIG,
    'src/a/host.ts': "const plugin = await import('../b/plugin');\nexport const host = () => plugin.name;\n",
    'src/b/plugin.ts': "import { host } from '../a/host';\nexport const name = 'p';\nexport const run = () => host();\n",
  });
  assert.deepEqual(rulesOf(awaited), ['module-cycle src/a <-> src/b']);
  const lazy = project({
    'tsconfig.json': TSCONFIG,
    'src/a/host.ts': "export const host = async () => (await import('../b/plugin')).name;\nvoid import('../b/plugin');\n",
    'src/b/plugin.ts': "import { host } from '../a/host';\nexport const name = 'p';\nexport const run = () => host();\n",
  });
  assert.deepEqual(rulesOf(lazy), []);
});

test('a baselined folder cycle does not cover a new file loop inside one of its folders', async () => {
  const files = {
    'tsconfig.json': TSCONFIG,
    'src/a/x.ts': "import { z } from '../b/z';\nexport const x = (): number => z();\n",
    'src/b/z.ts': "import { x } from '../a/x';\nexport const z = (): number => x();\n",
  };
  const dir = project(files);
  unknot(dir, '--update-allow');
  assert.match(fs.readFileSync(path.join(dir, '.unknot.allow'), 'utf8'), /# format: 2/);
  fs.mkdirSync(path.join(dir, 'src/a/deep'));
  fs.writeFileSync(path.join(dir, 'src/a/deep/p.ts'), "import { q } from './q';\nexport const p = (): number => q();\n");
  fs.writeFileSync(path.join(dir, 'src/a/deep/q.ts'), "import { p } from './p';\nexport const q = (): number => p();\n");
  const run = unknot(dir);
  assert.equal(run.status, 1);
  assert.match(run.stdout, /import-cycle 1/);
  const { score } = await import('../src/score.ts');
  const inner = { ...finding('import-cycle', 'src/a/x.ts <-> src/a/y.ts'), part: 'module-cycle' };
  assert.equal(score([finding('module-cycle', 'src/a <-> src/b'), inner], 700).knots, score([finding('module-cycle', 'src/a <-> src/b')], 700).knots);
  assert.ok(score([finding('module-cycle', 'src/a <-> src/b'), finding('import-cycle', 'src/a/p.ts <-> src/a/q.ts')], 700).knots > score([finding('module-cycle', 'src/a <-> src/b')], 700).knots);
  fs.writeFileSync(path.join(dir, 'src/a/deep/q.ts'), 'export const q = (): number => 1;\n');
  fs.writeFileSync(path.join(dir, 'src/a/r.ts'), "import { p } from './deep/p';\nexport const r = (): number => p();\n");
  fs.writeFileSync(path.join(dir, 'src/a/deep/p.ts'), "import { r } from '../r';\nexport const p = (): number => r();\n");
  assert.match(unknot(dir).stdout, /import-cycle 1/);
});

test('a baseline written by an older unknot asks to be adopted instead of failing on loops it used to hide', () => {
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'src/a/x.ts': "import { y } from './y';\nimport { z } from '../b/z';\nexport const x = (): number => y() + z();\n",
    'src/a/y.ts': "import { x } from './x';\nexport const y = (): number => x();\n",
    'src/b/z.ts': "import { x } from '../a/x';\nexport const z = (): number => x();\n",
    '.unknot.allow': '# rules: import-cycle module-cycle\nmodule-cycle src/a <-> src/b\n',
  });
  const old = unknot(dir);
  assert.equal(old.status, 1);
  assert.match(old.stdout, /1 finding is not in it; run `unknot --adopt` once/);
  assert.equal(JSON.parse(unknot(dir, '--format', 'json').stdout).baseline, 'outdated');
  assert.equal(unknot(dir, '--adopt').status, 0);
  const text = fs.readFileSync(path.join(dir, '.unknot.allow'), 'utf8');
  assert.match(text, /# format: 2/);
  assert.match(text, /import-cycle src\/a\/x\.ts <-> src\/a\/y\.ts/);
  assert.doesNotMatch(unknot(dir).stdout, /unknot --adopt/);
});

test('files are tests by suffix, not by name, and only an explicit header marks generated code', () => {
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'src/commands/eval.ts': "import { run } from '../runner/run';\nexport const evalCommand = () => run();\n",
    'src/runner/run.ts': "import { evalCommand } from '../commands/eval';\nexport const run = (): unknown => evalCommand;\n",
    'src/menu/order.ts': "// do not edit the order without updating docs\nimport { bill } from '../billing/bill';\nexport const order = () => bill();\n",
    'src/billing/bill.ts': "import { order } from '../menu/order';\nexport const bill = (): unknown => order;\n",
    'src/gen/a.ts': "// Code generated by tool. DO NOT EDIT.\nimport { b } from '../other/b';\nexport const a = () => b();\n",
    'src/other/b.ts': "import { a } from '../gen/a';\nexport const b = (): unknown => a;\n",
    'src/runner/run.eval.ts': "import { run } from './run';\nexport const check = () => run();\n",
  });
  assert.deepEqual(rulesOf(dir), ['module-cycle src/billing <-> src/menu', 'module-cycle src/commands <-> src/runner']);
});

test('a root jsconfig.json gives plain JavaScript its path aliases; imports of own code that do not resolve are counted', () => {
  const cycle = { 'src/a/a.js': "import { b } from '@/b/b';\nexport const a = () => b();\n", 'src/b/b.js': "import { a } from '@/a/a';\nexport const b = () => a();\n" };
  const js = project({ 'jsconfig.json': '{ "compilerOptions": { "baseUrl": ".", "paths": { "@/*": ["src/*"] } }, "include": ["src/**/*.js"] }', 'server/x/x.js': "import { y } from '../y/y';\nexport const x = () => y();\n", 'server/y/y.js': "import { x } from '../x/x';\nexport const y = () => x();\n", ...cycle });
  assert.deepEqual(rulesOf(js), ['module-cycle server/x <-> server/y', 'module-cycle src/a <-> src/b']);
  const lost = project({
    'tsconfig.json': '{ "extends": "@acme/tsconfig/base.json", "compilerOptions": { "noEmit": true }, "include": ["**/*.ts"] }',
    'package.json': '{ "name": "root" }',
    'packages/ui/package.json': '{ "name": "@acme/ui" }',
    'packages/ui/index.ts': 'export const ui = 1;\n',
    'src/a/a.ts': "import { b } from '@/b/b';\nimport { ui } from '@acme/ui';\nimport '~/styles/globals.css';\nimport type { T } from '@/types';\nimport { z } from 'zod';\nexport const a = (t: T) => [b, ui, z, t];\n",
    'src/b/b.ts': 'export const b = 1;\n',
  });
  assert.deepEqual(rulesOf(lost), []);
  assert.match(unknot(lost).stdout, /1 import of this project's own code did not resolve/);
  assert.equal(JSON.parse(unknot(lost, '--format', 'json').stdout).unresolved, 1);
  const sibling = project({
    'tsconfig.json': '{ "extends": "@acme/tsconfig/base.json", "compilerOptions": { "noEmit": true }, "include": ["**/*.ts"] }',
    'src/api/index.ts': 'export const api = 1;\n',
    'src/features/cart/cart.ts': "import { api } from '@/api';\nexport const cart = () => api;\n",
    'src/features/cart/api.ts': "import { cart } from './cart';\nexport const local = () => cart();\n",
  });
  assert.deepEqual(rulesOf(sibling), []);
});

test('a Svelte 5 .svelte.ts module is a real file, not the script of a component', () => {
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'src/lib/toast.svelte.ts': "import { log } from '../log/log';\nexport const toast = () => log();\n",
    'src/log/log.ts': "import { toast } from '../lib/toast.svelte';\nexport const log = (): unknown => toast;\n",
  });
  const found = findingsOf(dir, 'module-cycle');
  assert.deepEqual(found.map((f) => f.key), ['src/lib <-> src/log']);
  assert.ok(found[0]!.notes.some((n) => n.includes('src/lib/toast.svelte.ts')));
});

test('key and ref are consumed by React, a framework entry point and a wrapper with defaults are not shallow', () => {
  const drill = (sidebar: string) => ({
    'tsconfig.json': TSX_CONFIG,
    'jsx.d.ts': 'declare namespace JSX { interface IntrinsicElements { [name: string]: unknown } interface IntrinsicAttributes { key?: string } }\n',
    'src/Page.tsx': "import { Shell } from './Shell';\nexport function Page({ id }: { id: string }) {\n  return <Shell id={id} />;\n}\n",
    'src/Shell.tsx': "import { Sidebar } from './Sidebar';\nexport function Shell({ id }: { id: string }) {\n  return <Sidebar id={id} />;\n}\n",
    'src/Sidebar.tsx': `import { Editor } from './Editor';\nexport function Sidebar({ id }: { id: string }) {\n  return ${sidebar};\n}\n`,
    'src/Editor.tsx': 'export function Editor(props: { id?: string }) {\n  return <div>{props.id}</div>;\n}\n',
  });
  assert.deepEqual(rulesOf(project(drill('<Editor id={id} />'))), ['prop-drilling src/Page.tsx#Page.id']);
  const keyed = project(drill('<Editor key={id} />'));
  assert.deepEqual(rulesOf(keyed), []);
  const next = project({
    'tsconfig.json': TSCONFIG,
    'src/db.ts': 'export const create = (a: string) => a;\nexport const update = (a: string) => a;\nexport const remove = (a: string) => a;\nexport const fetchJson = <T>(url: string, retries: number): T => ({ url, retries }) as T;\n',
    'src/app/actions.ts': "'use server';\nimport { create, update, remove } from '../db';\nexport async function createUser(a: string) {\n  return create(a);\n}\nexport async function updateUser(a: string) {\n  return update(a);\n}\nexport async function removeUser(a: string) {\n  return remove(a);\n}\n",
    'src/app/api/route.ts': "import { create, update, remove } from '../../db';\nexport const GET = (a: string) => create(a);\nexport const POST = (a: string) => update(a);\nexport const DELETE = (a: string) => remove(a);\n",
    'src/client.ts': "import { fetchJson } from './db';\nexport const user = (url: string, retries = 3) => fetchJson<{ id: string }>(url, retries);\nexport const team = (url: string, retries = 3) => fetchJson<{ id: string }>(url, retries);\nexport const plan = (url: string, retries = 3) => fetchJson<{ id: string }>(url, retries);\n",
  });
  assert.deepEqual(rulesOf(next), []);
});

test('an ORM entity is data: its fields may be assigned and two entities may name each other', () => {
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'orm.d.ts': 'declare function Entity(): ClassDecorator;\ndeclare function OneToMany(a: () => unknown): PropertyDecorator;\ndeclare function ManyToOne(a: () => unknown): PropertyDecorator;\ndeclare function BeforeInsert(): MethodDecorator;\n',
    'src/user.entity.ts': "import { Post } from './post.entity';\n@Entity()\nexport class User {\n  name = '';\n  @OneToMany(() => Post)\n  posts: Post[] = [];\n  @BeforeInsert()\n  touch() {\n    this.name = this.name.trim();\n  }\n}\n",
    'src/post.entity.ts': "import { User } from './user.entity';\n@Entity()\nexport class Post {\n  @ManyToOne(() => User)\n  author: User | null = null;\n}\n",
    'src/users.service.ts': "import { User } from './user.entity';\nexport const rename = (user: User, name: string) => {\n  user.name = name;\n};\n",
  });
  assert.deepEqual(rulesOf(dir), ['import-cycle src/post.entity.ts <-> src/user.entity.ts']);
});

test('Angular erases the type of an @Input, inject() of a value token is not a collaborator', () => {
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'node_modules/@angular/core/index.d.ts': 'export declare function Component(o: unknown): ClassDecorator;\nexport declare function Input(): PropertyDecorator;\nexport declare function inject<T>(token: unknown): T;\nexport declare class InjectionToken<T> {\n  constructor(name: string);\n  readonly kind: T;\n}\n',
    'node_modules/@angular/core/package.json': '{ "name": "@angular/core", "types": "index.d.ts" }',
    'src/table/table.component.ts': "import { Component } from '@angular/core';\nimport { RowComponent } from '../row/row.component';\n@Component({ imports: [RowComponent] })\nexport class TableComponent {}\n",
    'src/row/row.component.ts': "import { Component, Input } from '@angular/core';\nimport { TableComponent } from '../table/table.component';\n@Component({})\nexport class RowComponent {\n  @Input() table: TableComponent | undefined;\n}\n",
    'src/tokens.ts': "import { InjectionToken } from '@angular/core';\n" + Array.from({ length: 11 }, (_, i) => `export const T${i} = new InjectionToken<string>('t${i}');`).join('\n') + '\n',
    'src/values.component.ts': "import { Component, inject } from '@angular/core';\nimport * as t from './tokens';\n@Component({})\nexport class ValuesComponent {\n" + Array.from({ length: 11 }, (_, i) => `  v${i} = inject<string>(t.T${i});`).join('\n') + '\n}\n',
  });
  assert.deepEqual(rulesOf(dir), []);
});

test('shared state sees writes below the first field; plain page scripts and enums are left alone', () => {
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'src/store.ts': 'export const store = { items: [] as string[], user: { name: "" } };\n',
    'src/a.ts': "import { store } from './store';\nexport const add = (x: string) => store.items.push(x);\n",
    'src/b.ts': "import { store } from './store';\nexport const rename = (x: string) => {\n  store.user.name = x;\n};\n",
    'src/c.ts': "import { store } from './store';\nexport const count = () => store.items.length + store.user.name.length;\n",
  });
  assert.deepEqual(rulesOf(dir), ['shared-state src/store.ts#store']);
  const pages = project({ 'js/cart.js': 'const state = { n: 0 };\nstate.n = 1;\n', 'js/home.js': 'const state = { n: 0 };\nstate.n = 2;\n', 'js/checkout.js': 'const state = { n: 0 };\nstate.n = 3;\n' });
  assert.deepEqual(rulesOf(pages), []);
  const codes = project({ '.unknot.json': '{ "rules": { "long-file": { "max": 30 } } }', 'codes.ts': `export enum Code {\n${Array.from({ length: 60 }, (_, i) => `  C${i} = ${i},`).join('\n')}\n}\n` });
  assert.deepEqual(rulesOf(codes), []);
});

test('an older baseline is not a pass: it asks for one adopt, and after that only new knots fail', () => {
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'src/store.ts': 'export const store = { items: [] as string[] };\n',
    'src/a.ts': "import { store } from './store';\nexport const add = (x: string) => store.items.push(x);\n",
    'src/b.ts': "import { store } from './store';\nexport const drop = () => store.items.pop();\n",
    'src/commands/test.ts': "import { run } from '../runner/run';\nexport const testCommand = () => run();\n",
    'src/runner/run.ts': "import { testCommand } from '../commands/test';\nexport const run = (): unknown => testCommand;\n",
    '.unknot.allow': '# rules: duplicate-type field-leak forward-ref import-cycle long-file module-cycle prop-drilling shallow-module shared-state tangle wide-component wide-directory wide-injection\n',
  });
  const first = unknot(dir);
  assert.equal(first.status, 1);
  assert.match(first.stdout, /2 findings are not in it; run `unknot --adopt` once/);
  assert.equal(unknot(dir, '--adopt').status, 0);
  const after = unknot(dir);
  assert.equal(after.status, 0);
  assert.doesNotMatch(after.stdout, /unknot --adopt/);
  fs.writeFileSync(path.join(dir, 'src/c.ts'), "import { store } from './store';\nexport const state = { n: 0 };\nexport const clear = () => store.items.splice(0);\n");
  fs.writeFileSync(path.join(dir, 'src/d.ts'), "import { state } from './c';\nexport const one = () => {\n  state.n = 1;\n};\n");
  fs.writeFileSync(path.join(dir, 'src/e.ts'), "import { state } from './c';\nexport const two = () => {\n  state.n = 2;\n};\n");
  assert.equal(unknot(dir).status, 1);
});

test('prose that mentions generation does not hide a file, a generated header does', () => {
  const pair = (header: string) => ({
    'tsconfig.json': TSCONFIG,
    'src/g1/a.ts': `${header}\nimport { b } from '../g2/b';\nexport const a = () => b();\n`,
    'src/g2/b.ts': "import { a } from '../g1/a';\nexport const b = (): unknown => a;\n",
  });
  const prose = [
    '/** Renders the invoice PDF generated from the order. */',
    '// Thin wrapper around the client generated by openapi-ts.',
    '/** Loads the generated file from disk and validates it against the schema. */',
    '// Reads the manifest; the output file is generated lazily on first request.',
    '// These defaults are load-bearing. Do not modify.',
    '// The cache is automatically generated on startup.',
    '/** Parser for auto-generated OpenAPI specs. */',
    '// Handles the @generated marker of other tools.',
    '// do not edit the order without updating docs',
    '// Callers do not edit',
    '// Order matters here, do not edit - see docs/ordering.md',
  ];
  for (const text of prose) assert.deepEqual(rulesOf(project(pair(text))), ['module-cycle src/g1 <-> src/g2'], text);
  const headers = [
    '// THIS FILE IS GENERATED. DO NOT EDIT IT.',
    '// Code generated by protoc-gen-ts. DO NOT EDIT.',
    '/* eslint-disable */\n// @generated',
    '/**\n * @generated SignedSource<<abc>>\n */',
    '// This file was automatically generated.',
    '// DO NOT EDIT',
    '// AUTO-GENERATED FILE - DO NOT MODIFY',
    '// DO NOT EDIT THIS FILE DIRECTLY',
    '// Do not edit this file manually',
    '/* DO NOT EDIT THIS FILE BY HAND, run yarn codegen */',
    '// Generated by orval v6',
    '// Autogenerated from schema.graphql',
  ];
  for (const text of headers) assert.deepEqual(rulesOf(project(pair(text))), [], text);
});

test('a Svelte component and a module of the same name are both read', () => {
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'src/a/Counter.svelte': "<script lang=\"ts\">\n  import { log } from '../b/log';\n  log();\n</script>\n<p>count</p>\n",
    'src/a/Counter.svelte.ts': 'export const count = { value: 0 };\n',
    'src/b/log.ts': "import Counter from '../a/Counter.svelte';\nexport const log = (): unknown => Counter;\n",
    'src/c/use.ts': "import { count } from '../a/Counter.svelte.ts';\nexport const use = () => count.value;\n",
  });
  const found = findingsOf(dir, 'module-cycle');
  assert.deepEqual(found.map((f) => f.key), ['src/a <-> src/b']);
  assert.ok(found[0]!.notes.some((n) => n.includes('src/a/Counter.svelte ->') || n.includes('-> src/a/Counter.svelte')));
  assert.equal(JSON.parse(unknot(dir, '--all', '--format', 'json').stdout).files, 4);
});

test('Angular keeps only decorated constructor types; inject() through a namespace counts; state held by a class is a field leak only', () => {
  const core = {
    'node_modules/@angular/core/index.d.ts': 'export declare function Component(o: unknown): ClassDecorator;\nexport declare function Injectable(): ClassDecorator;\nexport declare function inject<T>(token: unknown): T;\nexport declare class InjectionToken<T> {\n  constructor(name: string);\n  readonly kind: T;\n}\n',
    'node_modules/@angular/core/package.json': '{ "name": "@angular/core", "types": "index.d.ts" }',
  };
  const plain = project({
    'tsconfig.json': TSCONFIG,
    ...core,
    'src/user/user.service.ts': "import { Injectable } from '@angular/core';\nimport { PageModel } from '../page/page.model';\n@Injectable()\nexport class UserService {\n  open() {\n    return new PageModel(this);\n  }\n}\n",
    'src/page/page.model.ts': "import { InjectionToken } from '@angular/core';\nimport { UserService } from '../user/user.service';\nexport const TOKEN = new InjectionToken<string>('t');\nexport class PageModel {\n  constructor(public owner: UserService) {}\n}\n",
  });
  assert.deepEqual(rulesOf(plain), []);
  const injected = project({
    'tsconfig.json': TSCONFIG,
    ...core,
    'src/services.ts': Array.from({ length: 11 }, (_, i) => `export class S${i} {\n  run() {\n    return ${i};\n  }\n}`).join('\n') + '\n',
    'src/ns.component.ts': "import { Component, inject } from '@angular/core';\nimport * as s from './services';\n@Component({})\nexport class NsComponent {\n" + Array.from({ length: 11 }, (_, i) => `  s${i} = inject<s.S${i}>(s.S${i});`).join('\n') + '\n}\n',
  });
  assert.deepEqual(rulesOf(injected), ['wide-injection src/ns.component.ts#NsComponent']);
  const held = project({
    'tsconfig.json': TSCONFIG,
    'src/svc.ts': 'export class Service {\n  items: string[] = [];\n  count = 0;\n  size() {\n    return this.items.length;\n  }\n}\nexport const service = new Service();\n',
    'src/a.ts': "import { service } from './svc';\nexport const add = (x: string) => service.items.push(x);\n",
    'src/b.ts': "import { service } from './svc';\nexport const bump = () => {\n  service.count = 1;\n  service.items.push('b');\n};\n",
  });
  assert.deepEqual(rulesOf(held), ['field-leak src/svc.ts#Service.count', 'field-leak src/svc.ts#Service.items']);
});

test('value objects are not collaborators, a Function slot is a handler, an entity with behaviour still leaks', () => {
  const values = Array.from({ length: 10 }, (_, i) => `readonly v${i}: V${i}`).join(', ');
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'src/values.ts': Array.from({ length: 10 }, (_, i) => `export class V${i} {\n  constructor(readonly amount: number) {}\n}`).join('\n') + '\n',
    'src/order.ts': `import { ${Array.from({ length: 10 }, (_, i) => `V${i}`).join(', ')} } from './values';\nexport class Order {\n  constructor(${values}) {}\n  total() {\n    return this.v0.amount;\n  }\n}\n`,
    'src/sock.ts': 'export class Sock {\n  onmessage: Function | null = null;\n  send() {\n    return this.onmessage;\n  }\n}\n',
    'src/use.ts': "import { Sock } from './sock';\nexport const wire = (s: Sock) => {\n  s.onmessage = () => undefined;\n};\n",
  });
  assert.deepEqual(rulesOf(dir), []);
  const entity = project({
    'tsconfig.json': TSCONFIG,
    'orm.d.ts': 'declare function Entity(): ClassDecorator;\ndeclare function BeforeInsert(): MethodDecorator;\n',
    'src/order.ts': "@Entity()\nexport class Order {\n  status = 'new';\n  pay() {\n    if (this.status === 'new') this.status = 'paid';\n  }\n}\n",
    'src/note.ts': "@Entity()\nexport class Note {\n  text = '';\n  @BeforeInsert()\n  trim() {\n    this.text = this.text.trim();\n  }\n}\n",
    'src/admin.ts': "import { Order } from './order';\nimport { Note } from './note';\nexport const force = (o: Order, n: Note) => {\n  o.status = 'paid';\n  n.text = 'x';\n};\n",
  });
  assert.deepEqual(rulesOf(entity), ['field-leak src/order.ts#Order.status']);
});

test('a project under 50 files is not graded', async () => {
  const { score, scoreLine, badge } = await import('../src/score.ts');
  const tiny = score([finding('module-cycle', 'a <-> b')], 2);
  assert.equal(tiny.grade, 'n/a');
  assert.match(scoreLine(tiny), /not graded, fewer than 50 source files/);
  assert.match(badge(tiny), /unknot-n%2Fa-lightgrey/);
  assert.equal(score([], 50).grade, 'A');
});

test('second review: dotted alias names and overlapping projects are counted once, assets with a query are not', () => {
  const dir = project({
    'tsconfig.json': '{ "extends": "@acme/tsconfig/base.json", "compilerOptions": { "noEmit": true }, "include": ["src/**/*.ts"] }',
    'tsconfig.app.json': '{ "extends": "@acme/tsconfig/base.json", "compilerOptions": { "noEmit": true }, "include": ["src/**/*.ts"] }',
    'src/users/users.service.ts': "import { orders } from '@/orders/orders.service';\nimport { app } from '@/config/app.config';\nimport icon from '@/assets/icon.svg?url';\nimport helper from '#internal/helper';\nexport const users = () => [orders, app, icon, helper];\n",
    'src/orders/orders.service.ts': 'export const orders = 1;\n',
    'src/config/app.config.ts': 'export const app = 1;\n',
  });
  assert.equal(JSON.parse(unknot(dir, '--format', 'json').stdout).unresolved, 3);
});

test('second review: a class with inherited behaviour is a collaborator, a DOM handle is not module state, Promise.all of imports is awaited', () => {
  const repos = Array.from({ length: 10 }, (_, i) => `readonly r${i}: R${i}`).join(', ');
  const dir = project({
    'tsconfig.json': '{ "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler", "strict": true, "noEmit": true, "lib": ["ES2022", "DOM"] }, "include": ["**/*.ts"] }',
    'src/repo/base.ts': 'export class Base<T> {\n  find(id: T) {\n    return id;\n  }\n}\n',
    'src/repo/repos.ts': "import { Base } from './base';\n" + Array.from({ length: 10 }, (_, i) => `export class R${i} extends Base<string> {}`).join('\n') + '\n',
    'src/repo/facade.ts': `import { ${Array.from({ length: 10 }, (_, i) => `R${i}`).join(', ')} } from './repos';\nexport class Facade {\n  constructor(${repos}) {}\n  all() {\n    return this.r0;\n  }\n}\n`,
    'src/dom.ts': "export const panel = document.createElement('div');\nexport const settings = { mode: 'a' };\n",
    'src/one.ts': "import { panel, settings } from './dom';\nexport const show = () => {\n  panel.style.display = 'block';\n  settings.mode = 'b';\n};\n",
    'src/two.ts': "import { panel, settings } from './dom';\nexport const hide = () => {\n  panel.style.display = 'none';\n  settings.mode = 'c';\n};\n",
    'src/v/host.ts': "const [w] = await Promise.all([import('../w/plugin')]);\nexport const host = () => w.name;\n",
    'src/w/plugin.ts': "import { host } from '../v/host';\nexport const name = 'p';\nexport const run = () => host();\n",
  });
  assert.deepEqual(rulesOf(dir), ['module-cycle src/v <-> src/w', 'shared-state src/dom.ts#settings', 'wide-injection src/repo/facade.ts#Facade']);
});

test('second review: with a baselined folder cycle still present, a new loop across its folders is not excused by it', () => {
  const dir = project({
    'tsconfig.json': TSCONFIG,
    'src/main.ts': "import { x } from './a/x';\nexport const main = (): number => x();\n",
    'src/a/x.ts': "import { z } from '../b/z';\nexport const x = (): number => z();\n",
    'src/b/z.ts': "import { x } from '../a/x';\nexport const z = (): number => x();\n",
    'src/a/free.ts': 'export const free = (): number => 1;\n',
    'src/b/alone.ts': 'export const alone = (): number => 2;\n',
  });
  unknot(dir, '--update-allow');
  fs.writeFileSync(path.join(dir, 'src/a/free.ts'), "import { alone } from '../b/alone';\nexport const free = (): number => alone();\n");
  fs.writeFileSync(path.join(dir, 'src/b/alone.ts'), "import { main } from '../main';\nexport const alone = (): number => main.length;\n");
  fs.writeFileSync(path.join(dir, 'src/main.ts'), "import { x } from './a/x';\nimport { free } from './a/free';\nexport const main = (): number => x() + free();\n");
  const run = unknot(dir, '--all', '--format', 'json');
  const found = JSON.parse(run.stdout).findings as (Finding & { status: string })[];
  assert.ok(found.filter((f) => f.rule === 'import-cycle').every((f) => f.status === 'new'), JSON.stringify(found.map((f) => [f.rule, f.key, f.status])));
});

test('workspace packages resolve to their source without node_modules, so cycles between packages are seen', () => {
  const dir = project({
    'package.json': '{ "name": "root", "workspaces": ["packages/*"] }',
    'packages/a/package.json': '{ "name": "@acme/a", "main": "./dist/index.js", "types": "./dist/index.d.ts" }',
    'packages/a/tsconfig.json': TSCONFIG,
    'packages/a/src/index.ts': "export { a } from './a';\n",
    'packages/a/src/a.ts': "import { b } from '@acme/b';\nexport const a = (): unknown => b;\n",
    'packages/b/package.json': '{ "name": "@acme/b", "exports": { ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" }, "./tools/*": "./dist/tools/*.js" } }',
    'packages/b/tsconfig.json': TSCONFIG,
    'packages/b/src/index.ts': "import { a } from '@acme/a';\nimport { gone } from '@acme/b/missing';\nimport { tool } from '@acme/b/tools/hammer';\nexport const b = (): unknown => [a, gone, tool];\n",
    'packages/b/src/tools/hammer.ts': 'export const tool = 1;\n',
  });
  const out = JSON.parse(unknot(dir, '--all', '--format', 'json').stdout);
  assert.deepEqual((out.findings as Finding[]).map((f) => `${f.rule} ${f.key}`), ['module-cycle packages/a/src <-> packages/b/src']);
  assert.equal(out.unresolved, 1);
  assert.equal(out.files, 4);
});

test('a file is read under the tsconfig that lists it, even when another project imports it first', () => {
  const dir = project({
    'package.json': '{ "name": "root" }',
    'apps/web/package.json': '{ "name": "web" }',
    'apps/web/tsconfig.json': '{ "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler", "strict": true, "noEmit": true, "verbatimModuleSyntax": true }, "include": ["**/*.ts"] }',
    'apps/web/main.ts': "import { Service } from 'core';\nexport const main = (s: Service) => s;\n",
    'packages/core/package.json': '{ "name": "core", "main": "src/index.ts" }',
    'packages/core/tsconfig.json': TSCONFIG,
    'packages/core/src/index.ts': "export { Service } from './service';\n",
    'packages/core/src/service.ts': "import { Helper } from '../lib/helper';\nexport class Service {\n  run(h: Helper) {\n    return h;\n  }\n}\n",
    'packages/core/lib/helper.ts': "import { Service } from '../src/service';\nexport class Helper {\n  of(s: Service) {\n    return s;\n  }\n}\n",
  });
  assert.deepEqual(rulesOf(dir), []);
});

test('prop drilling is followed through props unpacked in the body and through wrapped default exports', () => {
  const dir = project({
    'tsconfig.json': '{ "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler", "strict": true, "noEmit": true, "jsx": "preserve" }, "include": ["src"] }',
    'src/Shell.tsx': "import Layout from './Layout';\nexport function Shell(props: { user: string; theme: string }) {\n  const { user, theme } = props;\n  return <Layout user={user} theme={theme} />;\n}\n",
    'src/Layout.tsx': "import Panel from './Panel';\ndeclare const memo: <T>(c: T) => T;\nfunction Layout(props: { user: string; theme: string }) {\n  const { user, theme: mode } = props;\n  return <div className={mode}><Panel user={user} /></div>;\n}\nexport default memo(Layout);\n",
    'src/Panel.tsx': "import { Field } from './Field';\ndeclare const memo: <T>(c: T) => T;\nexport default memo(function ({ user }: { user: string }) {\n  return <Field user={user} />;\n});\n",
    'src/Field.tsx': "export const Field = ({ user }: { user: string }) => <b>{user}</b>;\n",
  });
  const out = JSON.parse(unknot(dir, '--all', '--format', 'json').stdout);
  assert.deepEqual(out.findings.map((f: { rule: string; key: string }) => `${f.rule} ${f.key}`), ['prop-drilling src/Shell.tsx#Shell.user']);
  assert.equal(out.findings[0].body[0], 'Shell ━▶ Layout ━▶ Panel ━▶ Field');
});

test('props unpacked in the body with a rest element keep the component out of prop drilling', () => {
  const dir = project({
    'tsconfig.json': '{ "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler", "strict": true, "noEmit": true, "jsx": "preserve" }, "include": ["src"] }',
    'src/Shell.tsx': "import { Layout } from './Layout';\nexport function Shell(props: { user: string }) {\n  const { user } = props;\n  return <Layout user={user} />;\n}\n",
    'src/Layout.tsx': "import { Panel } from './Panel';\nexport function Layout(props: { user: string }) {\n  const { user, ...rest } = props;\n  return <Panel user={user} {...rest} />;\n}\n",
    'src/Panel.tsx': "import { Field } from './Field';\nexport function Panel(props: { user: string }) {\n  const { user } = props;\n  return <Field user={user} />;\n}\n",
    'src/Field.tsx': "export const Field = ({ user }: { user: string }) => <b>{user}</b>;\n",
  });
  assert.deepEqual(rulesOf(dir), []);
});

test('a file under two tsconfigs is read with the nearest one, so its path aliases resolve', () => {
  const dir = project({
    'tsconfig.json': '{ "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler", "strict": true, "noEmit": true } }',
    'apps/web/tsconfig.json': '{ "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler", "strict": true, "noEmit": true, "baseUrl": ".", "paths": { "@/*": ["./*"] } }, "include": ["**/*.ts"] }',
    'apps/web/x/x.ts': "import { y } from '@/y/y';\nexport const x = (): unknown => y;\n",
    'apps/web/y/y.ts': "import { x } from '@/x/x';\nexport const y = (): unknown => x;\n",
    'tools/build.ts': 'export const build = 1;\n',
  });
  const out = JSON.parse(unknot(dir, '--all', '--format', 'json').stdout);
  assert.equal(out.unresolved, 0);
  assert.equal(out.files, 3);
  assert.deepEqual(out.findings.map((f: { rule: string }) => f.rule), ['module-cycle']);
});

test('a root tsconfig that only references other projects does not hide their files', () => {
  const base = '{ "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler", "strict": true, "composite": true, "declaration": true, "outDir": "out" }, "include": ["src"] }';
  const dir = project({
    'tsconfig.json': '{ "references": [{ "path": "./packages/a" }, { "path": "./packages/b" }] }',
    'packages/a/tsconfig.json': base,
    'packages/a/src/x/x.ts': "import { y } from '../y/y';\nexport const x = (): unknown => y;\n",
    'packages/a/src/y/y.ts': "import { x } from '../x/x';\nexport const y = (): unknown => x;\n",
    'packages/b/tsconfig.json': base,
    'packages/b/src/one.ts': 'export const one = 1;\n',
    'tools/build.ts': 'export const build = 1;\n',
  });
  const out = JSON.parse(unknot(dir, '--all', '--format', 'json').stdout);
  assert.equal(out.files, 4);
  assert.deepEqual((out.findings as Finding[]).map((f) => `${f.rule} ${f.key}`), ['module-cycle packages/a/src/x <-> packages/a/src/y']);
});

test('a folder cycle costs more with every folder in it', async () => {
  const { score } = await import('../src/score.ts');
  const pair = score([finding('module-cycle', 'a <-> b')], 700).knots;
  const four = score([finding('module-cycle', 'a <-> b <-> c <-> d')], 700).knots;
  assert.equal(pair, 5);
  assert.equal(four, 6);
  const big = Array.from({ length: 1002 }, (_, i) => `f${i}`).join(' <-> ');
  assert.equal(score([finding('module-cycle', big)], 9700).grade, 'F');
});

test('a workspace import lands on the source the package really exposes', () => {
  const pair = (manifest: string, files: Record<string, string>, spec = 'k') => {
    const dir = project({
      'package.json': '{ "name": "root" }',
      'packages/app/package.json': '{ "name": "app", "main": "main.ts" }',
      'packages/app/tsconfig.json': TSCONFIG,
      'packages/app/main.ts': `import { k } from '${spec}';\nexport const app = (): unknown => k;\n`,
      'packages/k/package.json': manifest,
      'packages/k/tsconfig.json': '{ "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler", "strict": true, "noEmit": true, "allowJs": true }, "include": ["**/*.ts", "**/*.js"], "exclude": ["dist"] }',
      ...Object.fromEntries(Object.entries(files).map(([name, text]) => [`packages/k/${name}`, text])),
    });
    return rulesOf(dir);
  };
  const back = "import { app } from 'app';\nexport const k = (): unknown => app;\n";
  const plain = 'export const k = 1;\n';
  assert.deepEqual(pair('{ "name": "k", "main": "lib/index.js" }', { 'lib/index.ts': back, 'index.ts': plain }), ['module-cycle packages/app <-> packages/k/lib']);
  assert.deepEqual(pair('{ "name": "k", "main": "dist" }', { 'dist/index.js': plain, 'src/index.ts': back }), ['module-cycle packages/app <-> packages/k/src']);
  assert.deepEqual(pair('{ "name": "k", "main": "index.js", "types": "./types.d.ts" }', { 'index.js': "module.exports = require('./dist');\n", 'types.d.ts': 'export declare const k: number;\n', 'src/index.ts': back }), ['module-cycle packages/app <-> packages/k/src']);
  assert.deepEqual(pair('{ "name": "k" }', { 'types.ts': back, 'src/index.ts': plain }, 'k/types'), ['module-cycle packages/app <-> packages/k']);
  assert.deepEqual(pair('{ "name": "k", "exports": { "./lib/*": "./lib/*.ts" } }', { 'lib/utils.ts': plain, 'src/utils.ts': back }, 'k/lib/utils'), []);
  assert.deepEqual(pair('{ "name": "k", "exports": { "./internal/*": null, "./*": "./src/*.ts" } }', { 'src/internal/x.ts': back }, 'k/internal/x'), []);
  assert.deepEqual(pair('{ "name": "k", "workspaces": ["plugins/*"], "main": "src/index.ts" }', { 'src/index.ts': back }), ['module-cycle packages/app <-> packages/k/src']);
});
