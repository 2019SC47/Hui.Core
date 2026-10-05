<script setup lang="ts">
defineProps<{
  description?: string;
  title?: string;
}>();
</script>

<template>
  <el-empty :description="description || title || '暂无内容'">
    <slot name="extra" />
    <slot />
  </el-empty>
</template>
