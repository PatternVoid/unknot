import { Facade } from './facade.ts';
import { RunQueue } from '../queue/run-queue.ts';

export function describe() {
  const f = new Facade(new RunQueue());
  return `${f.name} ${f.label(1)} ${f.queue.size()} ${f.one(1)}`;
}
