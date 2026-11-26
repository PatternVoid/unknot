import Counter from '../vue/Counter.vue';

export let count = 0;
export const bump = () => {
  count += 1;
  return Counter;
};
