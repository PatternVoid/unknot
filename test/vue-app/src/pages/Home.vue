<script lang="ts">
export const name = 'Home';
</script>

<script setup lang="ts">
import Cart from '@/components/Cart.vue';
import Badge from '@/components/Badge.svelte';
import { useCart } from '@/stores/cart';

const cart = useCart();
</script>

<template>
  <Cart :items="cart.items" />
  <Badge />
</template>
