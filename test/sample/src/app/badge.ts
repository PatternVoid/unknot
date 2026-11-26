import type { Label } from './label.ts';
export class Badge {
  owner: Label | null = null;
  size() {
    return 1;
  }
}
