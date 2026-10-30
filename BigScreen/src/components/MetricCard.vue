<script setup lang="ts">
import { computed } from 'vue'
import { formatCount } from '@/app/format'

const props = defineProps<{ label: string; value: string | number; note?: string; tone?: 'default' | 'warning' | 'danger' }>()
const displayValue = computed(() => typeof props.value === 'number' ? formatCount(props.value) : props.value)
</script>

<template>
  <section class="metric-card" :class="`metric-card--${tone || 'default'}`">
    <span class="metric-card__label">{{ label }}</span>
    <strong class="metric-card__value">{{ displayValue }}</strong>
    <span v-if="note" class="metric-card__note">{{ note }}</span>
  </section>
</template>
