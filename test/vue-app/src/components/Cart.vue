<template>
  <ul><li v-for="item in items" :key="item">{{ item }}</li></ul>
</template>

<script setup lang="ts">
import { format } from '@/stores/cart';

defineProps<{ items: string[] }>();
format('x');
</script>
