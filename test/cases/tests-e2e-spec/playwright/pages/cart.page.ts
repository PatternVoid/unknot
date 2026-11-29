import { Cart } from '../../src/cart.ts';
export const reset = (c: Cart) => {
  c.items.length = 0;
  c.items = [];
};
