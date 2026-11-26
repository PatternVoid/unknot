import type { Badge } from './badge.ts';
export class Label {
  text(badge: Badge | null) {
    return badge ? 'badge' : 'none';
  }
}
