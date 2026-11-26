import { parse } from './parse.ts';

export function render(words: string[]): string {
  return words.length ? words.join(' ') : parse('empty').join(' ');
}
