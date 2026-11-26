import { step1, step2, step3 } from '../store/store.ts';
import { RunQueue } from '../queue/run-queue.ts';

export class Facade {
  readonly name = 'facade';
  label = (n: number) => `#${n}`;
  constructor(readonly queue: RunQueue) {}
  one(n: number) {
    return step1(n);
  }
  two(n: number) {
    return step2(n);
  }
  three(n: number) {
    return step3(n);
  }
  round(n: number) {
    return Math.round(n);
  }
  sum(a: number, b: number) {
    return step1(a) + b;
  }
}
