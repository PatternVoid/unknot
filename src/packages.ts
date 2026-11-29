import fs from 'node:fs';
import path from 'node:path';

export function packageFinder(root: string) {
  const known = new Map<string, string>();
  const find = (dir: string): string => {
    const hit = known.get(dir);
    if (hit !== undefined) return hit;
    const found = dir === root || !dir.startsWith(root) || fs.existsSync(path.join(dir, 'package.json')) ? dir : find(path.dirname(dir));
    known.set(dir, found);
    return found;
  };
  return (file: string) => path.relative(root, find(path.dirname(path.normalize(file)))).split(path.sep).join('/') || '.';
}

const SKIP = new Set(['node_modules', 'dist', 'build', 'out', 'coverage', 'vendor']);
const TS_ENDS = ['.ts', '.tsx', '.mts', '.cts', '/index.ts', '/index.tsx', '/index.mts', '/index.cts'];
const JS_ENDS = ['.js', '.jsx', '.mjs', '.cjs', '/index.js', '/index.jsx', '/index.mjs', '/index.cjs'];
const BUILT = new Set(['dist', 'build', 'lib', 'out', 'esm', 'cjs', 'es', 'types']);
const CONDITIONS = ['source', 'development', 'types', 'import', 'default', 'require'];
const COMPONENT = /\.(vue|svelte|astro)$/;

interface Manifest {
  name?: unknown;
  exports?: unknown;
  source?: unknown;
  types?: unknown;
  typings?: unknown;
  module?: unknown;
  main?: unknown;
  dependencies?: unknown;
  devDependencies?: unknown;
  peerDependencies?: unknown;
}

export interface Workspace {
  names: Set<string>;
  resolve(spec: string, from?: string): string | undefined;
}

function leaves(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(leaves);
  if (!value || typeof value !== 'object') return [];
  const entries = Object.entries(value as Record<string, unknown>);
  const rank = (key: string) => (CONDITIONS.includes(key) ? CONDITIONS.indexOf(key) : CONDITIONS.length);
  return entries.sort((a, b) => rank(a[0]) - rank(b[0])).flatMap(([, inner]) => leaves(inner));
}

const isFile = (file: string) => !!fs.statSync(file, { throwIfNoEntry: false })?.isFile();

function exact(dir: string, inner: string) {
  try {
    const real = path.relative(fs.realpathSync.native(dir), fs.realpathSync.native(path.join(dir, inner)));
    return path.join(dir, real.toLowerCase() === path.normalize(inner).toLowerCase() ? real : inner);
  } catch {
    return path.join(dir, inner);
  }
}

function bases(target: string, entry: boolean): { literal: string; moved: string[]; built: boolean } | null {
  const literal = target.replace(/^\.\//, '').replace(/\/$/, '').replace(/\.d\.[cm]?ts$|\.[cm]?[jt]sx?$/, '');
  if (!literal || /[?#]/.test(literal)) return null;
  const parts = literal.split('/');
  const built = BUILT.has(parts[0]!) && (entry || parts.length > 1);
  return { literal, built, moved: built ? [['src', ...parts.slice(1)].join('/'), parts.slice(1).join('/')] : [] };
}

function pick(dir: string, base: string, ends: string[]): string | undefined {
  for (const end of ends) {
    if (!base && !end.startsWith('/')) continue;
    const inner = (base + end).replace(/^\//, '');
    if (isFile(path.join(dir, inner))) return exact(dir, inner);
  }
  return undefined;
}

function sourceFile(dir: string, targets: string[], entry: boolean): string | undefined {
  for (const target of targets) {
    const clean = target.replace(/^\.\//, '');
    if (COMPONENT.test(clean) && isFile(path.join(dir, clean))) return exact(dir, clean);
  }
  const plans = targets.map((target) => bases(target, entry)).filter((plan): plan is NonNullable<typeof plan> => !!plan);
  for (const plan of plans) {
    for (const base of [plan.literal, ...plan.moved]) {
      const hit = pick(dir, base, TS_ENDS);
      if (hit) return hit;
    }
  }
  for (const plan of plans) {
    for (const base of [...plan.moved, plan.literal]) {
      const hit = pick(dir, base, JS_ENDS);
      if (hit) return hit;
    }
  }
  return undefined;
}

const sources = new Map<string, Map<string, string | null>>();

function renamed(dir: string, sub: string): string | undefined {
  let known = sources.get(dir);
  if (!known) {
    sources.set(dir, (known = new Map()));
    const keep = (base: string, file: string) => known!.set(base, known!.has(base) ? null : file);
    const walk = (at: string, rel: string) => {
      for (const entry of fs.readdirSync(at, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          if (!SKIP.has(entry.name) && !entry.name.startsWith('.')) walk(path.join(at, entry.name), `${rel}/${entry.name}`);
          continue;
        }
        const end = /(?<!\.d)\.[cm]?tsx?$/.exec(entry.name);
        if (!end || /\.(test|spec|stories)\.[cm]?tsx?$/.test(entry.name)) continue;
        const base = entry.name.slice(0, end.index);
        const parts = (base === 'index' ? rel : `${rel}/${base}`).split('/').filter(Boolean);
        for (let i = 1; i < parts.length; i++) keep(parts.slice(i).join('/'), path.join(at, entry.name));
      }
    };
    const home = path.join(dir, 'src');
    if (fs.statSync(home, { throwIfNoEntry: false })?.isDirectory()) walk(home, '');
  }
  return known.get(sub) ?? undefined;
}

function entryOf(dir: string, manifest: Manifest, sub: string): string | undefined {
  const map = manifest.exports && typeof manifest.exports === 'object' && !Array.isArray(manifest.exports) ? (manifest.exports as Record<string, unknown>) : null;
  const keyed = !!map && Object.keys(map).some((key) => key.startsWith('.'));
  if (!sub) return sourceFile(dir, [...leaves(keyed ? map!['.'] : manifest.exports), ...leaves([manifest.source, manifest.types, manifest.typings, manifest.module, manifest.main]), 'index', 'src/index'], true);
  const wanted = `./${sub}`;
  const targets: string[] = [];
  if (keyed) {
    if (wanted in map!) {
      if (map![wanted] === null) return undefined;
      targets.push(...leaves(map![wanted]));
    } else {
      for (const [key, value] of Object.entries(map!)) {
        const star = key.indexOf('*');
        if (star < 0 || !wanted.startsWith(key.slice(0, star)) || !wanted.endsWith(key.slice(star + 1)) || wanted.length < key.length - 1) continue;
        if (value === null) return undefined;
        const middle = wanted.slice(star, wanted.length - (key.length - star - 1));
        targets.push(...leaves(value).map((target) => target.replace('*', middle)));
      }
    }
  }
  return sourceFile(dir, [...targets, sub, `src/${sub}`], false) ?? renamed(dir, sub);
}

export function workspace(root: string): Workspace {
  const found: { dir: string; manifest: Manifest }[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIP.has(entry.name) && !entry.name.startsWith('.')) walk(path.join(dir, entry.name));
      } else if (entry.name === 'package.json') {
        try {
          const manifest = JSON.parse(fs.readFileSync(path.join(dir, entry.name), 'utf8')) as Manifest;
          if (typeof manifest.name === 'string' && manifest.name) found.push({ dir, manifest });
        } catch {
          continue;
        }
      }
    }
  };
  walk(root);
  const packages = new Map<string, { dir: string; manifest: Manifest }>();
  for (const pkg of found.sort((a, b) => a.dir.split(path.sep).length - b.dir.split(path.sep).length || a.dir.localeCompare(b.dir))) {
    if (!packages.has(pkg.manifest.name as string)) packages.set(pkg.manifest.name as string, pkg);
  }
  const known = new Map<string, string | undefined>();
  const byDir = new Map(found.map((pkg) => [pkg.dir, pkg]));
  const homes = new Map<string, { dir: string; manifest: Manifest } | null>();
  const homeOf = (dir: string): { dir: string; manifest: Manifest } | null => {
    if (homes.has(dir)) return homes.get(dir)!;
    const up = path.dirname(dir);
    const hit = byDir.get(dir) ?? (up === dir || !dir.startsWith(root) ? null : homeOf(up));
    homes.set(dir, hit);
    return hit;
  };
  const links = new Map<string, string | undefined>();
  const linked = (spec: string, name: string, from: string) => {
    const home = homeOf(path.dirname(from));
    if (!home) return undefined;
    const id = `${home.dir}\u0000${spec}`;
    if (links.has(id)) return links.get(id);
    let hit: string | undefined;
    for (const field of [home.manifest.dependencies, home.manifest.devDependencies, home.manifest.peerDependencies]) {
      const range = field && typeof field === 'object' ? (field as Record<string, unknown>)[name] : undefined;
      const local = typeof range === 'string' ? /^(?:file|link|portal):(.+)$/.exec(range)?.[1] : undefined;
      const target = local ? byDir.get(path.resolve(home.dir, local)) : undefined;
      if (target) hit = entryOf(target.dir, target.manifest, spec.slice(name.length + 1));
      if (hit) break;
    }
    links.set(id, hit);
    return hit;
  };
  return {
    names: new Set(packages.keys()),
    resolve(spec, from) {
      const parts = spec.split('/');
      const name = spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]!;
      const pkg = packages.get(name);
      if (!pkg) return from && !spec.startsWith('.') ? linked(spec, name, from) : undefined;
      if (known.has(spec)) return known.get(spec);
      const hit = entryOf(pkg.dir, pkg.manifest, spec.slice(name.length + 1));
      known.set(spec, hit);
      return hit;
    },
  };
}
