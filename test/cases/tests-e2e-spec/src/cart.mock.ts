import { Cart } from './cart.ts';
export const mockCart = () => {
  const c = new Cart();
  c.items.push('a');
  return c;
};
