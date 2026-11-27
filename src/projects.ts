import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { isSfc, isVirtual, realName, scriptOf } from './sfc.ts';

const SKIP_DIRS = new Set(['node_modules', 'dist', 'build', '.git', '.next', '.nuxt', '.output', '.svelte-kit', '.astro', 'coverage', 'out', '.turbo', 'vendor']);
const NOT_PRODUCT = new Set(['generated', '__generated__', 'vendored', 'third_party', 'third-party', '.agents', '.claude', '.cursor', '.codex']);
const BESIDE_PRODUCT = new Set(['examples', 'example', 'benchmarks', 'benchmark']);
const CODE_ROOT = new Set(['src', 'app', 'pages', 'routes', 'lib']);
const TEST_FILE = /(\.|\/)(spec|test|e2e|stories|bench|vitest|cy|test-d|spec-d)\.[cm]?[jt]sx?$|\/(__tests__|__mocks__|test|tests|testing|fixtures|e2e)\//;

export function findTsconfigs(root: string): string[] {
  const found: string[] = [];
  const walk = (dir: string) => {
    const own = path.join(dir, 'tsconfig.json');
    if (fs.existsSync(own)) found.push(own);
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory() && !SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) walk(path.join(dir, entry.name));
    }
  };
  walk(root);
  return found;
}

const SOURCE = /\.[cm]?[jt]sx?$/;

export function looseProject(root: string): Project | null {
  const files: string[] = [];
  const components: string[] = [];
  const walk = (at: string) => {
    for (const entry of fs.readdirSync(at, { withFileTypes: true })) {
      const full = path.join(at, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) walk(full);
      } else if (isSfc(entry.name)) components.push(full);
      else if (SOURCE.test(entry.name) && !entry.name.endsWith('.d.ts')) files.push(full);
    }
  };
  walk(root);
  if (!files.length && !components.length) return null;
  const options: ts.CompilerOptions = { allowJs: true, jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, noEmit: true, skipLibCheck: true };
  return { parsed: { options, fileNames: files, errors: [] }, components };
}

function findSfc(dir: string): string[] {
  const out: string[] = [];
  const walk = (at: string) => {
    for (const entry of fs.readdirSync(at, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) walk(path.join(at, entry.name));
      } else if (isSfc(entry.name)) out.push(path.join(at, entry.name));
    }
  };
  walk(dir);
  return out;
}

export interface Project {
  parsed: ts.ParsedCommandLine;
  components: string[];
}

export function expandProject(configPath: string, seen = new Set<string>()): Project[] {
  const abs = path.resolve(configPath);
  if (seen.has(abs)) return [];
  seen.add(abs);
  const parsed = ts.getParsedCommandLineOfConfigFile(abs, {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => undefined });
  if (!parsed) return [];
  const includesAll = !parsed.raw?.files || parsed.raw.files.length > 0 || parsed.raw.include;
  const components = includesAll ? findSfc(path.dirname(abs)) : [];
  const out: Project[] = parsed.fileNames.length || components.length ? [{ parsed, components }] : [];
  for (const ref of parsed.projectReferences ?? []) {
    const stat = fs.statSync(ref.path, { throwIfNoEntry: false });
    if (stat) out.push(...expandProject(stat.isDirectory() ? path.join(ref.path, 'tsconfig.json') : ref.path, seen));
  }
  return out;
}

export function createProgram({ parsed, components }: Project): ts.Program {
  const options = { ...parsed.options, noEmit: true };
  const host = ts.createCompilerHost(options, true);
  const scripts = new Map<string, { name: string; code: string } | null>();
  const script = (real: string) => {
    if (!scripts.has(real)) {
      const text = ts.sys.readFile(real);
      if (text === undefined) scripts.set(real, null);
      else {
        const { code, tsx } = scriptOf(real, text);
        scripts.set(real, { name: real + (tsx ? '.tsx' : '.ts'), code });
      }
    }
    return scripts.get(real)!;
  };
  const virtual = (name: string) => {
    if (!isVirtual(name)) return null;
    const found = script(realName(name));
    return found && found.name === name ? found : null;
  };
  const fileExists = host.fileExists.bind(host);
  const readFile = host.readFile.bind(host);
  const getSourceFile = host.getSourceFile.bind(host);
  host.fileExists = (name) => !!virtual(name) || fileExists(name);
  host.readFile = (name) => virtual(name)?.code ?? readFile(name);
  host.getSourceFile = (name, version, onError, fresh) => {
    const found = virtual(name);
    return found ? ts.createSourceFile(name, found.code, version, true, name.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS) : getSourceFile(name, version, onError, fresh);
  };
  if (components.length) {
    const cache = ts.createModuleResolutionCache(host.getCurrentDirectory(), host.getCanonicalFileName, options);
    const loose = { ...options, moduleResolution: ts.ModuleResolutionKind.Bundler, module: ts.ModuleKind.ESNext };
    host.resolveModuleNameLiterals = (literals, containing, redirected, _options, sourceFile) =>
      literals.map((literal) => {
        const strict = ts.resolveModuleName(literal.text, containing, options, host, cache, redirected, ts.getModeForUsageLocation(sourceFile, literal, options));
        return strict.resolvedModule || !isSfc(literal.text) ? strict : ts.resolveModuleName(literal.text, containing, loose, host);
      });
  }
  const roots = [...parsed.fileNames, ...components.map((c) => script(c)?.name).filter((n): n is string => !!n)];
  return ts.createProgram({ rootNames: roots, options, projectReferences: parsed.projectReferences, host });
}

export function isSource(file: string, root: string, ignore: RegExp[]) {
  const real = realName(file);
  const rel = path.relative(root, real).split(path.sep).join('/');
  if (rel.startsWith('..') || real.endsWith('.d.ts') || real.endsWith('.json') || /node_modules/.test(real)) return false;
  if (TEST_FILE.test('/' + rel) || /\.min\.[cm]?js$/.test(rel)) return false;
  if (/\.[cm]?jsx?$/.test(rel) && rel.split('/').slice(0, -1).some((part) => SKIP_DIRS.has(part))) return false;
  const parts = rel.split('/').slice(0, -1);
  if (parts.some((part, i) => NOT_PRODUCT.has(part) || (BESIDE_PRODUCT.has(part) && !parts.slice(0, i).some((above) => CODE_ROOT.has(above))))) return false;
  return !ignore.some((re) => re.test(rel));
}

export function globToRegExp(glob: string) {
  const re = glob.replace(/\*\*\/|\*\*|\*|\?|[.+^${}()|[\]\\]/g, (m) => (m === '**/' ? '(?:.*/)?' : m === '**' ? '.*' : m === '*' ? '[^/]*' : m === '?' ? '[^/]' : `\\${m}`));
  return new RegExp(`^${re}$`);
}
