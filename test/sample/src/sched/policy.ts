import { RunQueue } from '../queue/run-queue.ts';
export function admit(q: RunQueue, n: number) {
  q.items.push(n);
}
export function next(q: RunQueue) {
  return q.items[q.head++];
}
