import type { RunQueue } from '../queue/run-queue.ts';
export const backlog = (q: RunQueue) => q.items.length;
