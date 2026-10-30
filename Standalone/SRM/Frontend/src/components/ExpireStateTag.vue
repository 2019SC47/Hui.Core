<template>
  <el-tag :type="tagType" size="small" disable-transitions>{{ label }}</el-tag>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Qualification } from '../api/srm'

const props = defineProps<{ value: Qualification['expireState'] }>()

const meta = {
  valid: { label: '有效', type: 'success' },
  expiring: { label: '临期', type: 'warning' },
  expired: { label: '已过期', type: 'danger' },
  none: { label: '长期', type: 'info' }
} as const

const label = computed(() => meta[props.value].label)
const tagType = computed(() => meta[props.value].type)
</script>
