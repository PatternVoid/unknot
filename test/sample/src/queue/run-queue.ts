export class RunQueue {
  items: number[] = [];
  head = 0;
  limit = 10;
  size() {
    return this.items.length - this.head;
  }
}
