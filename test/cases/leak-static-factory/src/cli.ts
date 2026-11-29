import { Options } from './options.ts';
export function parse(argv: string[]) {
  const o = Options.fromEnv();
  if (argv.includes('-v')) o.verbose = true;
  return o;
}
