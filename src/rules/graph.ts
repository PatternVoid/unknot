import type { Model } from '../model.ts';
import { dirOf, plural, SEPARATOR, type Finding, type Rule } from './types.ts';

const nested = (a: string, b: string) => a === b || a.startsWith(b + '/') || b.startsWith(a + '/') || a === '.' || b === '.';

function stronglyConnected(nodes: string[], edges: Map<string, Set<string>>) {
  let index = 0;
  const idx = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const out: string[][] = [];
  for (const start of nodes) {
    if (idx.has(start)) continue;
    const work: { v: string; next: Iterator<string> }[] = [];
    const enter = (v: string) => {
      idx.set(v, index);
      low.set(v, index++);
      stack.push(v);
      onStack.add(v);
      work.push({ v, next: (edges.get(v) ?? new Set<string>()).values() });
    };
    enter(start);
    while (work.length) {
      const top = work[work.length - 1]!;
      const step = top.next.next();
      if (!step.done) {
        const w = step.value;
        if (!idx.has(w)) enter(w);
        else if (onStack.has(w)) low.set(top.v, Math.min(low.get(top.v)!, idx.get(w)!));
        continue;
      }
      work.pop();
      const parent = work[work.length - 1];
      if (parent) low.set(parent.v, Math.min(low.get(parent.v)!, low.get(top.v)!));
      if (low.get(top.v) !== idx.get(top.v)) continue;
      const comp: string[] = [];
      let w: string;
      do {
        w = stack.pop()!;
        onStack.delete(w);
        comp.push(w);
      } while (w !== top.v);
      if (comp.length > 1) out.push(comp.sort());
    }
  }
  return out;
}

interface Link {
  a: string;
  b: string;
  files: string[];
}

function layering(comp: string[], links: Link[]) {
  const out = new Map(comp.map((n) => [n, 0]));
  const into = new Map(comp.map((n) => [n, 0]));
  const from = new Map<string, Link[]>();
  const to = new Map<string, Link[]>();
  for (const l of links) {
    out.set(l.a, out.get(l.a)! + l.files.length);
    into.set(l.b, into.get(l.b)! + l.files.length);
    from.set(l.a, [...(from.get(l.a) ?? []), l]);
    to.set(l.b, [...(to.get(l.b) ?? []), l]);
  }
  const left = new Set(comp);
  const low: string[] = [];
  const high: string[] = [];
  while (left.size) {
    let sink: string | undefined;
    let source: string | undefined;
    let lightest: string | undefined;
    for (const n of left) {
      if (out.get(n) === 0) {
        sink = n;
        break;
      }
      if (!source && into.get(n) === 0) source = n;
      if (!lightest || out.get(n)! - into.get(n)! < out.get(lightest)! - into.get(lightest)!) lightest = n;
    }
    const pick = sink ?? source ?? lightest!;
    if (!sink && source) high.unshift(pick);
    else low.push(pick);
    left.delete(pick);
    for (const l of from.get(pick) ?? []) if (left.has(l.b)) into.set(l.b, into.get(l.b)! - l.files.length);
    for (const l of to.get(pick) ?? []) if (left.has(l.a)) out.set(l.a, out.get(l.a)! - l.files.length);
  }
  return [...low, ...high];
}

function moduleCycles(model: Model): Finding[] {
  const edges = new Map<string, Set<string>>();
  const via = new Map<string, string[]>();
  for (const [from, targets] of model.imports) {
    for (const to of targets) {
      const a = dirOf(from);
      const b = dirOf(to);
      if (nested(a, b)) continue;
      if (!edges.has(a)) edges.set(a, new Set());
      edges.get(a)!.add(b);
      const k = `${a}\u0000${b}`;
      if (!via.has(k)) via.set(k, []);
      via.get(k)!.push(`${from} -> ${to}`);
    }
  }
  const nodes = [...new Set([...edges.keys(), ...[...edges.values()].flatMap((s) => [...s])])].sort();
  return stronglyConnected(nodes, edges).map((comp) => {
    const inside = new Set(comp);
    const links = comp.flatMap((a) => [...(edges.get(a) ?? [])].filter((b) => inside.has(b)).map((b) => ({ a, b, files: via.get(`${a}\u0000${b}`) ?? [] })));
    const order = layering(comp, links);
    const rank = new Map(order.map((n, i) => [n, i]));
    const back = links.filter((l) => rank.get(l.a)! < rank.get(l.b)!).sort((x, y) => x.files.length - y.files.length);
    return {
      rule: 'module-cycle',
      key: comp.join(SEPARATOR),
      title: `${plural(comp.length, 'module', 'modules')} import each other; ${plural(back.reduce((n, l) => n + l.files.length, 0), 'import goes', 'imports go')} against the layers`,
      at: back[0]!.files[0]!.split(' -> ')[0]!,
      notes: back.flatMap((l) => l.files.map((f) => `upward import: ${f}`)).slice(0, 12),
      body: [`layers, lowest first: ${order.join(' ◀ ')}`],
    };
  });
}

function shortestLoop(comp: string[], edges: Map<string, Set<string>>) {
  const inside = new Set(comp);
  let best: string[] | null = null;
  for (const start of comp.slice(0, 200)) {
    const prev = new Map<string, string>();
    const queue = [start];
    search: for (let i = 0; i < queue.length; i++) {
      const v = queue[i]!;
      for (const w of edges.get(v) ?? []) {
        if (!inside.has(w)) continue;
        if (w === start) {
          const loop = [v];
          while (loop[0] !== start) loop.unshift(prev.get(loop[0]!)!);
          if (!best || loop.length < best.length) best = loop;
          break search;
        }
        if (!prev.has(w)) {
          prev.set(w, v);
          queue.push(w);
        }
      }
    }
    if (best?.length === 2) break;
  }
  return best ?? comp;
}

function withoutBarrels(model: Model) {
  const edges = new Map<string, Set<string>>();
  for (const [from, targets] of model.imports) {
    const direct = new Set<string>();
    for (const to of targets) for (const home of model.barrels.get(from)?.get(to) ?? [to]) direct.add(home);
    edges.set(from, direct);
  }
  return new Set(stronglyConnected([...model.files].sort(), edges).flat());
}

function importCycles(model: Model): Finding[] {
  const out: Finding[] = [];
  const stillLooped = model.barrels.size ? withoutBarrels(model) : null;
  for (const comp of stronglyConnected([...model.files].sort(), model.imports)) {
    const inside = new Set(comp);
    const folders = new Map<string, Set<string>>();
    for (const from of comp) {
      for (const to of model.imports.get(from) ?? []) {
        if (!inside.has(to) || nested(dirOf(from), dirOf(to))) continue;
        if (!folders.has(dirOf(from))) folders.set(dirOf(from), new Set());
        folders.get(dirOf(from))!.add(dirOf(to));
      }
    }
    if (stronglyConnected([...folders.keys()], folders).length) {
      const near = new Map(comp.map((from) => [from, new Set([...(model.imports.get(from) ?? [])].filter((to) => inside.has(to) && nested(dirOf(from), dirOf(to))))]));
      for (const inner of stronglyConnected(comp, near)) out.push({ ...fileLoop(inner, near, model, null), part: 'module-cycle' });
      continue;
    }
    out.push(fileLoop(comp, model.imports, model, stillLooped));
  }
  return out;
}

function fileLoop(comp: string[], edges: Map<string, Set<string>>, model: Model, stillLooped: Set<string> | null): Finding {
  const inside = new Set(comp);
  const loop = shortestLoop(comp, edges);
  const detours = stillLooped && !comp.some((f) => stillLooped.has(f)) ? comp.flatMap((from) => [...(model.barrels.get(from) ?? [])].filter(([barrel]) => inside.has(barrel)).map(([barrel, homes]) => `${from} imports ${barrel}: import ${homes.join(', ')} directly`)) : [];
  const effects = detours.length ? comp.filter((f) => model.barrelEffects.has(f)).map((f) => `  ${f} also loads ${model.barrelEffects.get(f)!.join(', ')} for side effects: keep those imports where they still run first`) : [];
  return {
    rule: 'import-cycle',
    key: comp.join(SEPARATOR),
    title: `${plural(comp.length, 'file', 'files')} import each other`,
    at: loop[0]!,
    notes: loop.map((f, i) => `${f} imports ${loop[(i + 1) % loop.length]}`),
    body: [
      ...(comp.length > loop.length ? [`in the cycle: ${comp.slice(0, 7).join(', ')}${comp.length > 7 ? `, and ${comp.length - 7} more` : ''}`] : []),
      ...(detours.length ? ['closes only through a barrel, the cheap fix:', ...detours.slice(0, 8).map((d) => `  ${d}`), ...(detours.length > 8 ? [`  and ${detours.length - 8} more`] : []), ...effects] : []),
    ],
  };
}

export const graphRules: Rule[] = [
  {
    id: 'module-cycle',
    scope: 'TypeScript, JavaScript',
    summary: 'Folders import each other, directly or through a chain of folders: none of them is a layer the others can stand on. Imports the compiler erases do not count. The finding orders the folders into layers and names the imports that go upward.',
    fix: 'Decide which module is the lower layer, then remove the named upward imports: move the shared piece down or invert the call.',
    run: moduleCycles,
  },
  {
    id: 'import-cycle',
    scope: 'TypeScript, JavaScript',
    summary: 'Files import each other at runtime in a loop of their own: files of one module, or a loop through a parent folder. A loop that is only a folder cycle seen file by file is not repeated. None of the files can be loaded, read or tested alone.',
    fix: 'Find what both files need and give it one owner: a third file below both, or merge the two if they are one thing.',
    run: importCycles,
  },
];
