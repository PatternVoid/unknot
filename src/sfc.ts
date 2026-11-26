const SFC = /\.(vue|svelte|astro)$/;
const VIRTUAL = /\.(vue|svelte|astro)\.tsx?$/;
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
const FRONTMATTER = /^(\s*---[^\n]*\n)([\s\S]*?)\n---/;

export const isSfc = (file: string) => SFC.test(file);
export const isVirtual = (file: string) => VIRTUAL.test(file);
export const realName = (file: string) => (VIRTUAL.test(file) ? file.replace(/\.tsx?$/, '') : file);

const blank = (text: string) => text.replace(/[^\n]/g, ' ');

export function scriptOf(file: string, text: string): { code: string; tsx: boolean } {
  if (file.endsWith('.astro')) {
    const m = FRONTMATTER.exec(text);
    if (!m) return { code: blank(text), tsx: false };
    const start = m[1]!.length;
    return { code: blank(text.slice(0, start)) + m[2]! + blank(text.slice(start + m[2]!.length)) + '\nexport default {} as any;', tsx: false };
  }
  let code = '';
  let last = 0;
  let tsx = false;
  for (const m of text.matchAll(SCRIPT)) {
    if (/\bsrc\s*=/.test(m[1]!)) continue;
    if (/lang\s*=\s*["'](tsx|jsx)["']/.test(m[1]!)) tsx = true;
    const start = m.index + m[0].indexOf('>') + 1;
    code += blank(text.slice(last, start)) + m[2]!;
    last = start + m[2]!.length;
  }
  code += blank(text.slice(last));
  if (!/\bexport\s+default\b/.test(code)) code += '\nexport default {} as any;';
  return { code, tsx };
}
