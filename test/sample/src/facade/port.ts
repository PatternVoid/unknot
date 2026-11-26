import { step1, step2, step3 } from '../store/store.ts';

export abstract class Port {
  abstract first(n: number): number;
  abstract second(n: number): number;
  abstract third(n: number): number;
}

export class LocalPort extends Port {
  first(n: number) {
    return step1(n);
  }
  second(n: number) {
    return step2(n);
  }
  third(n: number) {
    return step3(n);
  }
}
