<template>
  <button @click="bump">{{ count }}</button>
</template>

<script setup lang="ts">
import { count, bump } from '../vuestore/counter.ts';
</script>
