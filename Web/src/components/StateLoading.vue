<script setup lang="ts">
defineProps<{
  rows?: number;
}>();
</script>

<template>
  <el-skeleton :rows="rows ?? 4" animated />
</template>
