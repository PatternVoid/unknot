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
  fs.writeFileSync(file, 'tangle a ~ b\n');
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
  assert.deepEqual(rulesOf(kept), ['import-cycle a.ts <-> b.ts', 'tangle a.ts#A ~ b.ts#B']);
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
    'backend/.unknot.allow': '# rules: module-cycle\n',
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
  assert.match(graded.stdout, /^unknot score: [A-F] /);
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
