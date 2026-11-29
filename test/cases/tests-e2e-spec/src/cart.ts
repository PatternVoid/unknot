export class Cart {
  items: string[] = [];
  total() {
    return this.items.length;
  }
}
