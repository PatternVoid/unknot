import path from 'node:path';
import ts from 'typescript';
import { packageFinder } from './packages.ts';
import { isVirtual, realName } from './sfc.ts';

export interface ClassInfo {
  key: string;
  name: string;
  file: string;
  line: number;
  fields: Map<string, number>;
  methods: number;
}

export interface Model {
  root: string;
  files: Set<string>;
  imports: Map<string, Set<string>>;
  barrels: Map<string, Map<string, string[]>>;
  barrelEffects: Map<string, string[]>;
  classes: Map<string, ClassInfo>;
  fieldUses: Map<string, Map<string, Map<string, number>>>;
  classRefs: Map<string, Map<string, { file: string; line: number }>>;
  forwards: Map<string, { name: string; line: number; target: string }[]>;
  lines: Map<string, number>;
  injections: Injection[];
  forwardRefs: { file: string; line: number; owner: string; target: string }[];
  components: Map<string, ComponentInfo>;
  types: TypeInfo[];
  states: Map<string, StateInfo>;
  hooks: HookInfo[];
}

export interface TypeInfo {
  name: string;
  file: string;
  pkg: string;
  line: number;
  shape: string;
  size: number;
}

export interface StateInfo {
  name: string;
  file: string;
  line: number;
  writers: Map<string, number>;
}

export interface HookInfo {
  name: string;
  file: string;
  line: number;
  state: number;
  effects: number;
}

export interface Injection {
  key: string;
  name: string;
  file: string;
  line: number;
  deps: string[];
}

export interface PropUse {
  line: number;
  used: boolean;
  passes: { child: string; attr: string; line: number }[];
}

export interface ComponentInfo {
  key: string;
  name: string;
  file: string;
  line: number;
  props: Map<string, PropUse>;
}

export function emptyModel(root: string): Model {
  return { root, files: new Set(), imports: new Map(), barrels: new Map(), barrelEffects: new Map(), classes: new Map(), fieldUses: new Map(), classRefs: new Map(), forwards: new Map(), lines: new Map(), injections: [], forwardRefs: [], components: new Map(), types: [], states: new Map(), hooks: [] };
}

const hasModifier = (node: ts.Node, kind: ts.SyntaxKind) => !!ts.canHaveModifiers(node) && !!ts.getModifiers(node)?.some((m) => m.kind === kind);
const isHidden = (node: ts.Node) => hasModifier(node, ts.SyntaxKind.PrivateKeyword) || hasModifier(node, ts.SyntaxKind.ProtectedKeyword) || hasModifier(node, ts.SyntaxKind.StaticKeyword) || hasModifier(node, ts.SyntaxKind.ReadonlyKeyword);
const isCallable = (init: ts.Expression | undefined) => !!init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init) || ts.isIdentifier(init));
const lineOf = (node: ts.Node) => node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1;

function memberName(name: ts.PropertyName | ts.BindingName | undefined) {
  if (!name) return null;
  if (ts.isIdentifier(name) || ts.isStringLiteral(name)) return name.text;
  return null;
}

function classOf(node: ts.Node): ts.ClassLikeDeclaration | null {
  for (let n: ts.Node | undefined = node.parent; n; n = n.parent) if (ts.isClassDeclaration(n) || ts.isClassExpression(n)) return n;
  return null;
}

function fieldClass(decl: ts.Declaration): ts.ClassLikeDeclaration | null {
  if (ts.isPropertyDeclaration(decl) && (ts.isClassDeclaration(decl.parent) || ts.isClassExpression(decl.parent))) return decl.parent;
  if (ts.isParameter(decl) && ts.isConstructorDeclaration(decl.parent) && ts.isParameterPropertyDeclaration(decl, decl.parent)) return decl.parent.parent;
  return null;
}

function topLevelName(decl: ts.Declaration): string | null {
  if ((ts.isFunctionDeclaration(decl) || ts.isClassDeclaration(decl) || ts.isEnumDeclaration(decl)) && ts.isSourceFile(decl.parent)) return decl.name?.text ?? null;
  if (ts.isVariableDeclaration(decl) && ts.isIdentifier(decl.name) && ts.isVariableDeclarationList(decl.parent) && ts.isVariableStatement(decl.parent.parent) && ts.isSourceFile(decl.parent.parent.parent)) return decl.name.text;
  return null;
}

function isDeclarationName(node: ts.Identifier) {
  const p = node.parent as ts.Node & { name?: ts.Node };
  return !!p && p.name === node && !ts.isPropertyAccessExpression(p) && !ts.isMetaProperty(p) && !ts.isShorthandPropertyAssignment(p);
}

type FunctionLike = ts.FunctionDeclaration | ts.MethodDeclaration | ts.ArrowFunction | ts.FunctionExpression;

function forwardTarget(fn: FunctionLike): ts.LeftHandSideExpression | null {
  if (!fn.body || fn.parameters.length === 0) return null;
  if (ts.canHaveDecorators(fn) && ts.getDecorators(fn)?.length) return null;
  let expr: ts.Expression | undefined;
  if (ts.isBlock(fn.body)) {
    if (fn.body.statements.length !== 1) return null;
    const st = fn.body.statements[0]!;
    expr = ts.isReturnStatement(st) ? st.expression : ts.isExpressionStatement(st) ? st.expression : undefined;
  } else expr = fn.body;
  while (expr && (ts.isAwaitExpression(expr) || ts.isParenthesizedExpression(expr))) expr = expr.expression;
  if (!expr || !ts.isCallExpression(expr) || expr.arguments.length !== fn.parameters.length) return null;
  const same = fn.parameters.every((p, i) => {
    const a = expr.arguments[i]!;
    return ts.isIdentifier(p.name) && !p.dotDotDotToken && ts.isIdentifier(a) && a.text === p.name.text;
  });
  if (!same) return null;
  const callee = expr.expression;
  if (ts.isPropertyAccessExpression(callee) && callee.expression.kind === ts.SyntaxKind.SuperKeyword) return null;
  return callee;
}

function isData(st: ts.Statement) {
  const plain = (init: ts.Expression | undefined): boolean => {
    while (init && (ts.isAsExpression(init) || ts.isSatisfiesExpression(init) || ts.isParenthesizedExpression(init))) init = init.expression;
    if (!init) return false;
    if (ts.isNewExpression(init) || ts.isCallExpression(init)) return !!init.arguments?.length && init.arguments.every(plain);
    if (ts.isStringLiteralLike(init) || ts.isTemplateExpression(init)) return true;
    if (!ts.isObjectLiteralExpression(init) && !ts.isArrayLiteralExpression(init)) return false;
    let code = 0;
    each(init, (node) => {
      if (!ts.isFunctionLike(node) && !ts.isClassExpression(node)) return true;
      code += node.end - node.pos;
      return false;
    });
    return code * 5 < init.end - init.pos;
  };
  if (ts.isExportAssignment(st)) return plain(st.expression);
  return ts.isVariableStatement(st) && st.declarationList.declarations.every((d) => plain(d.initializer));
}

function each(root: ts.Node, fn: (node: ts.Node) => boolean | void) {
  const stack: ts.Node[] = [root];
  while (stack.length) {
    const node = stack.pop()!;
    if (fn(node) === false) continue;
    const at = stack.length;
    ts.forEachChild(node, (child) => {
      stack.push(child);
    });
    for (let i = at, j = stack.length - 1; i < j; i++, j--) [stack[i], stack[j]] = [stack[j]!, stack[i]!];
  }
}

const MUTATORS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'copyWithin', 'set', 'add', 'delete', 'clear']);
const COLLECTIONS = new Set(['Array', 'Map', 'Set', 'WeakMap', 'WeakSet']);

function insideFunction(node: ts.Node) {
  for (let p = node.parent; p; p = p.parent) if (ts.isFunctionLike(p)) return true;
  return false;
}

function rootOf(expr: ts.Expression): ts.Expression {
  let cur = expr;
  while (ts.isPropertyAccessExpression(cur)) cur = cur.expression;
  return cur;
}

function unwrapped(expr: ts.Expression): ts.Expression {
  let cur = expr;
  while ((ts.isNonNullExpression(cur.parent) || ts.isAsExpression(cur.parent) || ts.isParenthesizedExpression(cur.parent) || ts.isSatisfiesExpression(cur.parent)) && cur.parent.expression === cur) cur = cur.parent;
  return cur;
}

function assigned(target: ts.Expression) {
  const holder = target.parent;
  if (ts.isBinaryExpression(holder)) return holder.left === target && holder.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && holder.operatorToken.kind <= ts.SyntaxKind.LastAssignment;
  if (ts.isPrefixUnaryExpression(holder) || ts.isPostfixUnaryExpression(holder)) return holder.operator === ts.SyntaxKind.PlusPlusToken || holder.operator === ts.SyntaxKind.MinusMinusToken;
  return ts.isDeleteExpression(holder);
}

function isMutation(name: ts.Identifier, checker: ts.TypeChecker) {
  const access = name.parent;
  if (!ts.isPropertyAccessExpression(access) || access.name !== name || access.expression.kind === ts.SyntaxKind.ThisKeyword) return false;
  const whole = unwrapped(access);
  if (assigned(whole)) return checker.getNonNullableType(checker.getTypeAtLocation(access)).getCallSignatures().length === 0;
  const outer = whole.parent;
  if (ts.isElementAccessExpression(outer) && outer.expression === whole) return assigned(unwrapped(outer));
  if (!ts.isPropertyAccessExpression(outer) || outer.expression !== whole) return false;
  if (assigned(unwrapped(outer))) return true;
  if (!MUTATORS.has(outer.name.text) || !ts.isCallExpression(outer.parent) || outer.parent.expression !== outer) return false;
  const type = checker.getNonNullableType(checker.getTypeAtLocation(access));
  return checker.isArrayType(type) || COLLECTIONS.has(type.getSymbol()?.name ?? '');
}

function isStateWrite(name: ts.Identifier, checker: ts.TypeChecker) {
  const base = ts.isPropertyAccessExpression(name.parent) && name.parent.name === name ? name.parent : name;
  const whole = unwrapped(base);
  const outer = whole.parent;
  if (ts.isElementAccessExpression(outer) && outer.expression === whole) return assigned(unwrapped(outer));
  if (!ts.isPropertyAccessExpression(outer) || outer.expression !== whole) return false;
  if (assigned(unwrapped(outer))) {
    if (checker.getSymbolAtLocation(outer.name)?.declarations?.some((d) => fieldClass(d))) return false;
    return checker.getNonNullableType(checker.getTypeAtLocation(outer)).getCallSignatures().length === 0;
  }
  if (!MUTATORS.has(outer.name.text) || !ts.isCallExpression(outer.parent) || outer.parent.expression !== outer) return false;
  const type = checker.getNonNullableType(checker.getTypeAtLocation(whole));
  return checker.isArrayType(type) || COLLECTIONS.has(type.getSymbol()?.name ?? '');
}

const plainState = (type: ts.Type) => !type.getCallSignatures().length && !type.getConstructSignatures().length && !NOT_STATE.has(type.getSymbol()?.name ?? '');
const flat = (node: ts.Node, sf: ts.SourceFile) => node.getText(sf).replace(/\s+/g, ' ').replace(/[;,]$/, '').trim();

function shapeOf(st: ts.Statement, sf: ts.SourceFile): { name: string; shape: string; size: number } | null {
  if (hasModifier(st, ts.SyntaxKind.DeclareKeyword)) return null;
  let parts: readonly ts.Node[];
  let head: string;
  if (ts.isInterfaceDeclaration(st)) {
    parts = st.members;
    head = `interface ${(st.heritageClauses ?? []).map((h) => flat(h, sf)).join(' ')}`;
  } else if (ts.isEnumDeclaration(st)) {
    parts = st.members;
    head = 'enum';
  } else if (ts.isTypeAliasDeclaration(st) && ts.isTypeLiteralNode(st.type)) {
    parts = st.type.members;
    head = 'interface ';
  } else if (ts.isTypeAliasDeclaration(st) && ts.isUnionTypeNode(st.type)) {
    parts = st.type.types;
    head = 'union';
  } else return null;
  const params = ts.isEnumDeclaration(st) ? '' : (st.typeParameters ?? []).map((t) => flat(t, sf)).join(',');
  return { name: st.name.text, shape: `${head}<${params}>${parts.map((m) => flat(m, sf)).sort().join(';')}`, size: parts.length };
}

const NOT_STATE = new Set(['RegExp', 'Date', 'Promise', 'URL']);
const STATE_HOOKS = new Set(['useState', 'useReducer', 'createSignal', 'createStore']);
const EFFECT_HOOKS = new Set(['useEffect', 'useLayoutEffect', 'useInsertionEffect', 'createEffect']);

function hooksIn(fn: FunctionLike) {
  let state = 0;
  let effects = 0;
  if (!fn.body) return { state, effects };
  each(fn.body, (node) => {
    if (ts.isFunctionLike(node)) return false;
    if (!ts.isCallExpression(node)) return true;
    const callee = ts.isPropertyAccessExpression(node.expression) ? node.expression.name : node.expression;
    if (!ts.isIdentifier(callee)) return true;
    if (STATE_HOOKS.has(callee.text)) state++;
    else if (EFFECT_HOOKS.has(callee.text)) effects++;
    return true;
  });
  return { state, effects };
}

function heritage(node: ts.ClassLikeDeclaration, token: ts.SyntaxKind) {
  return (node.heritageClauses ?? []).filter((h) => h.token === token).flatMap((h) => [...h.types]);
}

function decorated(node: ts.Node) {
  return ts.canHaveDecorators(node) && !!ts.getDecorators(node)?.length;
}

function metadataSite(type: ts.TypeNode) {
  const holder = type.parent;
  if (ts.isParameter(holder) && holder.type === type) {
    const fn = holder.parent;
    if (ts.isConstructorDeclaration(fn)) return decorated(fn.parent) || fn.parameters.some(decorated);
    return ts.isMethodDeclaration(fn) && (decorated(fn) || fn.parameters.some(decorated));
  }
  if (ts.isPropertyDeclaration(holder) && holder.type === type) return decorated(holder);
  return ts.isMethodDeclaration(holder) && holder.type === type && decorated(holder);
}

function typeSite(node: ts.Node): ts.TypeNode | boolean {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isExpressionWithTypeArguments(p)) return !ts.isHeritageClause(p.parent) || p.parent.token === ts.SyntaxKind.ImplementsKeyword || ts.isInterfaceDeclaration(p.parent.parent);
    if (ts.isTypeNode(p)) return ts.isTypeReferenceNode(p) && p.typeName === node ? p : true;
    if (ts.isInterfaceDeclaration(p) || ts.isTypeAliasDeclaration(p)) return true;
    if (ts.isFunctionLike(p) || ts.isClassLike(p) || ts.isBlock(p) || ts.isSourceFile(p)) return false;
  }
  return false;
}

const DI_PACKAGES = new Set(['@nestjs/common', '@angular/core', 'tsyringe', 'inversify']);

function unwrapComponent(init: ts.Expression | undefined): FunctionLike | null {
  let e = init;
  for (let i = 0; e && i < 4; i++) {
    if (ts.isArrowFunction(e) || ts.isFunctionExpression(e)) return e;
    if (ts.isCallExpression(e)) e = e.arguments[0];
    else if (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression(e)) e = e.expression;
    else return null;
  }
  return null;
}

function typeOnlyImport(node: ts.ImportDeclaration | ts.ExportDeclaration) {
  if (ts.isExportDeclaration(node)) return node.isTypeOnly || (!!node.exportClause && ts.isNamedExports(node.exportClause) && node.exportClause.elements.length > 0 && node.exportClause.elements.every((e) => e.isTypeOnly));
  const clause = node.importClause;
  if (!clause) return false;
  if (clause.isTypeOnly) return true;
  if (clause.name) return false;
  const named = clause.namedBindings;
  return !!named && ts.isNamedImports(named) && named.elements.length > 0 && named.elements.every((e) => e.isTypeOnly);
}

const BARREL = /^index\.[cm]?[jt]sx?$/;
const GENERATED_HEADER = /@generated|do not edit|auto-?generated/i;
const EVENT_ATTR = /^on[A-Z]/;
const generated = (sf: ts.SourceFile) => (ts.getLeadingCommentRanges(sf.text, ts.getShebang(sf.text)?.length ?? 0) ?? []).some((c) => c.pos < 500 && GENERATED_HEADER.test(sf.text.slice(c.pos, c.end)));

export function collect(model: Model, program: ts.Program, accept: (file: string) => boolean) {
  const checker = program.getTypeChecker();
  const rel =(file: string) => path.relative(model.root, realName(file)).split(path.sep).join('/');
  const sources = program.getSourceFiles().filter((sf) => accept(sf.fileName) && !generated(sf));
  const inScope = new Set(sources.map((sf) => sf.fileName));
  for (const sf of sources) model.files.add(rel(sf.fileName));
  const packageOf = packageFinder(model.root);

  const bump = <K, V>(map: Map<K, V>, key: K, make: () => V) => {
    let v = map.get(key);
    if (!v) map.set(key, (v = make()));
    return v;
  };
  const classKey = (c: ts.ClassLikeDeclaration) => `${rel(c.getSourceFile().fileName)}#${c.name?.text ?? 'anonymous'}`;

  for (const sf of sources) {
    const file = rel(sf.fileName);
    const forwardOf = (fn: FunctionLike, name: string) => {
      const callee = forwardTarget(fn);
      if (!callee) return null;
      const root = rootOf(callee);
      if (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(root)) {
        const holder = checker.getSymbolAtLocation(root);
        if (holder && !(holder.flags & ts.SymbolFlags.Alias) && holder.declarations?.some((d) => d.getSourceFile() === sf)) return null;
      }
      let sym = checker.getSymbolAtLocation(ts.isPropertyAccessExpression(callee) ? callee.name : callee);
      if (sym && sym.flags & ts.SymbolFlags.Alias) sym = checker.getAliasedSymbol(sym);
      const home = (sym?.valueDeclaration ?? sym?.declarations?.[0])?.getSourceFile().fileName;
      if (!home || !inScope.has(home) || home === sf.fileName) return null;
      return { name, line: lineOf(fn), target: `${callee.getText()} (${rel(home)})` };
    };
    const forward = (fn: FunctionLike, name: string) => {
      const found = forwardOf(fn, name);
      if (!found) return;
      const list = bump(model.forwards, file, () => []);
      if (!list.some((f) => f.name === name)) list.push(found);
    };
    const hooked = (name: string, fn: FunctionLike) => {
      if (!/^use[A-Z]/.test(name) && !(sf.languageVariant === ts.LanguageVariant.JSX && /^[A-Z]/.test(name))) return;
      const { state, effects } = hooksIn(fn);
      if (state + effects) model.hooks.push({ name, file, line: lineOf(fn), state, effects });
    };
    for (const st of sf.statements) {
      const shape = shapeOf(st, sf);
      if (shape) model.types.push({ file, pkg: packageOf(realName(sf.fileName)), line: lineOf(st), ...shape });
      if (ts.isFunctionDeclaration(st) && st.name) hooked(st.name.text, st);
      if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) {
        const fn = ts.isIdentifier(d.name) ? unwrapComponent(d.initializer) : null;
        if (fn) hooked((d.name as ts.Identifier).text, fn);
      }
      if (ts.isFunctionDeclaration(st) && st.name) forward(st, st.name.text);
      if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) forward(d.initializer, d.name.text);
      if (ts.isClassDeclaration(st) && st.name) {
        const abstract = (p: ts.Symbol) => !!p.declarations?.some((d) => hasModifier(d, ts.SyntaxKind.AbstractKeyword));
        const promised = new Set([
          ...heritage(st, ts.SyntaxKind.ImplementsKeyword).flatMap((t) => checker.getTypeAtLocation(t).getProperties()),
          ...heritage(st, ts.SyntaxKind.ExtendsKeyword).flatMap((t) => checker.getTypeAtLocation(t).getProperties().filter(abstract)),
        ].map((p) => p.name));
        const parents = [...heritage(st, ts.SyntaxKind.ImplementsKeyword), ...heritage(st, ts.SyntaxKind.ExtendsKeyword)];
        if (parents.some((t) => checker.getTypeAtLocation(t).flags & ts.TypeFlags.Any)) continue;
        const open = st.members.filter((m): m is ts.MethodDeclaration => ts.isMethodDeclaration(m) && ts.isIdentifier(m.name) && !isHidden(m));
        const passing = open.filter((m) => !promised.has((m.name as ts.Identifier).text) && forwardOf(m, st.name!.text));
        if (passing.length * 2 >= open.length) for (const m of passing) forward(m, `${st.name.text}.${(m.name as ts.Identifier).text}`);
      }
    }

    if (BARREL.test(path.basename(realName(sf.fileName)))) {
      const effects = sf.statements.filter((st): st is ts.ImportDeclaration => ts.isImportDeclaration(st) && !st.importClause && ts.isStringLiteral(st.moduleSpecifier)).map((st) => (st.moduleSpecifier as ts.StringLiteral).text);
      if (effects.length) model.barrelEffects.set(file, effects);
    }
    const lineAt = (pos: number) => sf.getLineAndCharacterOfPosition(pos).line;
    const starts = sf.getLineStarts();
    const blank = (line: number) => sf.text.slice(starts[line], starts[line + 1] ?? sf.text.length).trim() === '';
    const coded = new Set<number>();
    const mark = (root: ts.Node) =>
      each(root, (node) => {
        const from = node.getStart(sf);
        if (from >= node.end) return;
        const first = lineAt(from);
        const last = lineAt(node.end - 1);
        coded.add(first);
        coded.add(last);
        if (last - first > 1 && (ts.isJsxText(node) || ts.isTemplateLiteralToken(node) || ts.isStringLiteralLike(node))) for (let line = first + 1; line < last; line++) if (!blank(line)) coded.add(line);
      });
    for (const st of sf.statements) if (!isData(st)) mark(st);
    model.lines.set(file, coded.size);
    const diForwardRef = sf.statements.some((st) => ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier) && DI_PACKAGES.has(st.moduleSpecifier.text) && /\bforwardRef\b/.test(st.importClause?.getText() ?? ''));

    const componentKeyOf = (tag: ts.JsxTagNameExpression) => {
      if (!ts.isIdentifier(tag) || !/^[A-Z]/.test(tag.text)) return undefined;
      let sym = checker.getSymbolAtLocation(tag);
      if (sym && sym.flags & ts.SymbolFlags.Alias) sym = checker.getAliasedSymbol(sym);
      const decl = sym?.valueDeclaration ?? sym?.declarations?.[0];
      if (!decl || !inScope.has(decl.getSourceFile().fileName)) return undefined;
      const name = topLevelName(decl);
      return name ? `${rel(decl.getSourceFile().fileName)}#${name}` : undefined;
    };

    const component = (name: string, fn: FunctionLike) => {
      const first = fn.parameters[0];
      if (!first || !fn.body) return;
      const locals = new Map<ts.Symbol, string>();
      let bag: ts.Symbol | undefined;
      if (ts.isObjectBindingPattern(first.name)) {
        for (const el of first.name.elements) {
          if (el.dotDotDotToken) return;
          if (!ts.isIdentifier(el.name)) continue;
          const sym = checker.getSymbolAtLocation(el.name);
          if (sym) locals.set(sym, el.propertyName && ts.isIdentifier(el.propertyName) ? el.propertyName.text : el.name.text);
        }
      } else if (ts.isIdentifier(first.name)) bag = checker.getSymbolAtLocation(first.name);
      else return;
      const props = new Map<string, PropUse>();
      let jsx = false;
      let opaque = false;
      const note = (prop: string, value: ts.Node) => {
        const use = bump(props, prop, () => ({ line: lineOf(value), used: false, passes: [] }));
        const holder = value.parent;
        if (ts.isJsxExpression(holder) && ts.isJsxAttribute(holder.parent) && ts.isIdentifier(holder.parent.name)) {
          const child = componentKeyOf(holder.parent.parent.parent.tagName);
          if (child && !(holder.parent.name.text !== prop && EVENT_ATTR.test(holder.parent.name.text))) {
            use.passes.push({ child, attr: holder.parent.name.text, line: lineOf(value) });
            return;
          }
        }
        use.used = true;
      };
      const walk = (node: ts.Node) => {
        if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node)) jsx = true;
        if (ts.isIdentifier(node) && !isDeclarationName(node)) {
          const sym = ts.isShorthandPropertyAssignment(node.parent) ? checker.getShorthandAssignmentValueSymbol(node.parent) : checker.getSymbolAtLocation(node);
          const prop = sym && locals.get(sym);
          if (prop) note(prop, node);
          else if (sym && sym === bag) {
            if (ts.isPropertyAccessExpression(node.parent) && node.parent.expression === node) note(node.parent.name.text, node.parent);
            else opaque = true;
          }
        }
      };
      each(fn.body, walk);
      if (jsx && !opaque) model.components.set(`${file}#${name}`, { key: `${file}#${name}`, name, file, line: lineOf(fn), props });
    };
    if (sf.languageVariant === ts.LanguageVariant.JSX) {
      for (const st of sf.statements) {
        if (ts.isFunctionDeclaration(st) && st.name && /^[A-Z]/.test(st.name.text)) component(st.name.text, st);
        if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) {
          const fn = ts.isIdentifier(d.name) && /^[A-Z]/.test(d.name.text) ? unwrapComponent(d.initializer) : null;
          if (fn) component((d.name as ts.Identifier).text, fn);
        }
      }
    }

    const valueUsed = new Set<ts.Symbol>();
    const pending: { target: string; bindings: ts.Symbol[]; always: boolean }[] = [];
    const options = program.getCompilerOptions();
    const keepsImports = !!options.verbatimModuleSyntax || isVirtual(sf.fileName) || /\.[cm]?jsx?$/.test(sf.fileName);
    const metadata = !!options.emitDecoratorMetadata || sf.statements.some((st) => ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier) && st.moduleSpecifier.text === '@angular/core');
    const keepsConstEnums = !!options.isolatedModules || !!options.preserveConstEnums || keepsImports;
    const target = (node: ts.Identifier) => {
      const sym = ts.isShorthandPropertyAssignment(node.parent) ? checker.getShorthandAssignmentValueSymbol(node.parent) : checker.getSymbolAtLocation(node);
      return { local: sym, real: sym && sym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(sym) : sym };
    };
    const erased = (node: ts.Identifier) => {
      const site = typeSite(node);
      const { real } = target(node);
      if (site === false) return !!real && !!(real.flags & ts.SymbolFlags.ConstEnum) && !keepsConstEnums;
      return !(site !== true && metadata && metadataSite(site) && !!real && !!(real.flags & ts.SymbolFlags.Class));
    };
    const edge = (target: string | undefined) => {
      if (target && inScope.has(target) && target !== sf.fileName) bump(model.imports, file, () => new Set()).add(rel(target));
    };
    const collaborator = (p: ts.ParameterDeclaration, injected: boolean) => {
      if (!p.type) return injected && decorated(p);
      const type = checker.getTypeAtLocation(p.type);
      const sym = type.getSymbol();
      if (!sym) return injected && ts.isTypeReferenceNode(p.type) && !!(type.flags & ts.TypeFlags.Any);
      const decl = sym.declarations?.[0];
      if (!decl || program.isSourceFileDefaultLibrary(decl.getSourceFile())) return false;
      return !!(sym.flags & ts.SymbolFlags.Class) || (injected && !!(sym.flags & ts.SymbolFlags.Interface));
    };

    const visit = (node: ts.Node) => {
      if (diForwardRef && ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'forwardRef' && node.arguments[0]) {
        const arg = node.arguments[0];
        const named = (ts.isArrowFunction(arg) && !ts.isBlock(arg.body) ? arg.body : arg).getText();
        const owner = classOf(node)?.name?.text ?? path.posix.basename(file);
        const body = ts.isArrowFunction(arg) && ts.isIdentifier(arg.body) ? checker.getSymbolAtLocation(arg.body) : undefined;
        const home = (body && body.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(body) : body)?.declarations?.[0]?.getSourceFile();
        if (named !== owner && home !== sf) model.forwardRefs.push({ file, line: lineOf(node), owner, target: named });
      }
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'require' && node.arguments.length === 1 && ts.isStringLiteralLike(node.arguments[0]!) && !insideFunction(node)) {
        edge(ts.resolveModuleName(node.arguments[0].text, sf.fileName, options, ts.sys).resolvedModule?.resolvedFileName);
      }
      if (ts.isExportSpecifier(node) && !node.isTypeOnly && !node.parent.parent.moduleSpecifier && !node.parent.parent.isTypeOnly) {
        const local = checker.getExportSpecifierLocalTargetSymbol(node);
        if (local) valueUsed.add(local);
      }
      if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) && !node.isTypeOnly) {
        const from = checker.getSymbolAtLocation(node.moduleReference.expression)?.declarations?.[0]?.getSourceFile().fileName;
        const binding = checker.getSymbolAtLocation(node.name);
        if (from) pending.push({ target: from, bindings: binding ? [binding] : [], always: keepsImports || !binding });
        return false;
      }
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
        const target = checker.getSymbolAtLocation(node.moduleSpecifier)?.declarations?.[0]?.getSourceFile().fileName;
        if (target && !typeOnlyImport(node)) {
          const clause = ts.isImportDeclaration(node) ? node.importClause : undefined;
          const names = clause ? [clause.name, clause.namedBindings && ts.isNamespaceImport(clause.namedBindings) ? clause.namedBindings.name : undefined, ...(clause.namedBindings && ts.isNamedImports(clause.namedBindings) ? clause.namedBindings.elements.filter((e) => !e.isTypeOnly).map((e) => e.name) : [])] : [];
          const bindings = names.map((n) => n && checker.getSymbolAtLocation(n)).filter((b): b is ts.Symbol => !!b);
          pending.push({ target, bindings, always: !clause || keepsImports });
        }
        return false;
      }
      if (ts.isClassDeclaration(node) && node.name) {
        const info: ClassInfo = { key: classKey(node), name: node.name.text, file, line: lineOf(node), fields: new Map(), methods: 0 };
        const contract = new Set<string>();
        for (const h of node.heritageClauses ?? []) for (const t of h.types) for (const p of checker.getTypeAtLocation(t).getProperties()) contract.add(p.name);
        for (const m of node.members) {
          if (ts.isPropertyDeclaration(m) && isCallable(m.initializer)) info.methods++;
          else if (ts.isPropertyDeclaration(m) && !isHidden(m) && !ts.isPrivateIdentifier(m.name)) {
            const n = memberName(m.name);
            if (n && !contract.has(n)) info.fields.set(n, lineOf(m));
          } else if (ts.isMethodDeclaration(m) || ts.isGetAccessorDeclaration(m) || ts.isSetAccessorDeclaration(m)) info.methods++;
          else if (ts.isConstructorDeclaration(m)) {
            for (const p of m.parameters) if (ts.isParameterPropertyDeclaration(p, m) && !isHidden(p)) {
              const n = memberName(p.name);
              if (n && !contract.has(n)) info.fields.set(n, lineOf(p));
            }
          }
        }
        model.classes.set(info.key, info);
        const ctor = node.members.find(ts.isConstructorDeclaration);
        const injected = decorated(node) || !!ctor?.parameters.some(decorated);
        const deps = [
          ...(ctor ? ctor.parameters.filter((p) => collaborator(p, injected)).map((p) => p.type?.getText() ?? p.name.getText()) : []),
          ...node.members.filter((m): m is ts.PropertyDeclaration => ts.isPropertyDeclaration(m) && !!m.initializer && ts.isCallExpression(m.initializer) && ts.isIdentifier(m.initializer.expression) && m.initializer.expression.text === 'inject').map((m) => m.initializer!.getText()),
        ];
        if (deps.length) model.injections.push({ key: info.key, name: info.name, file, line: lineOf(ctor ?? node), deps });
      }
      if (ts.isIdentifier(node) && !isDeclarationName(node)) {
        const typed = erased(node);
        if (!typed) {
          const { local } = target(node);
          if (local) valueUsed.add(local);
        }
        use(node, typed);
      }
      return true;
    };

    const use = (node: ts.Identifier, typed: boolean) => {
      let sym = checker.getSymbolAtLocation(node);
      if (!sym) return;
      if (sym.flags & ts.SymbolFlags.Alias) sym = checker.getAliasedSymbol(sym);
      const decl = sym.valueDeclaration ?? sym.declarations?.[0];
      if (!decl) return;
      const declFile = decl.getSourceFile().fileName;
      if (!inScope.has(declFile) || declFile === sf.fileName) return;
      const shared = ts.isVariableDeclaration(decl) ? topLevelName(decl) : null;
      if (shared && isStateWrite(node, checker) && plainState(checker.getTypeAtLocation(node))) {
        const state = bump(model.states, `${rel(declFile)}#${shared}`, () => ({ name: shared, file: rel(declFile), line: lineOf(decl), writers: new Map<string, number>() }));
        if (!state.writers.has(file)) state.writers.set(file, lineOf(node));
      }
      const owner = fieldClass(decl);
      if (owner && owner.name && isMutation(node, checker)) {
        const field = memberName((decl as ts.PropertyDeclaration | ts.ParameterDeclaration).name);
        if (field) {
          const byField = bump(model.fieldUses, classKey(owner), () => new Map<string, Map<string, number>>());
          const byFile = bump(byField, field, () => new Map<string, number>());
          if (!byFile.has(file)) byFile.set(file, lineOf(node));
        }
      }
      const from = classOf(node);
      const to = ts.isClassDeclaration(decl) ? decl : classOf(decl);
      if (!typed && from?.name && to?.name && from !== to) {
        const refs = bump(model.classRefs, classKey(from), () => new Map<string, { file: string; line: number }>());
        if (!refs.has(classKey(to))) refs.set(classKey(to), { file, line: lineOf(node) });
      }
    };

    each(sf, visit);
    for (const imp of pending) if (imp.always || imp.bindings.some((b) => valueUsed.has(b))) edge(imp.target);
    const behind = new Map<string, Set<string> | null>();
    for (const imp of pending) {
      if (!BARREL.test(path.basename(imp.target)) || !inScope.has(imp.target) || imp.target === sf.fileName) continue;
      const used = imp.always ? imp.bindings : imp.bindings.filter((b) => valueUsed.has(b));
      if (!imp.always && !used.length) continue;
      const homes = used.map((b) => (b.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(b) : b).declarations?.[0]?.getSourceFile().fileName);
      const direct = used.length > 0 && homes.every((h) => !!h && h !== imp.target && inScope.has(h));
      const known = behind.get(imp.target);
      if (!direct || known === null) behind.set(imp.target, null);
      else behind.set(imp.target, new Set([...(known ?? []), ...(homes as string[])]));
    }
    for (const [barrel, homes] of behind) if (homes) bump(model.barrels, file, () => new Map<string, string[]>()).set(rel(barrel), [...homes].filter((h) => h !== sf.fileName).map(rel).sort());
  }
}
