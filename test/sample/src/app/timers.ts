import type { Tasks } from './tasks.ts';
export class Timers {
  tick(t: Tasks) {
    return t.run === undefined ? 0 : 1;
  }
}
