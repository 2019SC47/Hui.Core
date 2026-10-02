<script setup lang="ts">
defineProps<{ label: string; value: string | number; note?: string; tone?: 'default' | 'warning' | 'danger' }>()
</script>

<template>
  <section class="metric-card" :class="`metric-card--${tone || 'default'}`">
    <span class="metric-card__label">{{ label }}</span>
    <strong class="metric-card__value">{{ value }}</strong>
    <span v-if="note" class="metric-card__note">{{ note }}</span>
  </section>
</template>
