import { Timers } from './timers.ts';
export class Tasks {
  timers = new Timers();
  run() {
    return this.timers.tick(this);
  }
}
