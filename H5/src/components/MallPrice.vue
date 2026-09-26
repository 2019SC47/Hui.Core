<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{ value: number }>();

const parts = computed(() => {
  const fixed = (Number.isFinite(props.value) ? props.value : 0).toFixed(2);
  const dotIndex = fixed.indexOf('.');
  return { int: fixed.slice(0, dotIndex), dec: fixed.slice(dotIndex + 1) };
});
</script>

<template>
  <span class="price">
    <span class="price__unit">¥</span>
    <span class="price__int">{{ parts.int }}</span>
    <span class="price__decimal">.{{ parts.dec }}</span>
  </span>
</template>
