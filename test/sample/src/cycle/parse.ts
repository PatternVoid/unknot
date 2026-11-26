import { render } from './render.ts';

export function parse(text: string): string[] {
  return text ? text.split(' ') : render([]).split(' ');
}
