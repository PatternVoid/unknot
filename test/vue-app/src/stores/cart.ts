import Cart from '@/components/Cart.vue';

export const format = (text: string) => text.trim();
export const useCart = () => ({ items: ['a'], view: Cart });
